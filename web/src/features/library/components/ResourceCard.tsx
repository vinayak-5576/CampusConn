import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowBigUp,
  Bookmark,
  FileText,
  Layers,
  User as UserIcon,
} from 'lucide-react';
import { RESOURCE_TYPE_LABELS } from '../schemas';
import { useToggleBookmark, useToggleVote } from '../api';
import { useSession } from '../../auth/AuthContext';
import type { ResourceSummary } from '../types';

interface ResourceCardProps {
  resource: ResourceSummary;
  showSubjectBadge?: boolean;
}

export const ResourceCard: React.FC<ResourceCardProps> = ({
  resource,
  showSubjectBadge = false,
}) => {
  const { user } = useSession();
  const toggleVote = useToggleVote();
  const toggleBookmark = useToggleBookmark();

  const handleVote = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || toggleVote.isPending) return;
    toggleVote.mutate({
      resourceId: resource.id,
      currentlyVoted: resource.has_voted,
      userId: user.id,
    });
  };

  const handleBookmark = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || toggleBookmark.isPending) return;
    toggleBookmark.mutate({
      resourceId: resource.id,
      currentlyBookmarked: resource.has_bookmarked,
      userId: user.id,
    });
  };

  const formattedDate = new Date(resource.created_at).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <Link
      to={`/library/resources/${resource.id}`}
      className="group block rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft transition hover:border-coral-400/80 hover:shadow-md dark:border-navy-800 dark:bg-navy-900 dark:hover:border-coral-500/70"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-coral-100 px-2.5 py-0.5 text-[11px] font-bold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
              {RESOURCE_TYPE_LABELS[resource.type]}
            </span>

            {showSubjectBadge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-cream-200/90 px-2.5 py-0.5 text-[11px] font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200">
                <Layers className="h-3 w-3 text-coral-500" />
                {resource.subject_name}
              </span>
            )}

            <span className="inline-flex items-center gap-1 text-[11px] text-navy-600/80 dark:text-cream-300/60">
              <FileText className="h-3 w-3" />
              {resource.item_count} {resource.item_count === 1 ? 'item' : 'items'}
            </span>
          </div>

          <h3 className="font-serif text-lg font-bold text-navy-900 group-hover:text-coral-600 dark:text-cream-100 dark:group-hover:text-coral-300 transition-colors line-clamp-2">
            {resource.title}
          </h3>

          {resource.description && (
            <p className="text-xs leading-relaxed text-navy-600/80 dark:text-cream-300/70 line-clamp-2">
              {resource.description}
            </p>
          )}

          {resource.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {resource.tags.slice(0, 5).map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg bg-cream-200/70 px-2 py-0.5 text-[11px] font-medium text-navy-700 dark:bg-navy-850 dark:text-cream-300/80"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-navy-600/75 dark:text-cream-300/60">
            <span className="inline-flex items-center gap-1 font-medium text-navy-800 dark:text-cream-200">
              <UserIcon className="h-3 w-3 text-coral-500" />
              {resource.uploader_name || 'RVCE Student'}
              {resource.uploader_department ? ` • ${resource.uploader_department}` : ''}
            </span>
            <span>{formattedDate}</span>
          </div>
        </div>

        <div className="flex sm:flex-col items-center gap-2 shrink-0 self-end sm:self-start">
          <button
            type="button"
            onClick={handleVote}
            disabled={toggleVote.isPending}
            aria-label={resource.has_voted ? 'Remove upvote' : 'Upvote resource'}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition ${
              resource.has_voted
                ? 'border-coral-500 bg-coral-500 text-white shadow-sm'
                : 'border-cream-300 bg-cream-100 text-navy-800 hover:border-coral-400 hover:text-coral-600 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200 dark:hover:border-coral-500'
            }`}
          >
            <ArrowBigUp className={`h-4 w-4 ${resource.has_voted ? 'fill-current' : ''}`} />
            <span>{resource.vote_count}</span>
          </button>

          <button
            type="button"
            onClick={handleBookmark}
            disabled={toggleBookmark.isPending}
            aria-label={resource.has_bookmarked ? 'Remove bookmark' : 'Bookmark resource'}
            className={`inline-flex items-center justify-center rounded-2xl border p-2 transition ${
              resource.has_bookmarked
                ? 'border-coral-500 bg-coral-50 text-coral-600 dark:bg-coral-500/20 dark:text-coral-300'
                : 'border-cream-300 bg-cream-100 text-navy-700 hover:border-coral-400 hover:text-coral-600 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-300'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${resource.has_bookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>
    </Link>
  );
};
