import React from 'react';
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
  ChevronRight,
  Target,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useSession } from '../../features/auth/AuthContext';
import { useTeamInbox } from '../../features/teammates/api';

interface NavItem {
  name: string;
  path: string;
  icon: React.ElementType;
  badge?: string;
}

const campusNavItems: NavItem[] = [
  { name: 'Library', path: '/library', icon: Library },
  { name: 'Teammates', path: '/teammates', icon: Users },
  { name: 'Doubts', path: '/doubts', icon: MessageCircleQuestion, badge: 'Soon' },
  { name: 'Marketplace', path: '/marketplace', icon: ShoppingBag, badge: 'Soon' },
  { name: 'Profile', path: '/profile', icon: User },
];

const prepNavItems: NavItem[] = [
  { name: 'Prep Overview', path: '/library/placement-prep', icon: LayoutDashboard },
  { name: 'Daily Activity Log', path: '/library/placement-prep/activity', icon: History },
  { name: 'DSA Practice', path: '/library/placement-prep/dsa', icon: Binary },
  { name: 'Development', path: '/library/placement-prep/development', icon: Code2 },
  { name: 'AI & AI Tools', path: '/library/placement-prep/ai-tools', icon: Sparkles },
  { name: 'CS Fundamentals', path: '/library/placement-prep/cs-fundamentals', icon: BookOpen },
  { name: 'Flagship Projects', path: '/library/placement-prep/projects', icon: FolderGit2 },
  { name: 'Internships & Drives', path: '/library/placement-prep/internships', icon: Briefcase },
  { name: 'Prep Settings', path: '/library/placement-prep/settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const { user } = useSession();
  const { data: inboxData } = useTeamInbox(user?.id);
  const pendingTeammateCount = inboxData?.pendingIncomingCount ?? 0;

  const { getOverallReadiness, getAreaSummaries, isSidebarCollapsed, toggleSidebarCollapsed } =
    useAppStore();
  const overall = getOverallReadiness();
  const summaries = getAreaSummaries();
  const location = useLocation();
  const isPlacementPrep = location.pathname.startsWith('/library/placement-prep');

  return (
    <aside
      className={`hidden md:flex flex-col justify-between border-r border-cream-300/80 bg-cream-50/70 p-3 sm:p-4 dark:border-navy-800 dark:bg-navy-900/60 transition-all duration-300 ease-in-out shrink-0 ${
        isSidebarCollapsed ? 'w-20' : 'w-64 lg:w-72'
      }`}
    >
      <div className="space-y-5">
        {/* Header row with Title & Collapse Toggle */}
        <div
          className={`flex items-center ${
            isSidebarCollapsed ? 'justify-center' : 'justify-between px-2'
          }`}
        >
          {!isSidebarCollapsed && (
            <p className="text-[11px] font-bold uppercase tracking-wider text-navy-600/70 dark:text-cream-300/50">
              CampusConnect
            </p>
          )}

          <button
            onClick={toggleSidebarCollapsed}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-navy-500 hover:bg-cream-200 hover:text-navy-900 dark:text-cream-400 dark:hover:bg-navy-800 dark:hover:text-cream-100 transition"
            title={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Primary CampusConnect Navigation */}
        <nav className="space-y-1" aria-label="Primary Navigation">
          {campusNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `group relative flex items-center rounded-xl text-sm font-medium transition-all duration-150 ${
                    isSidebarCollapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2.5'
                  } ${
                    isActive
                      ? 'bg-navy-900 text-cream-100 shadow-soft dark:bg-navy-800 dark:text-coral-400'
                      : 'text-navy-700 hover:bg-cream-200/80 hover:text-navy-950 dark:text-cream-300 dark:hover:bg-navy-850 dark:hover:text-cream-100'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors shrink-0 ${
                          isActive
                            ? 'bg-coral-500 text-white'
                            : 'bg-cream-200/80 text-navy-700 group-hover:bg-cream-300/80 group-hover:text-navy-950 dark:bg-navy-800 dark:text-cream-300 dark:group-hover:bg-navy-700'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      {!isSidebarCollapsed && <span className="truncate">{item.name}</span>}
                    </div>

                      {!isSidebarCollapsed && (
                      <div className="flex items-center gap-1.5">
                        {item.path === '/teammates' && pendingTeammateCount > 0 ? (
                          <span className="rounded-full bg-coral-500 px-2 py-0.5 text-[10px] font-bold text-white">
                            {pendingTeammateCount}
                          </span>
                        ) : (
                          item.badge && (
                            <span className="rounded-full bg-cream-200 px-2 py-0.5 text-[10px] font-semibold text-navy-600 dark:bg-navy-800 dark:text-cream-300/70">
                              {item.badge}
                            </span>
                          )
                        )}
                        <ChevronRight
                          className={`h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100 ${
                            isActive
                              ? 'text-coral-400 opacity-100'
                              : 'text-navy-400 dark:text-cream-400'
                          }`}
                        />
                      </div>
                    )}

                    {isSidebarCollapsed && (
                      <div className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-semibold text-cream-100 shadow-xl group-hover:block z-50 dark:bg-cream-100 dark:text-navy-950">
                        {item.name}
                      </div>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Contextual Placement Prep Sub-navigation */}
        {isPlacementPrep && (
          <div className="pt-3 border-t border-cream-300/70 dark:border-navy-800 space-y-2">
            {!isSidebarCollapsed && (
              <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-navy-600/70 dark:text-cream-300/50">
                Placement Prep Tracks
              </p>
            )}
            <nav className="space-y-1" aria-label="Placement Prep Navigation">
              {prepNavItems.map((item) => {
                const Icon = item.icon;
                const summary = summaries.find(
                  (s) =>
                    (item.path.endsWith('/dsa') && s.id === 'dsa') ||
                    (item.path.endsWith('/development') && s.id === 'development') ||
                    (item.path.endsWith('/ai-tools') && s.id === 'ai-tools') ||
                    (item.path.endsWith('/cs-fundamentals') && s.id === 'cs-fundamentals') ||
                    (item.path.endsWith('/projects') && s.id === 'projects') ||
                    (item.path.endsWith('/internships') && s.id === 'internships')
                );

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/library/placement-prep'}
                    className={({ isActive }) =>
                      `group relative flex items-center rounded-xl text-xs font-medium transition-all duration-150 ${
                        isSidebarCollapsed
                          ? 'justify-center p-2'
                          : 'justify-between px-3 py-2'
                      } ${
                        isActive
                          ? 'bg-coral-500/15 text-coral-700 font-bold dark:bg-coral-500/20 dark:text-coral-300'
                          : 'text-navy-700 hover:bg-cream-200/80 dark:text-cream-300 dark:hover:bg-navy-850'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {!isSidebarCollapsed && <span className="truncate">{item.name}</span>}
                    </div>
                    {!isSidebarCollapsed && summary !== undefined && (
                      <span className="rounded-full bg-cream-200 px-2 py-0.5 text-[10px] font-semibold text-navy-700 dark:bg-navy-800 dark:text-cream-300">
                        {summary.percentage}%
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Bottom Readiness Widget */}
      {!isSidebarCollapsed ? (
        <NavLink
          to="/library/placement-prep"
          className="mt-6 block rounded-2xl border border-cream-300/80 bg-cream-100/90 p-4 shadow-soft-sm transition hover:border-coral-400 dark:border-navy-800 dark:bg-navy-850/80"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-coral-500" />
              <span className="text-xs font-bold uppercase tracking-wider text-navy-800 dark:text-cream-200">
                Prep Readiness
              </span>
            </div>
            <span className="font-serif text-lg font-bold text-coral-500">{overall}%</span>
          </div>

          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-cream-200 dark:bg-navy-900">
            <div
              className="h-full rounded-full bg-coral-500 transition-all duration-500"
              style={{ width: `${overall}%` }}
            />
          </div>

          <p className="mt-2 text-[11px] leading-tight text-navy-600/80 dark:text-cream-300/60">
            CSE Placement Prep tracker inside Academic Library.
          </p>
        </NavLink>
      ) : (
        <NavLink
          to="/library/placement-prep"
          className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-cream-300/80 bg-cream-100/90 p-2 shadow-soft-sm dark:border-navy-800 dark:bg-navy-850/80 cursor-pointer transition hover:border-coral-400"
          title={`Placement Prep Readiness: ${overall}%`}
        >
          <Target className="h-4 w-4 text-coral-500 mb-1" />
          <span className="font-serif text-xs font-bold text-coral-500">{overall}%</span>
        </NavLink>
      )}
    </aside>
  );
};
