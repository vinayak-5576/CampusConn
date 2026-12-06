import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  ArrowBigUp,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Link2,
  Pencil,
  RefreshCw,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useSession } from '../auth/AuthContext';
import {
  getSignedPdfUrl,
  useDeleteResource,
  useResourceDetail,
  useSubjects,
  useSubmitReport,
  useToggleBookmark,
  useToggleVote,
} from './api';
import { getSubjectBreadcrumb } from './curriculum';
import {
  reportFormSchema,
  RESOURCE_TYPE_LABELS,
  type ReportFormValues,
} from './schemas';

function formatBytes(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ResourceDetailPage: React.FC = () => {
  const { resourceId } = useParams<{ resourceId: string }>();
  const navigate = useNavigate();
  const { user } = useSession();

  const subjectsQuery = useSubjects();
  const detailQuery = useResourceDetail(resourceId);
  const toggleVote = useToggleVote();
  const toggleBookmark = useToggleBookmark();
  const deleteResource = useDeleteResource();
  const submitReport = useSubmitReport();

  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingPdfId, setLoadingPdfId] = useState<string | null>(null);
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [showReportForm, setShowReportForm] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset: resetReport,
    formState: { errors: reportErrors, isSubmitting: isReporting },
  } = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: { reason: '' },
  });

  const allSubjects = subjectsQuery.data ?? [];
  const resource = detailQuery.data?.resource;
  const items = detailQuery.data?.items ?? [];

  const { subject, parent } = useMemo(
    () =>
      resource
        ? getSubjectBreadcrumb(allSubjects, resource.subject_id)
        : { subject: null, parent: null },
    [allSubjects, resource]
  );

  const ensureSignedUrl = async (itemId: string, filePath: string): Promise<string | null> => {
    if (signedUrls[itemId]) return signedUrls[itemId];
    setPdfError(null);
    setLoadingPdfId(itemId);
    try {
      const url = await getSignedPdfUrl(filePath);
      setSignedUrls((prev) => ({ ...prev, [itemId]: url }));
      return url;
    } catch (err: unknown) {
      setPdfError(err instanceof Error ? err.message : 'Unable to load PDF.');
      return null;
    } finally {
      setLoadingPdfId(null);
    }
  };

  const handleTogglePreview = async (itemId: string, filePath: string) => {
    if (activePreviewId === itemId) {
      setActivePreviewId(null);
      return;
    }
    const url = await ensureSignedUrl(itemId, filePath);
    if (url) {
      setActivePreviewId(itemId);
    }
  };

  const handleOpenOrDownloadPdf = async (
    itemId: string,
    filePath: string,
    label: string,
    download: boolean
  ) => {
    const url = await ensureSignedUrl(itemId, filePath);
    if (!url) return;

    if (download) {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${label}.pdf`;
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleReportSubmit = async (values: ReportFormValues) => {
    if (!user || !resource) return;
    setActionError(null);
    try {
      await submitReport.mutateAsync({
        resourceId: resource.id,
        reason: values.reason,
        userId: user.id,
      });
      setReportSubmitted(true);
      setShowReportForm(false);
      resetReport();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  const handleDelete = async () => {
    if (!resource) return;
    setActionError(null);
    try {
      const subjectId = resource.subject_id;
      await deleteResource.mutateAsync({ resourceId: resource.id });
      navigate(`/library/subjects/${subjectId}`, { replace: true });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete resource.');
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-12 flex items-center justify-center gap-3">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
        <span className="text-sm text-navy-700 dark:text-cream-300">Loading resource...</span>
      </div>
    );
  }

  if (detailQuery.error || !resource) {
    return (
      <div className="max-w-4xl mx-auto rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
        <div className="flex items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400">
          <AlertTriangle className="h-4 w-4" />
          <span>{detailQuery.error?.message || 'Resource not found.'}</span>
        </div>
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
          <Link
            to="/library"
            className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100 px-4 py-2 text-xs font-bold text-navy-800 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Back to Library</span>
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = user?.id === resource.uploader_id;
  const pdfItems = items.filter((i) => i.kind === 'file' && i.file_path);
  const linkItems = items.filter((i) => i.kind === 'link' && i.url);

  const formattedDate = new Date(resource.created_at).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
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
        {subject && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              to={`/library/subjects/${subject.id}`}
              className="hover:text-coral-500 transition-colors"
            >
              {subject.name}
            </Link>
          </>
        )}
      </nav>

      {/* Main Resource Card */}
      <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 sm:p-8 shadow-soft space-y-5 dark:border-navy-800 dark:bg-navy-900">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-coral-100 px-3 py-0.5 text-xs font-bold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
                {RESOURCE_TYPE_LABELS[resource.type]}
              </span>
              <span className="rounded-full bg-cream-200 px-3 py-0.5 text-xs font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200">
                Year {resource.subject_year}
                {resource.subject_cycle
                  ? ` • ${resource.subject_cycle === 'physics' ? 'Physics' : 'Chemistry'} Cycle`
                  : ''}
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 dark:text-cream-100">
              {resource.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-navy-600/80 dark:text-cream-300/70">
              <span className="inline-flex items-center gap-1.5 font-semibold text-navy-800 dark:text-cream-200">
                <UserIcon className="h-3.5 w-3.5 text-coral-500" />
                {resource.uploader_name || 'RVCE Student'}
                {resource.uploader_usn ? ` (${resource.uploader_usn})` : ''}
              </span>
              {resource.uploader_department && <span>{resource.uploader_department}</span>}
              <span>• Uploaded {formattedDate}</span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!user || toggleVote.isPending}
              onClick={() =>
                user &&
                toggleVote.mutate({
                  resourceId: resource.id,
                  currentlyVoted: resource.has_voted,
                  userId: user.id,
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs font-bold transition ${
                resource.has_voted
                  ? 'border-coral-500 bg-coral-500 text-white shadow-sm'
                  : 'border-cream-300 bg-cream-100 text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200'
              }`}
            >
              <ArrowBigUp className={`h-4 w-4 ${resource.has_voted ? 'fill-current' : ''}`} />
              <span>{resource.vote_count}</span>
            </button>

            <button
              type="button"
              disabled={!user || toggleBookmark.isPending}
              onClick={() =>
                user &&
                toggleBookmark.mutate({
                  resourceId: resource.id,
                  currentlyBookmarked: resource.has_bookmarked,
                  userId: user.id,
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs font-bold transition ${
                resource.has_bookmarked
                  ? 'border-coral-500 bg-coral-50 text-coral-600 dark:bg-coral-500/20 dark:text-coral-300'
                  : 'border-cream-300 bg-cream-100 text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${resource.has_bookmarked ? 'fill-current' : ''}`} />
              <span>{resource.has_bookmarked ? 'Saved' : 'Save'}</span>
            </button>

            {!isOwner && (
              <button
                type="button"
                onClick={() => setShowReportForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-cream-300 bg-cream-100 px-3.5 py-2 text-xs font-semibold text-navy-700 hover:border-red-400 hover:text-red-600 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-300"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Report</span>
              </button>
            )}
          </div>
        </div>

        {resource.description && (
          <p className="whitespace-pre-line text-sm leading-relaxed text-navy-700 dark:text-cream-200/90">
            {resource.description}
          </p>
        )}

        {resource.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {resource.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-lg bg-cream-200/80 px-2.5 py-1 text-xs font-medium text-navy-800 dark:bg-navy-850 dark:text-cream-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Owner controls */}
        {isOwner && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cream-300/70 pt-4 dark:border-navy-800">
            <span className="text-xs font-medium text-navy-600/80 dark:text-cream-300/60">
              You uploaded this resource
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/library/resources/${resource.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100 px-4 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
              >
                <Pencil className="h-3.5 w-3.5 text-coral-500" />
                <span>Edit</span>
              </Link>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deleteResource.isPending}
                    onClick={() => void handleDelete()}
                    className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {deleteResource.isPending ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-xl border border-cream-300 px-3 py-2 text-xs font-semibold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {actionError && (
        <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
          <span>{actionError}</span>
        </div>
      )}

      {reportSubmitted && (
        <div className="flex items-center gap-2 rounded-2xl border border-coral-200 bg-coral-50 p-4 text-xs font-medium text-coral-800 dark:border-coral-900 dark:bg-coral-950/40 dark:text-coral-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-coral-500" />
          <span>Report submitted. Thank you for helping keep the library clean.</span>
        </div>
      )}

      {/* Report Form */}
      {showReportForm && (
        <form
          onSubmit={handleSubmit(handleReportSubmit)}
          className="rounded-3xl border border-red-200 bg-cream-50 p-5 shadow-soft space-y-3 dark:border-red-900/60 dark:bg-navy-900"
        >
          <h2 className="font-serif text-base font-bold text-navy-900 dark:text-cream-100">
            Report Resource
          </h2>
          <textarea
            rows={2}
            {...register('reason')}
            placeholder="Describe what is wrong (broken link, wrong subject, spam, inappropriate content)..."
            className="w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-xs text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
          />
          {reportErrors.reason && (
            <p className="text-xs text-red-600 dark:text-red-400">{reportErrors.reason.message}</p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReportForm(false)}
              className="rounded-xl border border-cream-300 px-3.5 py-2 text-xs font-semibold text-navy-700 dark:border-navy-700 dark:text-cream-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isReporting}
              className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {isReporting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      )}

      {pdfError && (
        <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{pdfError}</span>
        </div>
      )}

      {/* Attached PDFs */}
      {pdfItems.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
            PDF Documents ({pdfItems.length})
          </h2>

          {pdfItems.map((item) => {
            const filePath = item.file_path ?? '';
            const isPreviewOpen = activePreviewId === item.id;
            const isLoadingThis = loadingPdfId === item.id;
            const previewUrl = signedUrls[item.id];

            return (
              <div
                key={item.id}
                className="rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft space-y-4 dark:border-navy-800 dark:bg-navy-900"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral-500/10 text-coral-500 shrink-0">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-navy-900 dark:text-cream-100 truncate">
                        {item.label}
                      </p>
                      <p className="text-xs text-navy-600/75 dark:text-cream-300/60">
                        PDF Document{item.size_bytes ? ` • ${formatBytes(item.size_bytes)}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isLoadingThis}
                      onClick={() => void handleTogglePreview(item.id, filePath)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100 px-3.5 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
                    >
                      {isPreviewOpen ? (
                        <EyeOff className="h-3.5 w-3.5 text-coral-500" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 text-coral-500" />
                      )}
                      <span>
                        {isLoadingThis ? 'Loading...' : isPreviewOpen ? 'Hide Preview' : 'Preview'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isLoadingThis}
                      onClick={() =>
                        void handleOpenOrDownloadPdf(item.id, filePath, item.label, false)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100 px-3.5 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open</span>
                    </button>

                    <button
                      type="button"
                      disabled={isLoadingThis}
                      onClick={() =>
                        void handleOpenOrDownloadPdf(item.id, filePath, item.label, true)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-cream-100 hover:bg-navy-800 dark:bg-coral-500 dark:text-navy-950"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>

                {isPreviewOpen && previewUrl && (
                  <div className="overflow-hidden rounded-2xl border border-cream-300 dark:border-navy-700 bg-white">
                    <iframe
                      src={previewUrl}
                      title={item.label}
                      className="h-[520px] w-full"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* External Links */}
      {linkItems.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
            External Links ({linkItems.length})
          </h2>

          <div className="grid grid-cols-1 gap-3">
            {linkItems.map((item) => (
              <a
                key={item.id}
                href={item.url ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-4 shadow-soft transition hover:border-coral-400 dark:border-navy-800 dark:bg-navy-900 dark:hover:border-coral-500"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral-500/10 text-coral-500 shrink-0">
                    <Link2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-navy-900 group-hover:text-coral-600 dark:text-cream-100 dark:group-hover:text-coral-300 truncate">
                      {item.label}
                    </p>
                    <p className="text-xs text-navy-600/75 dark:text-cream-300/60 truncate">
                      {item.url}
                    </p>
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 text-navy-400 group-hover:text-coral-500 shrink-0" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
