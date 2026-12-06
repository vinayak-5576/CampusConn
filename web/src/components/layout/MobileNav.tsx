import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Library,
  Users,
  MessageCircleQuestion,
  ShoppingBag,
  User,
  LayoutDashboard,
  Binary,
  Code2,
  Sparkles,
  BookOpen,
  FolderGit2,
  Briefcase,
  History,
  Settings,
  X,
  Compass,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useSession } from '../../features/auth/AuthContext';
import { useTeamInbox } from '../../features/teammates/api';

export const MobileNav: React.FC = () => {
  const { user } = useSession();
  const { data: inboxData } = useTeamInbox(user?.id);
  const pendingTeammateCount = inboxData?.pendingIncomingCount ?? 0;

  const [isPrepDrawerOpen, setIsPrepDrawerOpen] = useState(false);
  const { getOverallReadiness } = useAppStore();
  const overall = getOverallReadiness();
  const location = useLocation();
  const isPlacementPrep = location.pathname.startsWith('/library/placement-prep');

  const primaryTabs = [
    { name: 'Library', path: '/library', icon: Library },
    { name: 'Teammates', path: '/teammates', icon: Users },
    { name: 'Doubts', path: '/doubts', icon: MessageCircleQuestion },
    { name: 'Market', path: '/marketplace', icon: ShoppingBag },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  const prepItems = [
    { name: 'Prep Overview', path: '/library/placement-prep', icon: LayoutDashboard },
    { name: 'DSA Practice', path: '/library/placement-prep/dsa', icon: Binary },
    { name: 'Development', path: '/library/placement-prep/development', icon: Code2 },
    { name: 'AI & Tools', path: '/library/placement-prep/ai-tools', icon: Sparkles },
    { name: 'CS Fundamentals', path: '/library/placement-prep/cs-fundamentals', icon: BookOpen },
    { name: 'Flagship Projects', path: '/library/placement-prep/projects', icon: FolderGit2 },
    { name: 'Internships & Drives', path: '/library/placement-prep/internships', icon: Briefcase },
    { name: 'Daily Activity Log', path: '/library/placement-prep/activity', icon: History },
    { name: 'Prep Settings', path: '/library/placement-prep/settings', icon: Settings },
  ];

  return (
    <>
      {/* Floating quick switcher when inside Placement Prep on mobile */}
      {isPlacementPrep && (
        <button
          type="button"
          onClick={() => setIsPrepDrawerOpen(true)}
          className="fixed bottom-20 right-4 z-40 md:hidden inline-flex items-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-xs font-bold text-cream-100 shadow-lg border border-coral-500/40 dark:bg-coral-500 dark:text-navy-950"
        >
          <Compass className="h-4 w-4 text-coral-400 dark:text-navy-950" />
          <span>Prep Tracks</span>
        </button>
      )}

      {/* Placement Prep Drawer */}
      {isPrepDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setIsPrepDrawerOpen(false)}
          />
          <div className="relative z-10 max-h-[80vh] overflow-y-auto w-full rounded-t-3xl border-t border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900">
            <div className="flex items-center justify-between pb-4 border-b border-cream-200 dark:border-navy-800">
              <div>
                <h3 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                  Placement Prep Tracks
                </h3>
                <p className="text-xs text-navy-600/80 dark:text-cream-300/60">
                  Readiness: <span className="font-semibold text-coral-500">{overall}%</span>
                </p>
              </div>
              <button
                onClick={() => setIsPrepDrawerOpen(false)}
                className="rounded-full p-1.5 text-navy-600 hover:bg-cream-200 dark:text-cream-300 dark:hover:bg-navy-800"
                aria-label="Close tracks drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2">
              {prepItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/library/placement-prep'}
                    onClick={() => setIsPrepDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-2xl p-3 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-coral-50 text-coral-600 border border-coral-200 dark:bg-coral-950/40 dark:text-coral-400 dark:border-coral-800'
                          : 'bg-cream-100 text-navy-900 hover:bg-cream-200 dark:bg-navy-850 dark:text-cream-100 dark:hover:bg-navy-800'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 text-coral-500 shrink-0" />
                    <span>{item.name}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-cream-300/80 bg-cream-100/95 backdrop-blur-md dark:border-navy-800 dark:bg-navy-950/95 px-2 py-1.5 shadow-lg pb-safe"
      >
        <div className="flex items-center justify-around">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.path}
                to={tab.path}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center py-1.5 px-2.5 rounded-xl transition-all duration-150 min-w-[56px] ${
                    isActive
                      ? 'text-coral-500 font-bold'
                      : 'text-navy-600 hover:text-navy-900 dark:text-cream-300 dark:hover:text-cream-100'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={`relative flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                        isActive ? 'bg-coral-100 dark:bg-coral-950/50' : 'bg-transparent'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {tab.path === '/teammates' && pendingTeammateCount > 0 && (
                        <span className="absolute -top-1 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-coral-500 px-1 text-[9px] font-bold text-white">
                          {pendingTeammateCount}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] tracking-tight mt-0.5">{tab.name}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </>
  );
};
