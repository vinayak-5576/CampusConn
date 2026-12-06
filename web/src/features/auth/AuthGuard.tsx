import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { useSession } from './AuthContext';

export const AuthGuard: React.FC<{ requireOnboarded?: boolean }> = ({
  requireOnboarded = true,
}) => {
  const {
    session,
    profile,
    isLoading,
    isProfileLoading,
    profileError,
    refetchProfile,
    signOut,
  } = useSession();
  const location = useLocation();

  if (isLoading || (session && isProfileLoading)) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-cream-100 text-navy-900 dark:bg-navy-950 dark:text-cream-100">
        <div className="flex flex-col items-center gap-4 text-center px-4">
          <div className="h-11 w-11 animate-spin rounded-full border-4 border-coral-200 border-t-coral-500" />
          <div>
            <p className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
              Loading CampusConnect
            </p>
            <p className="text-xs text-navy-600/80 dark:text-cream-300/60 mt-0.5">
              Verifying your RVCE student session...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (profileError) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-cream-100 px-4 dark:bg-navy-950">
        <div className="w-full max-w-md rounded-3xl border border-red-200 bg-cream-50 p-6 shadow-soft dark:border-red-900/60 dark:bg-navy-900">
          <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <h1 className="font-serif text-xl font-bold">Could not load your profile</h1>
          </div>
          <p className="mt-2 text-sm text-navy-700 dark:text-cream-300/80">
            {profileError.message}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => void refetchProfile()}
              className="inline-flex items-center gap-2 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-coral-600"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Retry</span>
            </button>
            <button
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 rounded-xl border border-cream-300 bg-cream-100 px-4 py-2 text-xs font-semibold text-navy-800 hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-200"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isOnboarded = Boolean(profile?.onboarded);

  if (requireOnboarded && !isOnboarded) {
    return <Navigate to="/onboarding" replace />;
  }

  if (!requireOnboarded && isOnboarded) {
    return <Navigate to="/library" replace />;
  }

  return <Outlet />;
};
