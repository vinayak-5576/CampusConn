import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { MobileNav } from './MobileNav';
import { PictureInPictureManager } from '../timer/PictureInPictureManager';
import { useAppStore } from '../../store/useAppStore';
import { useSession } from '../../features/auth/AuthContext';

export const AppLayout: React.FC = () => {
  const { user } = useSession();
  const { init, isLoading, syncSnapshot, restoreConflictBackup, dismissConflictBackup } =
    useAppStore();
  const [isRestoringConflict, setIsRestoringConflict] = useState(false);

  useEffect(() => {
    if (user?.id) {
      void init(user.id);
    }
  }, [user?.id, init]);

  const handleRestoreConflict = async () => {
    setIsRestoringConflict(true);
    try {
      await restoreConflictBackup();
    } finally {
      setIsRestoringConflict(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-cream-100 text-navy-900 dark:bg-navy-950 dark:text-cream-100">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-coral-200 border-t-coral-500" />
          <p className="font-serif text-lg font-medium text-navy-800 dark:text-cream-200">
            Loading CampusConnect...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream-100 text-navy-900 dark:bg-navy-950 dark:text-cream-100 transition-colors duration-200">
      <Header />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-x-hidden px-4 py-6 sm:px-6 md:py-8 lg:px-8 pb-24 md:pb-12 max-w-7xl mx-auto w-full">
          {syncSnapshot.conflictBackupAvailable && (
            <div
              role="alert"
              className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-soft dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-bold">
                    Newer cloud progress was loaded from another session.
                  </p>
                  <p className="mt-0.5 text-amber-800/90 dark:text-amber-200/80">
                    Your unpushed offline edits were safely backed up locally.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isRestoringConflict}
                  onClick={() => void handleRestoreConflict()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white transition hover:bg-amber-700 disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isRestoringConflict ? 'Restoring...' : 'Restore my offline copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={dismissConflictBackup}
                  aria-label="Dismiss conflict notice"
                  className="rounded-xl p-1.5 text-amber-800 hover:bg-amber-200/70 dark:text-amber-200 dark:hover:bg-amber-900/50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
      <PictureInPictureManager />
      <MobileNav />
    </div>
  );
};
