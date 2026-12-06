import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase, type Profile, type ProfilePrivate } from '../../lib/supabase';
import { useAppStore } from '../../store/useAppStore';
import { isRvceEmail } from './schemas';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  privateProfile: ProfilePrivate | null;
  isLoading: boolean;
  isProfileLoading: boolean;
  profileError: Error | null;
  authError: string | null;
  clearAuthError: () => void;
  setAuthError: (message: string | null) => void;
  refetchProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const DOMAIN_ERROR_MESSAGE =
  'Only @rvce.edu.in accounts are allowed. Please sign in with your official RVCE Google email.';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState<boolean>(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const enforceClientDomain = useCallback(
    async (nextSession: Session | null): Promise<Session | null> => {
      if (!nextSession?.user) return null;
      if (!isRvceEmail(nextSession.user.email)) {
        if (supabase) {
          await supabase.auth.signOut();
        }
        setAuthError(DOMAIN_ERROR_MESSAGE);
        queryClient.removeQueries({ queryKey: ['profile'] });
        queryClient.removeQueries({ queryKey: ['profile_private'] });
        return null;
      }
      return nextSession;
    },
    [queryClient]
  );

  useEffect(() => {
    if (!supabase) {
      setIsSessionLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setAuthError(error.message);
          setSession(null);
          setIsSessionLoading(false);
          return;
        }
        const validSession = await enforceClientDomain(data.session);
        if (mounted) {
          setSession(validSession);
          setIsSessionLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        const msg = err instanceof Error ? err.message : 'Failed to verify authentication session.';
        setAuthError(msg);
        setSession(null);
        setIsSessionLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void enforceClientDomain(nextSession).then((validSession) => {
        if (!mounted) return;
        setSession(validSession);
        setIsSessionLoading(false);
        if (!validSession) {
          queryClient.removeQueries({ queryKey: ['profile'] });
          queryClient.removeQueries({ queryKey: ['profile_private'] });
        }
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [enforceClientDomain, queryClient]);

  const userId = session?.user?.id ?? null;
  const hasValidDomain = isRvceEmail(session?.user?.email);

  useEffect(() => {
    if (!isSessionLoading && (!userId || !hasValidDomain)) {
      useAppStore.getState().clearSession();
    }
  }, [isSessionLoading, userId, hasValidDomain]);

  const profileQuery = useQuery<Profile | null, Error>({
    queryKey: ['profile', userId],
    enabled: Boolean(supabase && userId && hasValidDomain),
    staleTime: 60_000,
    queryFn: async () => {
      if (!supabase || !userId) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      return data;
    },
  });

  const privateProfileQuery = useQuery<ProfilePrivate | null, Error>({
    queryKey: ['profile_private', userId],
    enabled: Boolean(supabase && userId && hasValidDomain),
    staleTime: 60_000,
    queryFn: async () => {
      if (!supabase || !userId) return null;
      const { data, error } = await supabase
        .from('profile_private')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      return data;
    },
  });

  const signOut = useCallback(async () => {
    await useAppStore.getState().flushAndClear();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    queryClient.removeQueries({ queryKey: ['profile'] });
    queryClient.removeQueries({ queryKey: ['profile_private'] });
  }, [queryClient]);

  const refetchProfile = useCallback(async () => {
    await Promise.all([profileQuery.refetch(), privateProfileQuery.refetch()]);
  }, [profileQuery, privateProfileQuery]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile: profileQuery.data ?? null,
      privateProfile: privateProfileQuery.data ?? null,
      isLoading: isSessionLoading,
      isProfileLoading: Boolean(
        userId && hasValidDomain && (profileQuery.isLoading || privateProfileQuery.isLoading)
      ),
      profileError: profileQuery.error ?? privateProfileQuery.error ?? null,
      authError,
      clearAuthError,
      setAuthError,
      refetchProfile,
      signOut,
    }),
    [
      session,
      profileQuery.data,
      profileQuery.isLoading,
      profileQuery.error,
      privateProfileQuery.data,
      privateProfileQuery.isLoading,
      privateProfileQuery.error,
      isSessionLoading,
      userId,
      hasValidDomain,
      authError,
      clearAuthError,
      refetchProfile,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useSession(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useSession must be used inside AuthProvider');
  }
  return ctx;
}
