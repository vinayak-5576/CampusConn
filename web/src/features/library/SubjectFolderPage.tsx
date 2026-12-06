import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useSubjectResources, useSubjects } from './api';
import { ResourceCard } from './components/ResourceCard';
import { getSubjectBreadcrumb, getSubjectChildren } from './curriculum';
import { RESOURCE_TYPES, RESOURCE_TYPE_LABELS, type ResourceTypeValue } from './schemas';
import type { ResourceSortOption } from './types';

export const SubjectFolderPage: React.FC = () => {
  const { subjectId } = useParams<{ subjectId: string }>();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ResourceTypeValue>('all');
  const [sortBy, setSortBy] = useState<ResourceSortOption>('votes');

  const subjectsQuery = useSubjects();
  const allSubjects = subjectsQuery.data ?? [];

  const { subject, parent } = useMemo(
    () => (subjectId ? getSubjectBreadcrumb(allSubjects, subjectId) : { subject: null, parent: null }),
    [allSubjects, subjectId]
  );

  const optionChildren = useMemo(
    () => (subjectId ? getSubjectChildren(allSubjects, subjectId) : []),
    [allSubjects, subjectId]
  );

  const isLeafFolder = Boolean(subject && optionChildren.length === 0);
  const resourcesQuery = useSubjectResources(isLeafFolder ? subjectId : undefined);

  const filteredResources = useMemo(() => {
    const items = resourcesQuery.data ?? [];
    const q = searchQuery.trim().toLowerCase();

    return items
      .filter((item) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (!q) return true;
        const haystack = [
          item.title,
          item.description ?? '',
          item.tags.join(' '),
          item.uploader_name ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice()
      .sort((a, b) => {
        if (sortBy === 'votes') {
          if (b.vote_count !== a.vote_count) return b.vote_count - a.vote_count;
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [resourcesQuery.data, searchQuery, typeFilter, sortBy]);

  if (subjectsQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto py-12 flex items-center justify-center gap-3">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
        <span className="text-sm text-navy-700 dark:text-cream-300">Loading folder...</span>
      </div>
    );
  }

  if (subjectsQuery.error) {
    return (
      <div className="max-w-5xl mx-auto rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
        <div className="flex items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400">
          <AlertTriangle className="h-4 w-4" />
          <span>Failed to load curriculum: {subjectsQuery.error.message}</span>
        </div>
        <button
          type="button"
          onClick={() => void subjectsQuery.refetch()}
          className="mt-3 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!subject) {
    return (
      <div className="max-w-5xl mx-auto rounded-3xl border border-cream-300 bg-cream-50 p-8 text-center dark:border-navy-800 dark:bg-navy-900">
        <p className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
          Subject folder not found
        </p>
        <Link
          to="/library"
          className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Back to Library</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-navy-600/80 dark:text-cream-300/60">
        <Link to="/library" className="hover:text-coral-500 transition-colors">
          Academic Library
        </Link>
        {parent && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              to={`/library/subjects/${parent.id}`}
              className="hover:text-coral-500 transition-colors"
            >
              {parent.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-navy-900 dark:text-cream-100">{subject.name}</span>
      </nav>

      {/* Folder Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft dark:border-navy-800 dark:bg-navy-900">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-coral-100 px-2.5 py-0.5 font-bold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
              Year {subject.year}
            </span>
            {subject.cycle && (
              <span className="rounded-full bg-cream-200 px-2.5 py-0.5 font-semibold capitalize text-navy-800 dark:bg-navy-800 dark:text-cream-200">
                {subject.cycle} Cycle
              </span>
            )}
            {subject.credits !== null && (
              <span className="rounded-full bg-cream-200 px-2.5 py-0.5 font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200">
                {subject.credits} Credits
              </span>
            )}
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 dark:text-cream-100">
            {subject.name}
          </h1>
          <p className="text-xs text-navy-600/80 dark:text-cream-300/70">
            {optionChildren.length > 0
              ? 'Select an option sub-folder below to browse or upload resources.'
              : 'Browse uploaded notes, PYQs, slides, and reference links for this subject.'}
          </p>
        </div>

        {isLeafFolder && (
          <Link
            to={`/library/upload?subjectId=${subject.id}`}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-coral-500 px-5 py-3 text-xs font-bold text-white shadow-soft transition hover:bg-coral-600 shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Upload to {subject.name}</span>
          </Link>
        )}
      </div>

      {/* Option Sub-Folders View */}
      {optionChildren.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {optionChildren.map((child) => (
            <Link
              key={child.id}
              to={`/library/subjects/${child.id}`}
              className="group flex items-center justify-between rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft transition hover:border-coral-400 hover:-translate-y-0.5 dark:border-navy-800 dark:bg-navy-900 dark:hover:border-coral-500"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral-500/10 text-coral-500 group-hover:bg-coral-500 group-hover:text-white transition-colors">
                  <FolderOpen className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold text-navy-900 group-hover:text-coral-600 dark:text-cream-100 dark:group-hover:text-coral-300">
                    {child.name}
                  </h2>
                  <p className="text-xs text-navy-600/75 dark:text-cream-300/60">
                    {subject.name} option
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-navy-400 group-hover:text-coral-500" />
            </Link>
          ))}
        </div>
      ) : (
        /* Leaf Folder Resource List + Filters */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, tags, or uploader..."
                className="w-full rounded-2xl border border-cream-300 bg-cream-50 pl-10 pr-4 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-cream-100"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | ResourceTypeValue)}
                aria-label="Filter by resource type"
                className="rounded-2xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-xs font-bold text-navy-800 focus:border-coral-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200"
              >
                <option value="all">All Types</option>
                {RESOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {RESOURCE_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSortBy((prev) => (prev === 'votes' ? 'newest' : 'votes'))}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-coral-500" />
                <span>{sortBy === 'votes' ? 'Most Voted' : 'Newest'}</span>
              </button>
            </div>
          </div>

          {resourcesQuery.isLoading ? (
            <div className="flex items-center gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-8 dark:border-navy-800 dark:bg-navy-900">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
              <span className="text-sm text-navy-700 dark:text-cream-300">
                Loading resources...
              </span>
            </div>
          ) : resourcesQuery.error ? (
            <div className="rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
              <div className="flex items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400">
                <AlertTriangle className="h-4 w-4" />
                <span>Failed to load resources: {resourcesQuery.error.message}</span>
              </div>
              <button
                type="button"
                onClick={() => void resourcesQuery.refetch()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : filteredResources.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-10 text-center dark:border-navy-700 dark:bg-navy-900/50">
              <FolderOpen className="mx-auto h-10 w-10 text-navy-400 dark:text-cream-400/50" />
              <p className="mt-3 text-sm font-medium text-navy-800 dark:text-cream-200">
                {(resourcesQuery.data?.length ?? 0) === 0
                  ? 'No resources yet. Be the first to upload.'
                  : 'No resources match your search or filter.'}
              </p>
              {(resourcesQuery.data?.length ?? 0) === 0 && (
                <Link
                  to={`/library/upload?subjectId=${subject.id}`}
                  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-600"
                >
                  <Plus className="h-4 w-4" />
                  <span>Upload Resource</span>
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredResources.map((res) => (
                <ResourceCard key={res.id} resource={res} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
