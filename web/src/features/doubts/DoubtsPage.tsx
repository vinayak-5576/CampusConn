import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowBigUp,
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  FolderTree,
  Loader2,
  MessageCircleQuestion,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useSession } from '../auth/AuthContext';
import { useSubjects } from '../library/api';
import { SubjectTreePicker } from '../library/components/SubjectTreePicker';
import { useDoubtsFeed, useToggleDoubtVote } from './api';
import { AskDoubtModal, type AskDoubtPrefill } from './components/AskDoubtModal';
import {
  DOUBT_CATEGORIES,
  DOUBT_CATEGORY_LABELS,
  DOUBT_SORTS,
  DOUBT_SORT_LABELS,
  getProblemPlatformInfo,
  prepTrackerPrefillSchema,
  type DoubtCategory,
  type DoubtSort,
  type DoubtTab,
} from './schemas';
import type { DoubtFeedItem } from './types';

const TAB_OPTIONS: { id: DoubtTab; label: string }[] = [
  { id: 'for_you', label: 'For You' },
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'My Doubts' },
  { id: 'my_answers', label: 'My Answers' },
  { id: 'unanswered', label: 'Unanswered' },
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export const DoubtsPage: React.FC = () => {
  const { user, profile } = useSession();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState<DoubtTab>('for_you');
  const [category, setCategory] = useState<DoubtCategory | 'all'>('all');
  const [subjectId, setSubjectId] = useState('');
  const [showSubjectFilter, setShowSubjectFilter] = useState(false);
  const [tagFilter, setTagFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sort, setSort] = useState<DoubtSort>('active');
  const [isAskOpen, setIsAskOpen] = useState(false);
  const [askPrefill, setAskPrefill] = useState<AskDoubtPrefill | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // Treat incoming PrepTracker prefill query params as untrusted: validate via Zod, prefill only.
  useEffect(() => {
    if (searchParams.get('ask') !== '1') return;

    const parsed = prepTrackerPrefillSchema.safeParse({
      category: searchParams.get('category'),
      title: searchParams.get('title') ?? '',
      problem_url: searchParams.get('problemUrl') || undefined,
    });

    if (parsed.success) {
      setAskPrefill({
        category: parsed.data.category,
        title: parsed.data.title,
        problem_url: parsed.data.problem_url ?? '',
      });
      setIsAskOpen(true);
    }

    const cleaned = new URLSearchParams(searchParams);
    cleaned.delete('ask');
    cleaned.delete('category');
    cleaned.delete('title');
    cleaned.delete('problemUrl');
    setSearchParams(cleaned, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const subjectsQuery = useSubjects();
  const subjects = subjectsQuery.data ?? [];
  const selectedSubject = subjects.find((s) => s.id === subjectId) ?? null;

  const feedQuery = useDoubtsFeed({
    tab,
    category,
    subjectId,
    tag: tagFilter,
    search: debouncedSearch,
    sort,
    userId: user?.id,
  });

  const toggleVote = useToggleDoubtVote();

  // Dedupe items by id across infinite pages (especially important for offset-based For You feed)
  const items = useMemo<DoubtFeedItem[]>(() => {
    const seen = new Set<string>();
    const merged: DoubtFeedItem[] = [];
    for (const page of feedQuery.data?.pages ?? []) {
      for (const item of page.items) {
        if (!item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [feedQuery.data?.pages]);

  const totalCount = feedQuery.data?.pages[0]?.totalCount ?? null;

  // IntersectionObserver infinite scroll (20 per page)
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !feedQuery.hasNextPage || feedQuery.isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && feedQuery.hasNextPage && !feedQuery.isFetchingNextPage) {
          void feedQuery.fetchNextPage();
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [
    feedQuery.hasNextPage,
    feedQuery.isFetchingNextPage,
    feedQuery.fetchNextPage,
    items.length,
  ]);

  const hasActiveFilters =
    category !== 'all' || subjectId !== '' || tagFilter.trim() !== '' || debouncedSearch !== '';

  const clearAllFilters = () => {
    setCategory('all');
    setSubjectId('');
    setTagFilter('');
    setSearchInput('');
    setDebouncedSearch('');
  };

  const handleToggleVote = async (doubtId: string, isOwn: boolean) => {
    setVoteError(null);
    if (isOwn) {
      setVoteError('You cannot upvote your own doubt.');
      return;
    }
    try {
      await toggleVote.mutateAsync({
        targetType: 'doubt',
        targetId: doubtId,
        doubtId,
      });
    } catch (err: unknown) {
      setVoteError(err instanceof Error ? err.message : 'Unable to update vote.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 dark:text-cream-100">
            Doubt-Solving Forum
          </h1>
          <p className="mt-1 text-sm text-navy-600/85 dark:text-cream-300/70">
            Coursework, research, projects, and placement DSA help from RVCE peers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setAskPrefill(null);
            setIsAskOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-coral-500 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-coral-600 transition shrink-0"
        >
          <Plus className="h-4 w-4" />
          Ask a Doubt
        </button>
      </div>

      {/* Tabs + Sort */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-cream-300/80 pb-3 dark:border-navy-800">
        <div className="flex flex-wrap gap-2">
          {TAB_OPTIONS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-navy-900 text-cream-100 dark:bg-coral-500 dark:text-navy-950'
                    : 'bg-cream-200/70 text-navy-700 hover:bg-cream-300/70 dark:bg-navy-850 dark:text-cream-300 dark:hover:bg-navy-800'
                }`}
              >
                {t.id === 'for_you' && <Sparkles className="h-3.5 w-3.5" />}
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="doubt-sort"
            className="text-xs font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60"
          >
            Sort
          </label>
          <select
            id="doubt-sort"
            value={tab === 'for_you' ? 'for_you' : sort}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'for_you') {
                setTab('for_you');
              } else {
                if (tab === 'for_you') setTab('all');
                setSort(val as DoubtSort);
              }
            }}
            className="rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-xs font-semibold text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
          >
            <option value="for_you">For You (Personalized)</option>
            {DOUBT_SORTS.map((s) => (
              <option key={s} value={s}>
                {DOUBT_SORT_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-cream-300/80 bg-cream-50/90 p-4 dark:border-navy-800 dark:bg-navy-900/70">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-500/70 dark:text-cream-400/60" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, details, or tags..."
              className="w-full rounded-xl border border-cream-300 bg-cream-100/60 py-2.5 pl-10 pr-3.5 text-sm text-navy-900 placeholder:text-navy-500/60 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
          </div>

          <div className="relative md:col-span-3">
            <Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-500/70 dark:text-cream-400/60" />
            <input
              type="text"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              placeholder="Filter by tag..."
              className="w-full rounded-xl border border-cream-300 bg-cream-100/60 py-2.5 pl-10 pr-3.5 text-sm text-navy-900 placeholder:text-navy-500/60 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
          </div>

          <div className="md:col-span-3 flex gap-2">
            <button
              type="button"
              onClick={() => setShowSubjectFilter((v) => !v)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                subjectId || showSubjectFilter
                  ? 'border-coral-500 bg-coral-500/10 text-coral-600 dark:text-coral-400'
                  : 'border-cream-300 bg-cream-100/70 text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200'
              }`}
            >
              <FolderTree className="h-3.5 w-3.5" />
              {selectedSubject ? selectedSubject.name : 'Subject'}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-cream-300 px-3 py-2 text-xs font-semibold text-navy-700 hover:bg-cream-200 dark:border-navy-700 dark:text-cream-300 dark:hover:bg-navy-800"
                title="Clear all filters"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Category filter pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-navy-600/70 dark:text-cream-300/60 mr-1">
            <Filter className="h-3 w-3" />
            Category:
          </span>
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
              category === 'all'
                ? 'bg-coral-500 text-white'
                : 'bg-cream-200/70 text-navy-700 hover:bg-cream-300 dark:bg-navy-850 dark:text-cream-300'
            }`}
          >
            All
          </button>
          {DOUBT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                category === cat
                  ? 'bg-coral-500 text-white'
                  : 'bg-cream-200/70 text-navy-700 hover:bg-cream-300 dark:bg-navy-850 dark:text-cream-300'
              }`}
            >
              {DOUBT_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Collapsible Curriculum Subject Tree Filter */}
        {showSubjectFilter && (
          <div className="pt-2 border-t border-cream-200 dark:border-navy-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-navy-800 dark:text-cream-200">
                Filter by Curriculum Subject
              </span>
              {subjectId && (
                <button
                  type="button"
                  onClick={() => setSubjectId('')}
                  className="text-xs font-semibold text-coral-600 hover:underline dark:text-coral-400"
                >
                  Clear subject filter
                </button>
              )}
            </div>
            <SubjectTreePicker
              subjects={subjects}
              selectedSubjectId={subjectId}
              onSelectSubjectId={(id) => setSubjectId(id)}
              defaultYear={profile?.year}
              defaultDepartment={profile?.department}
            />
          </div>
        )}
      </div>

      {voteError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
          <span>{voteError}</span>
          <button
            type="button"
            onClick={() => setVoteError(null)}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Feed States */}
      {feedQuery.isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-52 animate-pulse rounded-3xl border border-cream-300/70 bg-cream-100/70 dark:border-navy-800 dark:bg-navy-900/60"
            />
          ))}
        </div>
      ) : feedQuery.isError ? (
        <div className="rounded-3xl border border-red-300 bg-red-50 p-6 text-center dark:border-red-500/40 dark:bg-red-500/10">
          <AlertTriangle className="mx-auto h-8 w-8 text-red-500" />
          <p className="mt-2 text-sm font-bold text-red-800 dark:text-red-300">
            Failed to load doubts
          </p>
          <p className="mt-1 text-xs text-red-700/90 dark:text-red-300/80">
            {feedQuery.error.message}
          </p>
          <button
            type="button"
            onClick={() => void feedQuery.refetch()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-10 text-center dark:border-navy-800 dark:bg-navy-900/60">
          <MessageCircleQuestion className="mx-auto h-10 w-10 text-coral-500" />
          <h3 className="mt-3 font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            No doubts match this view
          </h3>
          <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/65">
            {hasActiveFilters
              ? 'Try clearing one or more filters or broadening your search.'
              : tab === 'for_you'
                ? 'No peer doubts yet to personalize, or switch to All / Ask a Doubt.'
                : 'Be the first to start a discussion with your RVCE peers.'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-800 hover:bg-cream-200 dark:border-navy-700 dark:text-cream-200 dark:hover:bg-navy-800"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setAskPrefill(null);
                setIsAskOpen(true);
              }}
              className="rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white hover:bg-coral-600"
            >
              Ask a Doubt
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {totalCount !== null && (
            <p className="text-xs font-semibold text-navy-600/80 dark:text-cream-300/60">
              Showing {items.length} of {totalCount} doubts
            </p>
          )}

          {items.map((doubt) => {
            const isOwn = user?.id === doubt.author_id;
            const platformInfo = getProblemPlatformInfo(doubt.problem_url);

            return (
              <article
                key={doubt.id}
                className="overflow-hidden rounded-3xl border border-cream-300/80 bg-cream-50/95 shadow-soft-sm transition hover:border-coral-400/70 dark:border-navy-800 dark:bg-navy-900/75"
              >
                {/* Card Header: Author + Category / Match Reason */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-200/70 px-5 py-3.5 dark:border-navy-800/80">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {doubt.author_avatar_url ? (
                      <img
                        src={doubt.author_avatar_url}
                        alt={doubt.author_name ?? 'Student'}
                        className="h-8 w-8 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900/10 text-navy-700 dark:bg-cream-100/10 dark:text-cream-200 shrink-0">
                        <UserIcon className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs sm:text-sm font-bold text-navy-900 dark:text-cream-100">
                        {doubt.author_name || 'RVCE Student'}
                      </p>
                      <p className="text-[11px] text-navy-600/75 dark:text-cream-300/60">
                        {[
                          doubt.author_department,
                          doubt.author_year ? `Year ${doubt.author_year}` : null,
                          formatRelativeTime(doubt.last_activity_at),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {doubt.match_reason && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-coral-500/15 px-2.5 py-0.5 text-[11px] font-bold text-coral-600 dark:text-coral-300">
                        <Sparkles className="h-3 w-3" />
                        {doubt.match_reason}
                      </span>
                    )}
                    <span className="rounded-full bg-navy-900/10 px-2.5 py-0.5 text-[11px] font-bold text-navy-800 dark:bg-cream-100/10 dark:text-cream-200">
                      {DOUBT_CATEGORY_LABELS[doubt.category]}
                    </span>
                    {doubt.subject_name && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                        {doubt.subject_name}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Body: Title + 2-line preview + Problem Link chip */}
                <div className="space-y-3 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/doubts/${doubt.id}`}
                      className="font-serif text-lg sm:text-xl font-bold text-navy-900 hover:text-coral-600 dark:text-cream-100 dark:hover:text-coral-400 transition"
                    >
                      {doubt.title}
                    </Link>

                    {platformInfo && doubt.problem_url && (
                      <a
                        href={doubt.problem_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-indigo-300/70 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                      >
                        <span>{platformInfo.label}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <p className="line-clamp-2 text-xs sm:text-sm text-navy-700/85 dark:text-cream-200/75 whitespace-pre-line">
                    {doubt.body}
                  </p>

                  {/* First image attachment thumbnail (lazy loaded via signed URL) */}
                  {doubt.first_image_signed_url && (
                    <Link
                      to={`/doubts/${doubt.id}`}
                      className="block overflow-hidden rounded-2xl border border-cream-300/70 bg-navy-950/5 dark:border-navy-800 dark:bg-navy-950/50"
                    >
                      <img
                        src={doubt.first_image_signed_url}
                        alt={doubt.title}
                        loading="lazy"
                        className="max-h-72 w-full object-cover transition duration-200 hover:scale-[1.01]"
                      />
                    </Link>
                  )}

                  {/* Tags */}
                  {doubt.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {doubt.tags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTagFilter(t)}
                          className="rounded-lg bg-cream-200/80 px-2 py-0.5 text-[11px] font-semibold text-navy-700 hover:bg-coral-500/15 hover:text-coral-600 dark:bg-navy-800 dark:text-cream-300 dark:hover:text-coral-400"
                        >
                          #{t}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Footer: Vote, Answers, Accepted Badge, Attachments */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cream-200/70 bg-cream-100/40 px-5 py-3 text-xs dark:border-navy-800/80 dark:bg-navy-850/40">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleVote(doubt.id, isOwn)}
                      disabled={toggleVote.isPending}
                      title={
                        isOwn
                          ? 'You cannot upvote your own doubt'
                          : doubt.my_vote
                            ? 'Remove upvote'
                            : 'Upvote doubt'
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition ${
                        doubt.my_vote
                          ? 'border-coral-500 bg-coral-500/15 text-coral-600 dark:text-coral-400'
                          : isOwn
                            ? 'border-cream-200 bg-cream-100/50 text-navy-400 cursor-not-allowed dark:border-navy-800 dark:bg-navy-850/40 dark:text-cream-400/40'
                            : 'border-cream-300 bg-cream-50 text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200'
                      }`}
                    >
                      <ArrowBigUp className={`h-4 w-4 ${doubt.my_vote ? 'fill-current' : ''}`} />
                      <span>{doubt.vote_count}</span>
                    </button>

                    <Link
                      to={`/doubts/${doubt.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 font-semibold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>
                        {doubt.answer_count}{' '}
                        {doubt.answer_count === 1 ? 'answer' : 'answers'}
                      </span>
                    </Link>

                    {doubt.attachment_count > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-navy-600/80 dark:text-cream-300/65">
                        <Paperclip className="h-3.5 w-3.5" />
                        {doubt.attachment_count}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {doubt.has_accepted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Solved
                      </span>
                    )}
                    <span
                      className="inline-flex items-center gap-1 text-[11px] text-navy-600/75 dark:text-cream-300/60"
                      title={`Last activity ${new Date(doubt.last_activity_at).toLocaleString()}`}
                    >
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(doubt.last_activity_at)}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Infinite Scroll Sentinel & Manual Load More Fallback */}
          <div ref={loadMoreRef} className="flex flex-col items-center justify-center py-4">
            {feedQuery.isFetchingNextPage ? (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-navy-600 dark:text-cream-300">
                <Loader2 className="h-4 w-4 animate-spin text-coral-500" />
                Loading more doubts...
              </div>
            ) : feedQuery.hasNextPage ? (
              <button
                type="button"
                onClick={() => void feedQuery.fetchNextPage()}
                className="rounded-xl border border-cream-300 bg-cream-50 px-4 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
              >
                Load more doubts
              </button>
            ) : (
              <p className="text-xs text-navy-500/80 dark:text-cream-400/60">
                You&apos;ve reached the end of this feed.
              </p>
            )}
          </div>
        </div>
      )}

      {user && (
        <AskDoubtModal
          isOpen={isAskOpen}
          onClose={() => {
            setIsAskOpen(false);
            setAskPrefill(null);
          }}
          userId={user.id}
          subjects={subjects}
          defaultYear={profile?.year}
          defaultDepartment={profile?.department}
          initialPrefill={askPrefill}
          onCreated={(doubtId) => navigate(`/doubts/${doubtId}`)}
        />
      )}
    </div>
  );
};
