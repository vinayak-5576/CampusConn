import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  FileUp,
  FlaskConical,
  FolderGit2,
  Loader2,
  Paperclip,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SubjectTreePicker } from '../../library/components/SubjectTreePicker';
import type { SubjectRow } from '../../library/types';
import { useCreateDoubt, useSimilarDoubts, useUpdateDoubt } from '../api';
import {
  DOUBT_CATEGORIES,
  DOUBT_CATEGORY_LABELS,
  doubtFormSchema,
  MAX_DOUBT_ATTACHMENTS,
  validateDoubtAttachmentFile,
  type DoubtCategory,
  type DoubtFormValues,
  type ValidatedAttachmentFile,
} from '../schemas';
import type { DoubtFeedItem } from '../types';

export interface AskDoubtPrefill {
  category?: DoubtCategory;
  title?: string;
  problem_url?: string;
}

interface AskDoubtModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  subjects: SubjectRow[];
  defaultYear?: number | null;
  defaultDepartment?: string | null;
  editingDoubt?: DoubtFeedItem | null;
  initialPrefill?: AskDoubtPrefill | null;
  onCreated?: (doubtId: string) => void;
}

const CATEGORY_ICONS: Record<DoubtCategory, React.ElementType> = {
  academic: BookOpen,
  research: FlaskConical,
  project: FolderGit2,
  placement: Briefcase,
};

export const AskDoubtModal: React.FC<AskDoubtModalProps> = ({
  isOpen,
  onClose,
  userId,
  subjects,
  defaultYear,
  defaultDepartment,
  editingDoubt,
  initialPrefill,
  onCreated,
}) => {
  const isEditing = Boolean(editingDoubt);
  const createDoubt = useCreateDoubt();
  const updateDoubt = useUpdateDoubt();

  const [tagInput, setTagInput] = useState('');
  const [files, setFiles] = useState<ValidatedAttachmentFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [debouncedTitle, setDebouncedTitle] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DoubtFormValues>({
    resolver: zodResolver(doubtFormSchema),
    defaultValues: {
      title: editingDoubt?.title ?? initialPrefill?.title ?? '',
      body: editingDoubt?.body ?? '',
      category: editingDoubt?.category ?? initialPrefill?.category ?? 'academic',
      subject_id: editingDoubt?.subject_id ?? '',
      problem_url: editingDoubt?.problem_url ?? initialPrefill?.problem_url ?? '',
      my_approach: editingDoubt?.my_approach ?? '',
      tags: editingDoubt?.tags ?? [],
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    const nextTitle = editingDoubt?.title ?? initialPrefill?.title ?? '';
    reset({
      title: nextTitle,
      body: editingDoubt?.body ?? '',
      category: editingDoubt?.category ?? initialPrefill?.category ?? 'academic',
      subject_id: editingDoubt?.subject_id ?? '',
      problem_url: editingDoubt?.problem_url ?? initialPrefill?.problem_url ?? '',
      my_approach: editingDoubt?.my_approach ?? '',
      tags: editingDoubt?.tags ?? [],
    });
    setDebouncedTitle(nextTitle.trim());
    setTagInput('');
    setFiles([]);
    setFileError(null);
    setSubmitError(null);
  }, [isOpen, editingDoubt, initialPrefill, reset]);

  const watchedTitle = watch('title');
  const selectedCategory = watch('category');
  const selectedSubjectId = watch('subject_id');
  const tags = watch('tags');

  useEffect(() => {
    if (!isOpen || isEditing) return;
    const timer = window.setTimeout(() => {
      setDebouncedTitle((watchedTitle ?? '').trim());
    }, 500);
    return () => window.clearTimeout(timer);
  }, [watchedTitle, isOpen, isEditing]);

  const similarQuery = useSimilarDoubts({
    title: debouncedTitle,
    category: selectedCategory,
    tags,
    limit: 5,
    enabled: isOpen && !isEditing && debouncedTitle.length >= 8,
  });

  if (!isOpen) return null;

  const similarItems = similarQuery.data ?? [];

  const handleAddTag = () => {
    const cleaned = tagInput.trim().toLowerCase();
    if (!cleaned) return;
    if (cleaned.length > 30) {
      setSubmitError('Each tag must be 30 characters or fewer.');
      return;
    }
    if (tags.includes(cleaned)) {
      setTagInput('');
      return;
    }
    if (tags.length >= 5) {
      setSubmitError('Maximum 5 tags allowed.');
      return;
    }
    setSubmitError(null);
    setValue('tags', [...tags, cleaned], { shouldValidate: true });
    setTagInput('');
  };

  const handleRemoveTag = (target: string) => {
    setValue(
      'tags',
      tags.filter((t) => t !== target),
      { shouldValidate: true }
    );
  };

  const handleFilePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (picked.length === 0) return;

    setFileError(null);
    if (files.length + picked.length > MAX_DOUBT_ATTACHMENTS) {
      setFileError(`You can attach up to ${MAX_DOUBT_ATTACHMENTS} files per doubt.`);
      return;
    }

    const accepted: ValidatedAttachmentFile[] = [];
    for (const file of picked) {
      const check = await validateDoubtAttachmentFile(file);
      if ('error' in check) {
        setFileError(check.error);
        return;
      }
      accepted.push(check.valid);
    }

    setFiles((prev) => [...prev, ...accepted]);
  };

  const onSubmit = async (values: DoubtFormValues) => {
    setSubmitError(null);
    try {
      if (editingDoubt) {
        await updateDoubt.mutateAsync({
          doubtId: editingDoubt.id,
          userId,
          title: values.title,
          body: values.body,
          category: values.category,
          subject_id: values.subject_id,
          problem_url: values.problem_url,
          my_approach: values.my_approach,
          tags: values.tags,
        });
        onClose();
      } else {
        const newId = await createDoubt.mutateAsync({
          userId,
          title: values.title,
          body: values.body,
          category: values.category,
          subject_id: values.subject_id,
          problem_url: values.problem_url,
          my_approach: values.my_approach,
          tags: values.tags,
          files,
        });
        onClose();
        onCreated?.(newId);
      }
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save doubt right now.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900">
        <div className="flex items-start justify-between gap-4 border-b border-cream-200 pb-4 dark:border-navy-800">
          <div>
            <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
              {isEditing ? 'Edit Doubt' : 'Ask a Doubt'}
            </h2>
            <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/65">
              {isEditing
                ? 'Update your question details, category, links, or tags.'
                : 'Get help from RVCE peers on coursework, research, projects, or placement coding (max 10/day).'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-navy-500 hover:bg-cream-200 dark:text-cream-400 dark:hover:bg-navy-800"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-5">
          {submitError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Category */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Category
            </label>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DOUBT_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat];
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setValue('category', cat, { shouldValidate: true });
                      if (cat !== 'academic') {
                        setValue('subject_id', '', { shouldValidate: true });
                      }
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      active
                        ? 'border-coral-500 bg-coral-500 text-white'
                        : 'border-cream-300 bg-cream-100/70 text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {DOUBT_CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>
            {errors.category && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.category.message}
              </p>
            )}
          </div>

          {/* Optional Subject Tree Picker for Academic doubts */}
          {selectedCategory === 'academic' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                  Curriculum Subject (Optional)
                </label>
                {selectedSubjectId && (
                  <button
                    type="button"
                    onClick={() => setValue('subject_id', '', { shouldValidate: true })}
                    className="text-xs font-semibold text-coral-600 hover:underline dark:text-coral-400"
                  >
                    Clear Subject
                  </button>
                )}
              </div>
              <SubjectTreePicker
                subjects={subjects}
                selectedSubjectId={selectedSubjectId}
                onSelectSubjectId={(id) =>
                  setValue('subject_id', id, { shouldValidate: true })
                }
                defaultYear={defaultYear}
                defaultDepartment={defaultDepartment}
                error={errors.subject_id?.message}
              />
            </div>
          )}

          {/* Placement-specific fields */}
          {selectedCategory === 'placement' && (
            <div className="space-y-4 rounded-2xl border border-cream-300/80 bg-cream-100/60 p-4 dark:border-navy-700 dark:bg-navy-850/60">
              <div>
                <label
                  htmlFor="doubt-problem-url"
                  className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300"
                >
                  Problem Link <span className="text-coral-500">*</span>
                </label>
                <input
                  id="doubt-problem-url"
                  type="url"
                  placeholder="https://leetcode.com/problems/two-sum/"
                  {...register('problem_url')}
                  className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-500/60 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
                />
                {errors.problem_url && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.problem_url.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="doubt-my-approach"
                  className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300"
                >
                  My Approach (Optional, Markdown supported)
                </label>
                <textarea
                  id="doubt-my-approach"
                  rows={3}
                  placeholder="Share your thought process, time/space complexity, or where your solution fails..."
                  {...register('my_approach')}
                  className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-500/60 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
                />
                {errors.my_approach && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.my_approach.message}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Title + "Already asked?" Similar Doubts */}
          <div>
            <label
              htmlFor="doubt-title"
              className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300"
            >
              Title
            </label>
            <input
              id="doubt-title"
              type="text"
              placeholder="e.g., How does Banker's algorithm handle multiple resource requests?"
              {...register('title')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-500/60 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100 dark:placeholder:text-cream-400/50"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.title.message}
              </p>
            )}

            {!isEditing && debouncedTitle.length >= 8 && (similarQuery.isFetching || similarItems.length > 0) && (
              <div className="mt-2.5 rounded-2xl border border-amber-300/70 bg-amber-50/80 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Already asked?
                  </span>
                  {similarQuery.isFetching && <Loader2 className="h-3 w-3 animate-spin" />}
                </div>
                {similarItems.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {similarItems.map((item) => (
                      <li key={item.id}>
                        <Link
                          to={`/doubts/${item.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 rounded-xl bg-cream-50/90 px-3 py-1.5 text-xs font-semibold text-navy-900 hover:text-coral-600 dark:bg-navy-900/80 dark:text-cream-100 dark:hover:text-coral-400 transition"
                        >
                          <span className="truncate">{item.title}</span>
                          <span className="inline-flex items-center gap-1.5 shrink-0 text-[11px] text-navy-600/80 dark:text-cream-300/70">
                            {item.has_accepted && (
                              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                            )}
                            <span>{item.answer_count} ans</span>
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Body */}
          <div>
            <label
              htmlFor="doubt-body"
              className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300"
            >
              Details (Markdown &amp; fenced code blocks supported)
            </label>
            <textarea
              id="doubt-body"
              rows={5}
              placeholder="Explain what you've already tried, paste fenced ```cpp or ```ts code blocks, or describe the error..."
              {...register('body')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-500/60 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100 dark:placeholder:text-cream-400/50"
            />
            {errors.body && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.body.message}
              </p>
            )}
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Tags (up to 5)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="e.g., react, dp, deadlock"
                className="flex-1 rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2 text-sm text-navy-900 placeholder:text-navy-500/60 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-navy-900/10 px-2.5 py-1 text-xs font-semibold text-navy-800 dark:bg-cream-100/10 dark:text-cream-200"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="text-navy-500 hover:text-coral-600 dark:text-cream-400"
                      aria-label={`Remove tag ${tag}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Attachments (Creation only) */}
          {!isEditing && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                  Attachments (Optional, max 3 &middot; PNG/JPEG/WebP/PDF &le; 5 MB)
                </label>
                <span className="text-[11px] font-medium text-navy-500 dark:text-cream-400">
                  {files.length}/{MAX_DOUBT_ATTACHMENTS}
                </span>
              </div>

              <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-cream-400 bg-cream-100/50 px-4 py-4 text-xs font-semibold text-navy-700 hover:border-coral-500 dark:border-navy-700 dark:bg-navy-850/60 dark:text-cream-300 transition">
                <FileUp className="h-4 w-4 text-coral-500" />
                <span>Choose PNG, JPEG, WebP, or PDF files</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
                  multiple
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>

              {fileError && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{fileError}</p>
              )}

              {files.length > 0 && (
                <ul className="mt-2.5 space-y-1.5">
                  {files.map((entry, idx) => (
                    <li
                      key={`${entry.file.name}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-cream-300 bg-cream-100/70 px-3 py-2 text-xs dark:border-navy-700 dark:bg-navy-850"
                    >
                      <span className="inline-flex items-center gap-2 truncate font-medium text-navy-800 dark:text-cream-200">
                        <Paperclip className="h-3.5 w-3.5 text-coral-500 shrink-0" />
                        <span className="truncate">{entry.file.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="ml-2 text-navy-500 hover:text-red-600 dark:text-cream-400"
                        aria-label={`Remove ${entry.file.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-cream-200 pt-4 dark:border-navy-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-700 hover:bg-cream-200 dark:border-navy-700 dark:text-cream-300 dark:hover:bg-navy-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-coral-600 disabled:opacity-60 transition"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEditing ? 'Save Changes' : 'Post Doubt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
