import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Atom,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Compass,
  FlaskConical,
  Folder,
  FolderOpen,
  Layers,
  Plus,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { RVCE_DEPARTMENTS, normalizeDepartment } from '../auth/schemas';
import { useSession } from '../auth/AuthContext';
import { useMyUploads, useSavedResources, useSubjects } from './api';
import { ResourceCard } from './components/ResourceCard';
import { getSubjectsForProfile } from './curriculum';
import type { SubjectNode, SubjectRow, Year1Cycle } from './types';

type LibraryTab = 'browse' | 'uploads' | 'saved';

interface SubjectGridProps {
  folders: SubjectNode[];
  emptyMessage: string;
}

const SubjectGrid: React.FC<SubjectGridProps> = ({ folders, emptyMessage }) => {
  if (folders.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-8 text-center dark:border-navy-700 dark:bg-navy-900/50">
        <Folder className="mx-auto h-9 w-9 text-navy-400 dark:text-cream-400/50" />
        <p className="mt-3 text-sm font-medium text-navy-700 dark:text-cream-300/80">
          {emptyMessage}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {folders.map((folder) => {
        const hasChildren = folder.children.length > 0;
        return (
          <Link
            key={folder.id}
            to={`/library/subjects/${folder.id}`}
            className="group flex flex-col justify-between rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft transition hover:border-coral-400/80 hover:-translate-y-0.5 dark:border-navy-800 dark:bg-navy-900 dark:hover:border-coral-500/70"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral-500/10 text-coral-500 group-hover:bg-coral-500 group-hover:text-white transition-colors">
                  <FolderOpen className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {folder.credits !== null && (
                    <span className="rounded-full bg-cream-200 px-2.5 py-0.5 text-[11px] font-bold text-navy-800 dark:bg-navy-800 dark:text-cream-200">
                      {folder.credits} Cr
                    </span>
                  )}
                  {hasChildren && (
                    <span className="rounded-full bg-coral-100 px-2.5 py-0.5 text-[11px] font-bold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
                      {folder.children.length} options
                    </span>
                  )}
                </div>
              </div>

              <h3 className="mt-4 font-serif text-lg font-bold text-navy-900 group-hover:text-coral-600 dark:text-cream-100 dark:group-hover:text-coral-300 transition-colors">
                {folder.name}
              </h3>

              {hasChildren && (
                <p className="mt-1 text-xs text-navy-600/75 dark:text-cream-300/60 line-clamp-2">
                  {folder.children.map((c) => c.name).join(' • ')}
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between text-xs font-semibold text-coral-600 dark:text-coral-400">
              <span>{hasChildren ? 'Choose option folder' : 'Open folder'}</span>
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        );
      })}
    </div>
  );
};

interface CycleCardsProps {
  onSelectCycle: (cycle: Year1Cycle) => void;
}

const Year1CycleCards: React.FC<CycleCardsProps> = ({ onSelectCycle }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <button
      type="button"
      onClick={() => onSelectCycle('physics')}
      className="group text-left rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft transition hover:border-coral-400 hover:-translate-y-0.5 dark:border-navy-800 dark:bg-navy-900 dark:hover:border-coral-500"
    >
      <div className="flex items-center justify-between">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-coral-400 dark:bg-coral-500/20 dark:text-coral-300">
          <Atom className="h-6 w-6" />
        </div>
        <ChevronRight className="h-5 w-5 text-navy-400 group-hover:text-coral-500 transition-colors" />
      </div>
      <h3 className="mt-4 font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
        Physics Cycle
      </h3>
      <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/70">
        Maths, Physics, AI, Core Subject, Elective, English, Kannada, Idea Lab
      </p>
    </button>

    <button
      type="button"
      onClick={() => onSelectCycle('chemistry')}
      className="group text-left rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft transition hover:border-coral-400 hover:-translate-y-0.5 dark:border-navy-800 dark:bg-navy-900 dark:hover:border-coral-500"
    >
      <div className="flex items-center justify-between">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-coral-400 dark:bg-coral-500/20 dark:text-coral-300">
          <FlaskConical className="h-6 w-6" />
        </div>
        <ChevronRight className="h-5 w-5 text-navy-400 group-hover:text-coral-500 transition-colors" />
      </div>
      <h3 className="mt-4 font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
        Chemistry Cycle
      </h3>
      <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/70">
        Maths, Chemistry, Programming Language, Elective, CAD, English, Indian Constitution, Yoga
      </p>
    </button>
  </div>
);

export const LibraryHomePage: React.FC = () => {
  const { user, profile } = useSession();
  const { getOverallReadiness } = useAppStore();
  const readiness = getOverallReadiness();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTabParam = searchParams.get('tab');
  const activeTab: LibraryTab =
    activeTabParam === 'uploads' || activeTabParam === 'saved' ? activeTabParam : 'browse';

  const myCycleParam = searchParams.get('myCycle');
  const selectedMyCycle: Year1Cycle | null =
    myCycleParam === 'physics' || myCycleParam === 'chemistry' ? myCycleParam : null;

  const profileYear = profile?.year ?? 1;
  const profileDept = normalizeDepartment(profile?.department);

  // "Browse other years" switcher state
  const [showOtherYears, setShowOtherYears] = useState(false);
  const [otherYear, setOtherYear] = useState<number>(profileYear === 1 ? 2 : 1);
  const [otherCycle, setOtherCycle] = useState<Year1Cycle>('physics');
  const [otherBranch, setOtherBranch] = useState<string>(profileDept);

  const subjectsQuery = useSubjects();
  const myUploadsQuery = useMyUploads(activeTab === 'uploads' ? user?.id : undefined);
  const savedQuery = useSavedResources(activeTab === 'saved' ? user?.id : undefined);

  const allSubjects: SubjectRow[] = subjectsQuery.data ?? [];

  const myFoldersResult = useMemo(
    () =>
      getSubjectsForProfile(allSubjects, {
        year: profileYear,
        department: profileDept,
        cycle: profileYear === 1 ? selectedMyCycle : null,
      }),
    [allSubjects, profileYear, profileDept, selectedMyCycle]
  );

  const otherFoldersResult = useMemo(
    () =>
      getSubjectsForProfile(allSubjects, {
        year: otherYear,
        department: otherBranch,
        cycle: otherYear === 1 ? otherCycle : null,
      }),
    [allSubjects, otherYear, otherBranch, otherCycle]
  );

  const setTab = (nextTab: LibraryTab) => {
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'browse') {
      next.delete('tab');
    } else {
      next.set('tab', nextTab);
    }
    setSearchParams(next, { replace: true });
  };

  const setMyCycle = (cycle: Year1Cycle | null) => {
    const next = new URLSearchParams(searchParams);
    if (cycle) {
      next.set('myCycle', cycle);
    } else {
      next.delete('myCycle');
    }
    setSearchParams(next);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-200">
      {/* Header + Upload CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-100 px-3 py-1 text-[11px] font-bold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Academic Resource Library</span>
          </span>
          <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-navy-900 dark:text-cream-100">
            Welcome, {profile?.full_name?.split(' ')[0] || 'RVCE Student'}
          </h1>
          <p className="mt-1 text-sm text-navy-600/80 dark:text-cream-300/70">
            Notes, PYQs, slides, and placement prep organized by your RVCE year and branch.
          </p>
        </div>

        <Link
          to="/library/upload"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-coral-500 px-5 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-coral-600 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Upload Resource</span>
        </Link>
      </div>

      {/* Tabs: Browse / My Uploads / Saved */}
      <div className="flex flex-wrap items-center gap-2 border-b border-cream-300/80 pb-3 dark:border-navy-800">
        {(
          [
            { id: 'browse', label: 'Browse', icon: Layers },
            { id: 'uploads', label: 'My Uploads', icon: Upload },
            { id: 'saved', label: 'Saved', icon: Bookmark },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                isActive
                  ? 'bg-navy-900 text-cream-100 shadow-soft dark:bg-coral-500 dark:text-navy-950'
                  : 'bg-cream-50 text-navy-700 border border-cream-300/80 hover:border-coral-400 dark:bg-navy-900 dark:text-cream-300 dark:border-navy-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'browse' && (
        <div className="space-y-8">
          {/* MY FOLDERS SECTION FIRST */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
                  My Folders
                </h2>
                <p className="text-xs text-navy-600/80 dark:text-cream-300/60">
                  Year {myFoldersResult.year} • {myFoldersResult.department}
                  {selectedMyCycle
                    ? ` • ${selectedMyCycle === 'physics' ? 'Physics' : 'Chemistry'} Cycle`
                    : ''}
                </p>
              </div>

              {myFoldersResult.year === 1 && selectedMyCycle && (
                <button
                  type="button"
                  onClick={() => setMyCycle(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 text-xs font-semibold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>All Year 1 Cycles</span>
                </button>
              )}
            </div>

            {subjectsQuery.isLoading ? (
              <div className="flex items-center gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-8 dark:border-navy-800 dark:bg-navy-900">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
                <span className="text-sm text-navy-700 dark:text-cream-300">
                  Loading curriculum folders...
                </span>
              </div>
            ) : subjectsQuery.error ? (
              <div className="rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
                <div className="flex items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Failed to load folders: {subjectsQuery.error.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void subjectsQuery.refetch()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white hover:bg-coral-600"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : myFoldersResult.requiresCycleChoice ? (
              <Year1CycleCards onSelectCycle={(cycle) => setMyCycle(cycle)} />
            ) : (
              <SubjectGrid
                folders={myFoldersResult.folders}
                emptyMessage="Folders for this year aren't added yet."
              />
            )}
          </section>

          {/* BROWSE OTHER YEARS SWITCHER */}
          <section className="rounded-3xl border border-cream-300/80 bg-cream-50/70 p-5 sm:p-6 shadow-soft dark:border-navy-800 dark:bg-navy-900/70 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                  Browse Other Years & Branches
                </h2>
                <p className="text-xs text-navy-600/80 dark:text-cream-300/60">
                  Explore resources from juniors, seniors, or other RVCE branches.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOtherYears((v) => !v)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 px-4 py-2 text-xs font-bold text-navy-800 transition hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
              >
                <span>{showOtherYears ? 'Hide Switcher' : 'Browse other years'}</span>
              </button>
            </div>

            {showOtherYears && (
              <div className="space-y-4 pt-2 border-t border-cream-300/70 dark:border-navy-800">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
                      Year
                    </label>
                    <select
                      value={otherYear}
                      onChange={(e) => setOtherYear(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
                    >
                      <option value={1}>Year 1</option>
                      <option value={2}>Year 2</option>
                      <option value={3}>Year 3</option>
                      <option value={4}>Year 4</option>
                    </select>
                  </div>

                  {otherYear === 1 ? (
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
                        Cycle
                      </label>
                      <select
                        value={otherCycle}
                        onChange={(e) => setOtherCycle(e.target.value as Year1Cycle)}
                        className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
                      >
                        <option value="physics">Physics Cycle</option>
                        <option value="chemistry">Chemistry Cycle</option>
                      </select>
                    </div>
                  ) : (
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
                        Branch
                      </label>
                      <select
                        value={otherBranch}
                        onChange={(e) => setOtherBranch(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
                      >
                        {RVCE_DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {!subjectsQuery.isLoading && !subjectsQuery.error && (
                  <SubjectGrid
                    folders={otherFoldersResult.folders}
                    emptyMessage="Folders for this year aren't added yet."
                  />
                )}
              </div>
            )}
          </section>

          {/* CSE -> Exams & Placement Prep Featured Entry (Preserved) */}
          <div className="rounded-3xl border border-coral-300/70 bg-gradient-to-br from-navy-900 to-navy-850 p-6 sm:p-8 text-cream-100 shadow-soft-lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-coral-500/20 px-3 py-1 text-xs font-bold text-coral-300">
                  <Compass className="h-3.5 w-3.5" />
                  <span>CSE • Exams & Placement Prep</span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
                  Placement & Internship Prep Engine
                </h2>
                <p className="text-sm text-cream-200/80 leading-relaxed">
                  Track your 682-problem DSA matrix, Full Stack & AI Tools roadmaps, CS Fundamentals
                  (OS, DBMS, CN, OOP), flagship projects, and daily study logs.
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-cream-300/80">
                  <span className="rounded-xl bg-white/10 px-3 py-1 font-semibold">
                    Current Readiness: <strong className="text-coral-300">{readiness}%</strong>
                  </span>
                  <span className="rounded-xl bg-white/10 px-3 py-1">
                    682 DSA Problems • 4 Core Tracks
                  </span>
                </div>
              </div>

              <Link
                to="/library/placement-prep"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-coral-500 px-6 py-3.5 text-sm font-bold text-white shadow-soft transition hover:bg-coral-600 shrink-0"
              >
                <span>Open Placement Prep</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'uploads' && (
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
            My Uploads
          </h2>
          {myUploadsQuery.isLoading ? (
            <div className="flex items-center gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-8 dark:border-navy-800 dark:bg-navy-900">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
              <span className="text-sm text-navy-700 dark:text-cream-300">
                Loading your uploads...
              </span>
            </div>
          ) : myUploadsQuery.error ? (
            <div className="rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
              <p className="text-sm font-bold text-red-600 dark:text-red-400">
                {myUploadsQuery.error.message}
              </p>
              <button
                type="button"
                onClick={() => void myUploadsQuery.refetch()}
                className="mt-3 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
              >
                Retry
              </button>
            </div>
          ) : (myUploadsQuery.data?.length ?? 0) === 0 ? (
            <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-10 text-center dark:border-navy-700 dark:bg-navy-900/50">
              <Upload className="mx-auto h-9 w-9 text-navy-400 dark:text-cream-400/50" />
              <p className="mt-3 text-sm font-medium text-navy-700 dark:text-cream-300/80">
                You haven&apos;t uploaded any resources yet.
              </p>
              <Link
                to="/library/upload"
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-600"
              >
                <Plus className="h-4 w-4" />
                <span>Upload Your First Resource</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {myUploadsQuery.data?.map((res) => (
                <ResourceCard key={res.id} resource={res} showSubjectBadge={true} />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'saved' && (
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
            Saved Bookmarks
          </h2>
          {savedQuery.isLoading ? (
            <div className="flex items-center gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-8 dark:border-navy-800 dark:bg-navy-900">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
              <span className="text-sm text-navy-700 dark:text-cream-300">
                Loading saved resources...
              </span>
            </div>
          ) : savedQuery.error ? (
            <div className="rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
              <p className="text-sm font-bold text-red-600 dark:text-red-400">
                {savedQuery.error.message}
              </p>
              <button
                type="button"
                onClick={() => void savedQuery.refetch()}
                className="mt-3 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
              >
                Retry
              </button>
            </div>
          ) : (savedQuery.data?.length ?? 0) === 0 ? (
            <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-10 text-center dark:border-navy-700 dark:bg-navy-900/50">
              <Bookmark className="mx-auto h-9 w-9 text-navy-400 dark:text-cream-400/50" />
              <p className="mt-3 text-sm font-medium text-navy-700 dark:text-cream-300/80">
                No saved resources yet. Bookmark notes or PYQs to find them quickly here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {savedQuery.data?.map((res) => (
                <ResourceCard key={res.id} resource={res} showSubjectBadge={true} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
