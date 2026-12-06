import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Compass,
  Flame,
  Sun,
  Moon,
  User as UserIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Cloud,
  CloudOff,
  Loader2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useSession } from '../../features/auth/AuthContext';

export const Header: React.FC = () => {
  const {
    data,
    syncSnapshot,
    syncNow,
    toggleTheme,
    getCurrentStreak,
    getOverallReadiness,
    isSidebarCollapsed,
    toggleSidebarCollapsed,
  } = useAppStore();
  const { profile } = useSession();
  const streak = getCurrentStreak();
  const readiness = getOverallReadiness();
  const isDark = data?.theme === 'dark';
  const location = useLocation();
  const isPlacementPrep = location.pathname.startsWith('/library/placement-prep');

  return (
    <header className="sticky top-0 z-40 w-full border-b border-cream-300/70 bg-cream-100/90 backdrop-blur-md dark:border-navy-800 dark:bg-navy-950/90 transition-colors duration-200">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand logo & Sidebar Collapse Toggle */}
        <div className="flex items-center gap-3">
          <button
            onClick={toggleSidebarCollapsed}
            className="hidden md:flex h-9 w-9 items-center justify-center rounded-xl border border-cream-300 bg-cream-50 text-navy-700 hover:border-coral-400 hover:text-coral-600 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-300 dark:hover:border-coral-500 dark:hover:text-coral-400 transition"
            title={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label="Toggle Sidebar"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          <Link
            to="/library"
            className="group flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-500 rounded-lg p-1"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-cream-100 shadow-soft transition-transform group-hover:scale-105 dark:bg-coral-500 dark:text-navy-950">
              <Compass className="h-5 w-5 text-coral-500 dark:text-navy-950 transition-colors" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif text-lg font-bold tracking-tight text-navy-900 dark:text-cream-100">
                  CampusConnect
                </span>
                <span className="rounded-full bg-coral-100 px-2 py-0.5 text-[10px] font-semibold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
                  RVCE
                </span>
              </div>
              <p className="hidden text-xs text-navy-600/80 dark:text-cream-300/60 sm:block">
                {isPlacementPrep
                  ? 'Library • Placement Prep Engine'
                  : 'Campus Library, Teams, Doubts & Marketplace'}
              </p>
            </div>
          </Link>
        </div>

        {/* Right: Metrics & Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {isPlacementPrep && (
            <>
              <div
                className="hidden sm:flex items-center gap-1.5 rounded-full border border-coral-200 bg-coral-50/80 px-3 py-1 text-xs font-semibold text-coral-600 shadow-sm dark:border-coral-900/60 dark:bg-coral-950/40 dark:text-coral-300"
                title={`${streak} consecutive active days`}
              >
                <Flame className="h-4 w-4 fill-coral-500 text-coral-500" />
                <span>{streak}d streak</span>
              </div>

              <div className="hidden lg:flex items-center gap-2 rounded-full border border-navy-200/80 bg-cream-200/70 px-3 py-1 text-xs font-medium text-navy-800 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200">
                <span className="h-2 w-2 rounded-full bg-coral-500" />
                <span>Readiness:</span>
                <span className="font-bold text-navy-900 dark:text-cream-100">{readiness}%</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (syncSnapshot.status === 'offline') {
                    void syncNow();
                  }
                }}
                title={
                  syncSnapshot.status === 'offline'
                    ? `Offline (${syncSnapshot.error || 'saved locally'}). Click to retry sync.`
                    : syncSnapshot.lastSyncedAt
                      ? `Synced to Supabase (${new Date(syncSnapshot.lastSyncedAt).toLocaleTimeString()})`
                      : 'Cloud sync status'
                }
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  syncSnapshot.status === 'offline'
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                    : syncSnapshot.status === 'saving'
                      ? 'border-cream-300 bg-cream-50 text-navy-700 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-300'
                      : 'border-emerald-200 bg-emerald-50/80 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                }`}
              >
                {syncSnapshot.status === 'saving' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-coral-500" />
                ) : syncSnapshot.status === 'offline' ? (
                  <CloudOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                ) : (
                  <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                <span>
                  {syncSnapshot.status === 'saving'
                    ? 'Saving...'
                    : syncSnapshot.status === 'offline'
                      ? 'Offline'
                      : 'Saved'}
                </span>
              </button>
            </>
          )}

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-cream-300 bg-cream-50 text-navy-700 transition hover:border-coral-400 hover:text-coral-600 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-300 dark:hover:border-coral-500 dark:hover:text-coral-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-500"
            aria-label="Toggle color theme"
            title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Profile link */}
          <Link
            to="/profile"
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-500 ${
              location.pathname === '/profile'
                ? 'border-coral-500 bg-coral-50 text-coral-600 dark:border-coral-500 dark:bg-coral-950/40 dark:text-coral-400'
                : 'border-cream-300 bg-cream-50 text-navy-800 hover:border-coral-400 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200 dark:hover:border-coral-500'
            }`}
            title="Student Profile"
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || 'Student'}
                className="h-6 w-6 rounded-lg object-cover"
              />
            ) : (
              <UserIcon className="h-4 w-4 text-coral-500" />
            )}
            <span className="hidden sm:inline max-w-[120px] truncate">
              {profile?.full_name?.split(' ')[0] || 'Profile'}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
};
