import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertTriangle, Compass, ShieldCheck, GraduationCap } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { useSession } from './AuthContext';

function extractFriendlyOAuthError(): string | null {
  if (typeof window === 'undefined') return null;

  const searchParams = new URLSearchParams(window.location.search);
  const rawHash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashQuery = rawHash.startsWith('?') ? rawHash.slice(1) : rawHash;
  const hashParams = new URLSearchParams(hashQuery);

  const errorCode = searchParams.get('error') || hashParams.get('error');
  const errorDescription =
    searchParams.get('error_description') || hashParams.get('error_description');

  if (!errorCode && !errorDescription) return null;

  const normalized = `${errorCode ?? ''} ${errorDescription ?? ''}`.toLowerCase();
  if (
    normalized.includes('rvce.edu.in') ||
    normalized.includes('database error saving new user') ||
    normalized.includes('enforce_rvce_email')
  ) {
    return 'Only @rvce.edu.in accounts are allowed. Please sign in with your official RVCE Google account.';
  }

  if (normalized.includes('access_denied')) {
    return 'Google sign-in was cancelled. Use your @rvce.edu.in account to continue.';
  }

  return errorDescription || 'Authentication failed. Please sign in with your @rvce.edu.in account.';
}

export const LoginPage: React.FC = () => {
  const { session, profile, isLoading, authError, clearAuthError } = useSession();
  const [urlError, setUrlError] = useState<string | null>(() => extractFriendlyOAuthError());
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const parsed = extractFriendlyOAuthError();
    if (parsed) {
      setUrlError(parsed);
      const cleanPath = window.location.pathname;
      window.history.replaceState({}, document.title, cleanPath);
    }
  }, []);

  if (!isLoading && session) {
    return <Navigate to={profile?.onboarded ? '/library' : '/onboarding'} replace />;
  }

  const displayError = urlError || authError;

  const handleGoogleLogin = async () => {
    if (!supabase) return;
    setUrlError(null);
    clearAuthError();
    setIsSubmitting(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/library`,
          queryParams: {
            // UX picker hint only; real enforcement is the Postgres BEFORE INSERT trigger.
            hd: 'rvce.edu.in',
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setUrlError(error.message);
        setIsSubmitting(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to start Google sign-in.';
      setUrlError(msg);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-cream-100 px-4 py-12 text-navy-900 dark:bg-navy-950 dark:text-cream-100">
      <div className="mx-auto w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-cream-100 shadow-soft dark:bg-coral-500 dark:text-navy-950">
            <Compass className="h-7 w-7 text-coral-500 dark:text-navy-950" />
          </div>
          <div>
            <div className="inline-flex items-center gap-2">
              <h1 className="font-serif text-3xl font-bold tracking-tight text-navy-900 dark:text-cream-100">
                CampusConnect
              </h1>
              <span className="rounded-full bg-coral-100 px-2.5 py-0.5 text-[11px] font-bold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
                RVCE
              </span>
            </div>
            <p className="mt-1.5 text-sm text-navy-600/80 dark:text-cream-300/70">
              Academic Library, Teammates, Doubt Forum & P2P Marketplace for RVCE students.
            </p>
          </div>
        </div>

        {/* Auth Card */}
        <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 sm:p-8 shadow-soft dark:border-navy-800 dark:bg-navy-900">
          {!isSupabaseConfigured ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Supabase Environment Missing</span>
              </div>
              <p>
                Add <code className="font-mono font-semibold">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono font-semibold">VITE_SUPABASE_ANON_KEY</code> to{' '}
                <code className="font-mono font-semibold">web/.env.local</code> and restart the dev server.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {displayError && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
                  <span>{displayError}</span>
                </div>
              )}

              <div className="space-y-2">
                <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
                  Sign in with your college email
                </h2>
                <p className="text-xs leading-relaxed text-navy-600/80 dark:text-cream-300/70">
                  Access is restricted to verified <strong className="text-navy-900 dark:text-cream-100">@rvce.edu.in</strong> Google accounts.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={isSubmitting || isLoading}
                className="flex w-full items-center justify-center gap-3 rounded-2xl bg-navy-900 px-5 py-3.5 text-sm font-bold text-cream-100 shadow-soft transition hover:bg-navy-800 disabled:opacity-60 dark:bg-coral-500 dark:text-navy-950 dark:hover:bg-coral-400"
              >
                <GraduationCap className="h-5 w-5" />
                <span>{isSubmitting ? 'Redirecting to Google...' : 'Continue with Google (@rvce.edu.in)'}</span>
              </button>

              <div className="flex items-center gap-2 rounded-2xl border border-cream-300/70 bg-cream-100/70 px-3.5 py-2.5 text-[11px] text-navy-600/80 dark:border-navy-800 dark:bg-navy-850/70 dark:text-cream-300/60">
                <ShieldCheck className="h-4 w-4 shrink-0 text-coral-500" />
                <span>Personal Gmail accounts are automatically blocked at the database level.</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
