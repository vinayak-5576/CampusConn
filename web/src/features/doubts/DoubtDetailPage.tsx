import React, { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowBigUp,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  CornerDownRight,
  ExternalLink,
  FileUp,
  Flag,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useSession } from '../auth/AuthContext';
import { useSubjects } from '../library/api';
import { getSubjectBreadcrumb } from '../library/curriculum';
import {
  DOUBTS_KEYS,
  subscribeToDoubtAnswers,
  useAcceptAnswer,
  useCreateAnswer,
  useDoubtDetail,
  useReportDoubtContent,
  useSimilarDoubts,
  useSoftDeleteAnswer,
  useSoftDeleteDoubt,
  useToggleDoubtVote,
  useUpdateAnswer,
} from './api';
import { AskDoubtModal } from './components/AskDoubtModal';
import { AttachmentList } from './components/AttachmentList';
import { SafeMarkdown } from './components/SafeMarkdown';
import {
  answerFormSchema,
  DOUBT_CATEGORY_LABELS,
  getProblemPlatformInfo,
  MAX_DOUBT_ATTACHMENTS,
  reportContentSchema,
  validateDoubtAttachmentFile,
  type AnswerFormValues,
  type ReportContentValues,
  type ValidatedAttachmentFile,
} from './schemas';
import type { AnswerItem, DoubtAttachmentItem } from './types';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface AttachmentPickerInlineProps {
  files: ValidatedAttachmentFile[];
  setFiles: React.Dispatch<React.SetStateAction<ValidatedAttachmentFile[]>>;
  error: string | null;
  setError: (msg: string | null) => void;
}

const AttachmentPickerInline: React.FC<AttachmentPickerInlineProps> = ({
  files,
  setFiles,
  error,
  setError,
}) => {
  const handlePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (picked.length === 0) return;

    setError(null);
    if (files.length + picked.length > MAX_DOUBT_ATTACHMENTS) {
      setError(`Maximum ${MAX_DOUBT_ATTACHMENTS} attachments allowed.`);
      return;
    }

    const accepted: ValidatedAttachmentFile[] = [];
    for (const file of picked) {
      const result = await validateDoubtAttachmentFile(file);
      if ('error' in result) {
        setError(result.error);
        return;
      }
      accepted.push(result.valid);
    }

    setFiles((prev) => [...prev, ...accepted]);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100/70 px-3 py-1.5 text-xs font-semibold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200 transition">
          <FileUp className="h-3.5 w-3.5 text-coral-500" />
          <span>Attach PNG/JPEG/WebP/PDF (&le; 5 MB)</span>
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
            multiple
            onChange={handlePick}
            className="hidden"
          />
        </label>
        <span className="text-[11px] text-navy-500 dark:text-cream-400">
          {files.length}/{MAX_DOUBT_ATTACHMENTS} files
        </span>
      </div>

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((entry, idx) => (
            <span
              key={`${entry.file.name}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cream-300 bg-cream-100 px-2.5 py-1 text-xs font-medium text-navy-800 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
            >
              <Paperclip className="h-3 w-3 text-coral-500" />
              <span className="max-w-[160px] truncate">{entry.file.name}</span>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                className="text-navy-500 hover:text-red-600 dark:text-cream-400"
                aria-label={`Remove ${entry.file.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

interface AnswerCardProps {
  answer: AnswerItem;
  replies?: AnswerItem[];
  attachmentsByAnswerId: Map<string, DoubtAttachmentItem[]>;
  isDoubtAuthor: boolean;
  isDoubtDeleted: boolean;
  currentUserId: string;
  doubtId: string;
  onVote: (answerId: string, isOwn: boolean) => void;
  onAccept: (answerId: string | null) => void;
  onSoftDelete: (answerId: string) => void;
  onOpenReport: (targetType: 'doubt' | 'answer', targetId: string) => void;
  replyTargetId: string | null;
  setReplyTargetId: (id: string | null) => void;
  isChild?: boolean;
}

const AnswerCard: React.FC<AnswerCardProps> = ({
  answer,
  replies = [],
  attachmentsByAnswerId,
  isDoubtAuthor,
  isDoubtDeleted,
  currentUserId,
  doubtId,
  onVote,
  onAccept,
  onSoftDelete,
  onOpenReport,
  replyTargetId,
  setReplyTargetId,
  isChild = false,
}) => {
  const createAnswer = useCreateAnswer();
  const updateAnswer = useUpdateAnswer();

  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [replyFiles, setReplyFiles] = useState<ValidatedAttachmentFile[]>([]);
  const [replyFileError, setReplyFileError] = useState<string | null>(null);
  const [replySubmitError, setReplySubmitError] = useState<string | null>(null);

  const editForm = useForm<AnswerFormValues>({
    resolver: zodResolver(answerFormSchema),
    defaultValues: { body: answer.body },
  });

  const replyForm = useForm<AnswerFormValues>({
    resolver: zodResolver(answerFormSchema),
    defaultValues: { body: '' },
  });

  const isOwn = currentUserId === answer.author_id;
  const answerAttachments = attachmentsByAnswerId.get(answer.id) ?? [];
  const isReplyingHere = !isChild && replyTargetId === answer.id;

  const handleSaveEdit = async (values: AnswerFormValues) => {
    setEditError(null);
    try {
      await updateAnswer.mutateAsync({
        doubtId,
        answerId: answer.id,
        userId: currentUserId,
        body: values.body,
      });
      setIsEditing(false);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : 'Unable to update answer.');
    }
  };

  const handleSubmitReply = async (values: AnswerFormValues) => {
    setReplySubmitError(null);
    try {
      await createAnswer.mutateAsync({
        userId: currentUserId,
        doubtId,
        parentId: answer.id,
        body: values.body,
        files: replyFiles,
      });
      replyForm.reset({ body: '' });
      setReplyFiles([]);
      setReplyFileError(null);
      setReplyTargetId(null);
    } catch (err: unknown) {
      setReplySubmitError(err instanceof Error ? err.message : 'Failed to post reply.');
    }
  };

  return (
    <div
      id={`answer-${answer.id}`}
      className={`rounded-2xl border p-4 sm:p-5 transition ${
        answer.is_accepted && !answer.is_deleted
          ? 'border-emerald-400/80 bg-emerald-50/60 dark:border-emerald-500/40 dark:bg-emerald-500/10'
          : isChild
            ? 'border-cream-300/70 bg-cream-100/60 dark:border-navy-800 dark:bg-navy-850/50'
            : 'border-cream-300/80 bg-cream-50/90 dark:border-navy-800 dark:bg-navy-900/70'
      }`}
    >
      <div className="flex gap-3 sm:gap-4">
        {/* Upvote column */}
        {!answer.is_deleted && (
          <div className="shrink-0 pt-0.5">
            <button
              type="button"
              onClick={() => onVote(answer.id, isOwn)}
              title={
                isOwn
                  ? 'You cannot upvote your own answer'
                  : answer.my_vote
                    ? 'Remove upvote'
                    : 'Upvote answer'
              }
              className={`flex flex-col items-center rounded-xl border px-2 py-1.5 text-xs font-bold transition ${
                answer.my_vote
                  ? 'border-coral-500 bg-coral-500/15 text-coral-600 dark:text-coral-400'
                  : isOwn
                    ? 'border-cream-200 bg-cream-100/50 text-navy-400 cursor-not-allowed dark:border-navy-800 dark:bg-navy-850/40 dark:text-cream-400/40'
                    : 'border-cream-300 bg-cream-100/70 text-navy-700 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200'
              }`}
            >
              <ArrowBigUp className={`h-4 w-4 ${answer.my_vote ? 'fill-current' : ''}`} />
              <span>{answer.vote_count}</span>
            </button>
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-3">
          {/* Meta row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-navy-600/80 dark:text-cream-300/70">
              {answer.author_avatar_url ? (
                <img
                  src={answer.author_avatar_url}
                  alt={answer.author_name ?? 'Student'}
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-navy-900/10 dark:bg-cream-100/10">
                  <UserIcon className="h-3 w-3" />
                </span>
              )}
              <span className="font-bold text-navy-900 dark:text-cream-100">
                {answer.is_deleted ? '[deleted]' : answer.author_name || 'RVCE Student'}
              </span>
              {!answer.is_deleted && (answer.author_department || answer.author_year) && (
                <span>
                  {[answer.author_department, answer.author_year ? `Year ${answer.author_year}` : null]
                    .filter(Boolean)
                    .join(' ')}
                </span>
              )}
              <span>&middot; {formatDateTime(answer.created_at)}</span>
            </div>

            {answer.is_accepted && !answer.is_deleted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <CheckCircle2 className="h-3 w-3" />
                Accepted Answer
              </span>
            )}
          </div>

          {/* Body or inline Edit form */}
          {isEditing ? (
            <form onSubmit={editForm.handleSubmit(handleSaveEdit)} className="space-y-2">
              <textarea
                rows={4}
                {...editForm.register('body')}
                className="w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              {editForm.formState.errors.body && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {editForm.formState.errors.body.message}
                </p>
              )}
              {editError && (
                <p className="text-xs text-red-600 dark:text-red-400">{editError}</p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    editForm.reset({ body: answer.body });
                  }}
                  className="rounded-lg border border-cream-300 px-3 py-1.5 text-xs font-semibold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editForm.formState.isSubmitting}
                  className="inline-flex items-center gap-1 rounded-lg bg-coral-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-coral-600"
                >
                  {editForm.formState.isSubmitting && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  Save
                </button>
              </div>
            </form>
          ) : answer.is_deleted ? (
            <p className="text-sm italic leading-relaxed text-navy-500 dark:text-cream-400/60">
              {answer.body}
            </p>
          ) : (
            <SafeMarkdown
              content={answer.body}
              className="text-navy-800 dark:text-cream-100/90"
            />
          )}

          {!answer.is_deleted && <AttachmentList attachments={answerAttachments} />}

          {/* Action bar */}
          {!answer.is_deleted && !isEditing && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              {isDoubtAuthor && !isDoubtDeleted && (
                <button
                  type="button"
                  onClick={() => onAccept(answer.is_accepted ? null : answer.id)}
                  className={`inline-flex items-center gap-1 font-bold transition ${
                    answer.is_accepted
                      ? 'text-emerald-700 hover:underline dark:text-emerald-400'
                      : 'text-navy-700 hover:text-emerald-600 dark:text-cream-300 dark:hover:text-emerald-400'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  {answer.is_accepted ? 'Unaccept' : 'Accept Answer'}
                </button>
              )}

              {!isChild && !isDoubtDeleted && (
                <button
                  type="button"
                  onClick={() =>
                    setReplyTargetId(isReplyingHere ? null : answer.id)
                  }
                  className="inline-flex items-center gap-1 font-semibold text-navy-700 hover:text-coral-600 dark:text-cream-300 dark:hover:text-coral-400"
                >
                  <CornerDownRight className="h-3.5 w-3.5" />
                  Reply
                </button>
              )}

              {isOwn && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      editForm.reset({ body: answer.body });
                      setIsEditing(true);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-navy-700 hover:text-coral-600 dark:text-cream-300 dark:hover:text-coral-400"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  {confirmDelete ? (
                    <span className="inline-flex items-center gap-2 text-red-600 dark:text-red-400">
                      <button
                        type="button"
                        onClick={() => {
                          onSoftDelete(answer.id);
                          setConfirmDelete(false);
                        }}
                        className="font-bold underline"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="text-navy-600 dark:text-cream-400"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={() => onOpenReport('answer', answer.id)}
                className="inline-flex items-center gap-1 font-semibold text-navy-500 hover:text-coral-600 dark:text-cream-400 dark:hover:text-coral-400 ml-auto"
              >
                <Flag className="h-3.5 w-3.5" />
                Report
              </button>
            </div>
          )}

          {/* Inline Reply Form (Level 2) */}
          {isReplyingHere && (
            <form
              onSubmit={replyForm.handleSubmit(handleSubmitReply)}
              className="mt-3 space-y-3 rounded-xl border border-cream-300 bg-cream-100/70 p-3 dark:border-navy-700 dark:bg-navy-850"
            >
              <textarea
                rows={3}
                placeholder="Write a reply..."
                {...replyForm.register('body')}
                className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
              />
              {replyForm.formState.errors.body && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {replyForm.formState.errors.body.message}
                </p>
              )}
              <AttachmentPickerInline
                files={replyFiles}
                setFiles={setReplyFiles}
                error={replyFileError}
                setError={setReplyFileError}
              />
              {replySubmitError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {replySubmitError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplyTargetId(null)}
                  className="rounded-lg border border-cream-300 px-3 py-1.5 text-xs font-semibold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={replyForm.formState.isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-coral-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-coral-600"
                >
                  {replyForm.formState.isSubmitting && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  Post Reply
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Nested Replies (Depth 2) */}
      {replies.length > 0 && (
        <div className="mt-4 ml-4 sm:ml-10 space-y-3 border-l-2 border-cream-300 pl-3 sm:pl-4 dark:border-navy-700">
          {replies.map((reply) => (
            <AnswerCard
              key={reply.id}
              answer={reply}
              attachmentsByAnswerId={attachmentsByAnswerId}
              isDoubtAuthor={isDoubtAuthor}
              isDoubtDeleted={isDoubtDeleted}
              currentUserId={currentUserId}
              doubtId={doubtId}
              onVote={onVote}
              onAccept={onAccept}
              onSoftDelete={onSoftDelete}
              onOpenReport={onOpenReport}
              replyTargetId={replyTargetId}
              setReplyTargetId={setReplyTargetId}
              isChild
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const DoubtDetailPage: React.FC = () => {
  const { doubtId } = useParams<{ doubtId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, profile } = useSession();

  const subjectsQuery = useSubjects();
  const detailQuery = useDoubtDetail(doubtId);
  const createAnswer = useCreateAnswer();
  const softDeleteDoubt = useSoftDeleteDoubt();
  const softDeleteAnswer = useSoftDeleteAnswer();
  const toggleVote = useToggleDoubtVote();
  const acceptAnswer = useAcceptAnswer();
  const reportContent = useReportDoubtContent();

  const [isEditDoubtOpen, setIsEditDoubtOpen] = useState(false);
  const [confirmDeleteDoubt, setConfirmDeleteDoubt] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [answerFiles, setAnswerFiles] = useState<ValidatedAttachmentFile[]>([]);
  const [answerFileError, setAnswerFileError] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<{
    targetType: 'doubt' | 'answer';
    targetId: string;
  } | null>(null);

  const answerForm = useForm<AnswerFormValues>({
    resolver: zodResolver(answerFormSchema),
    defaultValues: { body: '' },
  });

  const reportForm = useForm<ReportContentValues>({
    resolver: zodResolver(reportContentSchema),
    defaultValues: { reason: '' },
  });

  // Realtime subscription scoped strictly to this doubt's answers, cleaned up on unmount
  useEffect(() => {
    if (!doubtId) return;
    return subscribeToDoubtAnswers(doubtId, () => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.detail(doubtId) });
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.all });
    });
  }, [doubtId, queryClient]);

  const data = detailQuery.data;
  const doubt = data?.doubt;
  const answers = data?.answers ?? [];
  const attachments = data?.attachments ?? [];
  const allSubjects = subjectsQuery.data ?? [];

  const similarDoubtsQuery = useSimilarDoubts({
    title: doubt?.title ?? '',
    category: doubt?.category ?? null,
    tags: doubt?.tags ?? [],
    excludeId: doubt?.id ?? null,
    limit: 3,
    enabled: Boolean(doubt && !doubt.is_deleted && doubt.title.trim().length >= 8),
  });
  const similarDoubts = similarDoubtsQuery.data ?? [];

  const { subject, parent } = useMemo(
    () =>
      doubt?.subject_id
        ? getSubjectBreadcrumb(allSubjects, doubt.subject_id)
        : { subject: null, parent: null },
    [allSubjects, doubt?.subject_id]
  );

  const doubtAttachments = useMemo(
    () => attachments.filter((a) => a.doubt_id === doubt?.id),
    [attachments, doubt?.id]
  );

  const attachmentsByAnswerId = useMemo(() => {
    const map = new Map<string, DoubtAttachmentItem[]>();
    for (const att of attachments) {
      if (!att.answer_id) continue;
      const list = map.get(att.answer_id) ?? [];
      list.push(att);
      map.set(att.answer_id, list);
    }
    return map;
  }, [attachments]);

  const { topLevelAnswers, repliesByParent, acceptedAnswer } = useMemo(() => {
    const top: AnswerItem[] = [];
    const replies = new Map<string, AnswerItem[]>();
    let accepted: AnswerItem | null = null;

    for (const a of answers) {
      if (a.is_accepted && !a.is_deleted) {
        accepted = a;
      }
      if (!a.parent_id) {
        top.push(a);
      } else {
        const list = replies.get(a.parent_id) ?? [];
        list.push(a);
        replies.set(a.parent_id, list);
      }
    }

    return { topLevelAnswers: top, repliesByParent: replies, acceptedAnswer: accepted };
  }, [answers]);

  const handleToggleVote = async (
    targetType: 'doubt' | 'answer',
    targetId: string,
    isOwn: boolean
  ) => {
    if (!doubtId) return;
    setActionBanner(null);
    if (isOwn) {
      setActionBanner({
        type: 'error',
        text: `You cannot upvote your own ${targetType}.`,
      });
      return;
    }
    try {
      await toggleVote.mutateAsync({ targetType, targetId, doubtId });
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update vote.',
      });
    }
  };

  const handleAccept = async (answerId: string | null) => {
    if (!doubtId) return;
    setActionBanner(null);
    try {
      await acceptAnswer.mutateAsync({ doubtId, answerId });
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update accepted answer.',
      });
    }
  };

  const handleDeleteDoubt = async () => {
    if (!doubtId) return;
    setActionBanner(null);
    try {
      await softDeleteDoubt.mutateAsync({ doubtId });
      navigate('/doubts');
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete doubt.',
      });
    }
  };

  const handleDeleteAnswer = async (answerId: string) => {
    if (!doubtId) return;
    setActionBanner(null);
    try {
      await softDeleteAnswer.mutateAsync({ doubtId, answerId });
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete answer.',
      });
    }
  };

  const handleSubmitMainAnswer = async (values: AnswerFormValues) => {
    if (!user || !doubtId) return;
    setActionBanner(null);
    try {
      await createAnswer.mutateAsync({
        userId: user.id,
        doubtId,
        parentId: null,
        body: values.body,
        files: answerFiles,
      });
      answerForm.reset({ body: '' });
      setAnswerFiles([]);
      setAnswerFileError(null);
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to post answer.',
      });
    }
  };

  const handleSubmitReport = async (values: ReportContentValues) => {
    if (!reportTarget) return;
    setActionBanner(null);
    try {
      await reportContent.mutateAsync({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        reason: values.reason,
      });
      setReportTarget(null);
      reportForm.reset({ reason: '' });
      setActionBanner({
        type: 'success',
        text: 'Report submitted for moderation review.',
      });
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit report.',
      });
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="h-8 w-36 animate-pulse rounded-xl bg-cream-200 dark:bg-navy-800" />
        <div className="h-56 animate-pulse rounded-3xl bg-cream-100 dark:bg-navy-900/70" />
        <div className="h-40 animate-pulse rounded-2xl bg-cream-100 dark:bg-navy-900/70" />
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <div className="mx-auto max-w-4xl rounded-3xl border border-red-300 bg-red-50 p-8 text-center dark:border-red-500/40 dark:bg-red-500/10">
        <AlertTriangle className="mx-auto h-9 w-9 text-red-500" />
        <h2 className="mt-3 font-serif text-xl font-bold text-red-900 dark:text-red-200">
          Failed to load doubt
        </h2>
        <p className="mt-1 text-xs text-red-700 dark:text-red-300">
          {detailQuery.error.message}
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <Link
            to="/doubts"
            className="rounded-xl border border-red-300 px-4 py-2 text-xs font-bold text-red-800 dark:border-red-500/40 dark:text-red-200"
          >
            Back to Doubts
          </Link>
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!doubt || !user) {
    return (
      <div className="mx-auto max-w-4xl rounded-3xl border border-cream-300 bg-cream-50 p-8 text-center dark:border-navy-800 dark:bg-navy-900/70">
        <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
          Doubt not found
        </h2>
        <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/65">
          This doubt may have been removed or the link is invalid.
        </p>
        <Link
          to="/doubts"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Doubts
        </Link>
      </div>
    );
  }

  const isDoubtAuthor = user.id === doubt.author_id;
  const nonDeletedCount = answers.filter((a) => !a.is_deleted).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Top nav + manual refresh fallback */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/doubts"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-700 hover:text-coral-600 dark:text-cream-300 dark:hover:text-coral-400"
        >
          <ChevronLeft className="h-4 w-4" />
          All Doubts
        </Link>

        <button
          type="button"
          onClick={() => void detailQuery.refetch()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 px-3 py-1.5 text-xs font-semibold text-navy-700 hover:bg-cream-200 dark:border-navy-700 dark:text-cream-300 dark:hover:bg-navy-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${detailQuery.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {actionBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            actionBanner.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300'
              : 'border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300'
          }`}
        >
          <span>{actionBanner.text}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Question Card */}
      <section className="rounded-3xl border border-cream-300/80 bg-cream-50/95 p-5 sm:p-7 dark:border-navy-800 dark:bg-navy-900/75">
        <div className="flex gap-4">
          {!doubt.is_deleted && (
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => void handleToggleVote('doubt', doubt.id, isDoubtAuthor)}
                title={
                  isDoubtAuthor
                    ? 'You cannot upvote your own doubt'
                    : doubt.my_vote
                      ? 'Remove upvote'
                      : 'Upvote doubt'
                }
                className={`flex flex-col items-center rounded-2xl border px-3 py-2.5 text-xs font-bold transition ${
                  doubt.my_vote
                    ? 'border-coral-500 bg-coral-500/15 text-coral-600 dark:text-coral-400'
                    : isDoubtAuthor
                      ? 'border-cream-200 bg-cream-100/50 text-navy-400 cursor-not-allowed dark:border-navy-800 dark:bg-navy-850/40 dark:text-cream-400/40'
                      : 'border-cream-300 bg-cream-100/70 text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100'
                }`}
              >
                <ArrowBigUp className={`h-5 w-5 ${doubt.my_vote ? 'fill-current' : ''}`} />
                <span className="mt-0.5 text-sm">{doubt.vote_count}</span>
              </button>
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-navy-900/10 px-2.5 py-0.5 text-xs font-bold text-navy-800 dark:bg-cream-100/10 dark:text-cream-200">
                {DOUBT_CATEGORY_LABELS[doubt.category]}
              </span>
              {subject && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                  {parent ? `${parent.name} / ${subject.name}` : subject.name}
                </span>
              )}
              {doubt.has_accepted && !doubt.is_deleted && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Accepted Solution
                </span>
              )}
            </div>

            <h1
              className={`font-serif text-xl sm:text-2xl font-bold ${
                doubt.is_deleted
                  ? 'italic text-navy-500 dark:text-cream-400/60'
                  : 'text-navy-900 dark:text-cream-100'
              }`}
            >
              {doubt.title}
            </h1>

            {!doubt.is_deleted && doubt.problem_url && (() => {
              const info = getProblemPlatformInfo(doubt.problem_url);
              if (!info) return null;
              return (
                <div>
                  <a
                    href={doubt.problem_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300/70 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                  >
                    <span>{info.label}</span>
                    <span className="font-normal opacity-75">({info.host})</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              );
            })()}

            {doubt.is_deleted ? (
              <p className="text-sm sm:text-base italic leading-relaxed text-navy-500 dark:text-cream-400/60">
                {doubt.body}
              </p>
            ) : (
              <SafeMarkdown
                content={doubt.body}
                className="text-navy-800 dark:text-cream-200/90"
              />
            )}

            {!doubt.is_deleted && doubt.my_approach && (
              <div className="rounded-2xl border border-cream-300/80 bg-cream-100/70 p-4 dark:border-navy-700 dark:bg-navy-850/70">
                <p className="text-[11px] font-bold uppercase tracking-wider text-navy-600 dark:text-cream-300/75 mb-1.5">
                  Author&apos;s Approach / What They Tried
                </p>
                <SafeMarkdown
                  content={doubt.my_approach}
                  className="text-navy-800 dark:text-cream-200/90"
                />
              </div>
            )}

            {!doubt.is_deleted && <AttachmentList attachments={doubtAttachments} />}

            {!doubt.is_deleted && doubt.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {doubt.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg bg-cream-200/80 px-2.5 py-1 text-xs font-semibold text-navy-700 dark:bg-navy-800 dark:text-cream-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cream-200 pt-3 text-xs text-navy-600/80 dark:border-navy-800 dark:text-cream-300/70">
              <div className="flex items-center gap-2">
                {doubt.author_avatar_url ? (
                  <img
                    src={doubt.author_avatar_url}
                    alt={doubt.author_name ?? 'Student'}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-900/10 dark:bg-cream-100/10">
                    <UserIcon className="h-3.5 w-3.5" />
                  </span>
                )}
                <span className="font-bold text-navy-900 dark:text-cream-100">
                  {doubt.is_deleted ? '[deleted]' : doubt.author_name || 'RVCE Student'}
                </span>
                {!doubt.is_deleted && (doubt.author_department || doubt.author_year) && (
                  <span>
                    &middot;{' '}
                    {[doubt.author_department, doubt.author_year ? `Year ${doubt.author_year}` : null]
                      .filter(Boolean)
                      .join(' ')}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  &middot; <Clock className="h-3 w-3" /> {formatDateTime(doubt.created_at)}
                </span>
              </div>

              {!doubt.is_deleted && (
                <div className="flex flex-wrap items-center gap-3">
                  {isDoubtAuthor && (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsEditDoubtOpen(true)}
                        className="inline-flex items-center gap-1 font-semibold text-navy-700 hover:text-coral-600 dark:text-cream-300 dark:hover:text-coral-400"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      {confirmDeleteDoubt ? (
                        <span className="inline-flex items-center gap-2 text-red-600 dark:text-red-400">
                          <button
                            type="button"
                            onClick={() => void handleDeleteDoubt()}
                            className="font-bold underline"
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDoubt(false)}
                            className="text-navy-600 dark:text-cream-400"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDoubt(true)}
                          className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setReportTarget({ targetType: 'doubt', targetId: doubt.id })
                    }
                    className="inline-flex items-center gap-1 font-semibold text-navy-500 hover:text-coral-600 dark:text-cream-400 dark:hover:text-coral-400"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Pinned Accepted Answer */}
      {acceptedAnswer && (
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Pinned Accepted Answer
          </div>
          <AnswerCard
            answer={acceptedAnswer}
            replies={repliesByParent.get(acceptedAnswer.id) ?? []}
            attachmentsByAnswerId={attachmentsByAnswerId}
            isDoubtAuthor={isDoubtAuthor}
            isDoubtDeleted={doubt.is_deleted}
            currentUserId={user.id}
            doubtId={doubt.id}
            onVote={(ansId, own) => void handleToggleVote('answer', ansId, own)}
            onAccept={(ansId) => void handleAccept(ansId)}
            onSoftDelete={(ansId) => void handleDeleteAnswer(ansId)}
            onOpenReport={(type, id) => setReportTarget({ targetType: type, targetId: id })}
            replyTargetId={replyTargetId}
            setReplyTargetId={setReplyTargetId}
          />
        </section>
      )}

      {/* Full Answers Thread */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-coral-500" />
          <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            {nonDeletedCount} {nonDeletedCount === 1 ? 'Answer' : 'Answers'}
          </h2>
        </div>

        {topLevelAnswers.length === 0 ? (
          <div className="rounded-2xl border border-cream-300/80 bg-cream-50/70 p-6 text-center text-xs text-navy-600/80 dark:border-navy-800 dark:bg-navy-900/50 dark:text-cream-300/65">
            No answers yet. Help out below if you know the solution!
          </div>
        ) : (
          <div className="space-y-3">
            {topLevelAnswers
              .filter((a) => a.id !== acceptedAnswer?.id)
              .map((answer) => (
                <AnswerCard
                  key={answer.id}
                  answer={answer}
                  replies={repliesByParent.get(answer.id) ?? []}
                  attachmentsByAnswerId={attachmentsByAnswerId}
                  isDoubtAuthor={isDoubtAuthor}
                  isDoubtDeleted={doubt.is_deleted}
                  currentUserId={user.id}
                  doubtId={doubt.id}
                  onVote={(ansId, own) => void handleToggleVote('answer', ansId, own)}
                  onAccept={(ansId) => void handleAccept(ansId)}
                  onSoftDelete={(ansId) => void handleDeleteAnswer(ansId)}
                  onOpenReport={(type, id) =>
                    setReportTarget({ targetType: type, targetId: id })
                  }
                  replyTargetId={replyTargetId}
                  setReplyTargetId={setReplyTargetId}
                />
              ))}
          </div>
        )}
      </section>

      {/* Main Answer Composer */}
      {!doubt.is_deleted && (
        <section className="rounded-3xl border border-cream-300/80 bg-cream-50/95 p-5 sm:p-6 dark:border-navy-800 dark:bg-navy-900/75">
          <h3 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            Your Answer
          </h3>
          <p className="mt-0.5 text-xs text-navy-600/80 dark:text-cream-300/65">
            Share clear steps, code snippets, or diagrams (max 40 answers/day).
          </p>

          <form
            onSubmit={answerForm.handleSubmit(handleSubmitMainAnswer)}
            className="mt-4 space-y-4"
          >
            <div>
              <textarea
                rows={4}
                placeholder="Write a helpful answer..."
                {...answerForm.register('body')}
                className="w-full rounded-2xl border border-cream-300 bg-cream-100/60 px-4 py-3 text-sm text-navy-900 placeholder:text-navy-500/60 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              {answerForm.formState.errors.body && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {answerForm.formState.errors.body.message}
                </p>
              )}
            </div>

            <AttachmentPickerInline
              files={answerFiles}
              setFiles={setAnswerFiles}
              error={answerFileError}
              setError={setAnswerFileError}
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={answerForm.formState.isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-coral-600 disabled:opacity-60 transition"
              >
                {answerForm.formState.isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Post Answer
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Top-3 Similar Doubts */}
      {!doubt.is_deleted && similarDoubts.length > 0 && (
        <section className="rounded-3xl border border-cream-300/80 bg-cream-50/80 p-5 dark:border-navy-800 dark:bg-navy-900/60">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
            <Sparkles className="h-4 w-4 text-coral-500" />
            <span>Similar Doubts</span>
          </div>
          <div className="mt-3 space-y-2">
            {similarDoubts.map((sim) => (
              <Link
                key={sim.id}
                to={`/doubts/${sim.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-cream-300/70 bg-cream-100/60 px-4 py-2.5 text-xs font-semibold text-navy-900 hover:border-coral-400 hover:text-coral-600 dark:border-navy-800 dark:bg-navy-850/60 dark:text-cream-100 dark:hover:text-coral-400 transition"
              >
                <span className="truncate">{sim.title}</span>
                <span className="inline-flex items-center gap-2 shrink-0 text-[11px] text-navy-600/80 dark:text-cream-300/70">
                  {sim.has_accepted && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  )}
                  <span>{sim.answer_count} answers</span>
                  <span>{sim.vote_count} votes</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setReportTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900">
            <div className="flex items-center justify-between pb-3 border-b border-cream-200 dark:border-navy-800">
              <h3 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                Report {reportTarget.targetType === 'doubt' ? 'Doubt' : 'Answer'}
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-xl p-1 text-navy-500 hover:bg-cream-200 dark:text-cream-400 dark:hover:bg-navy-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={reportForm.handleSubmit(handleSubmitReport)}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                  Reason
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe why this content violates guidelines..."
                  {...reportForm.register('reason')}
                  className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
                {reportForm.formState.errors.reason && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {reportForm.formState.errors.reason.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportForm.formState.isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  {reportForm.formState.isSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Doubt Modal */}
      {isDoubtAuthor && !doubt.is_deleted && (
        <AskDoubtModal
          isOpen={isEditDoubtOpen}
          onClose={() => setIsEditDoubtOpen(false)}
          userId={user.id}
          subjects={allSubjects}
          defaultYear={profile?.year}
          defaultDepartment={profile?.department}
          editingDoubt={doubt}
        />
      )}
    </div>
  );
};
