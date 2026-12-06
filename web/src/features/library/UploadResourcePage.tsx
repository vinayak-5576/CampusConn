import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  FileText,
  Link2,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useSession } from '../auth/AuthContext';
import {
  useCreateResource,
  useResourceDetail,
  useSubjects,
  useUpdateResource,
  type ExistingFileItem,
  type PendingPdfUpload,
} from './api';
import { SubjectTreePicker } from './components/SubjectTreePicker';
import {
  MAX_PDF_SIZE_BYTES,
  RESOURCE_TYPES,
  RESOURCE_TYPE_LABELS,
  resourceFormSchema,
  validatePdfFile,
  type ResourceFormValues,
} from './schemas';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const UploadResourcePage: React.FC = () => {
  const { resourceId } = useParams<{ resourceId?: string }>();
  const isEditMode = Boolean(resourceId);
  const [searchParams] = useSearchParams();
  const prefilledSubjectId = searchParams.get('subjectId') ?? '';

  const navigate = useNavigate();
  const { user, profile } = useSession();

  const subjectsQuery = useSubjects();
  const detailQuery = useResourceDetail(isEditMode ? resourceId : undefined);
  const createResource = useCreateResource();
  const updateResource = useUpdateResource();

  const [newFiles, setNewFiles] = useState<PendingPdfUpload[]>([]);
  const [keptFiles, setKeptFiles] = useState<ExistingFileItem[]>([]);
  const [removedFilePaths, setRemovedFilePaths] = useState<string[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState('');
  const [hydratedEdit, setHydratedEdit] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ResourceFormValues>({
    resolver: zodResolver(resourceFormSchema),
    defaultValues: {
      subject_id: prefilledSubjectId,
      title: '',
      description: '',
      type: 'notes',
      tags: [],
      links: [],
    },
  });

  const { fields: linkFields, append: appendLink, remove: removeLink } = useFieldArray({
    control,
    name: 'links',
  });

  // Hydrate form in edit mode once resource detail loads
  useEffect(() => {
    if (!isEditMode || !detailQuery.data || hydratedEdit) return;
    const { resource, items } = detailQuery.data;

    const existingFiles: ExistingFileItem[] = items
      .filter((item) => item.kind === 'file' && item.file_path)
      .map((item) => ({
        file_path: item.file_path ?? '',
        label: item.label,
        size_bytes: item.size_bytes ?? 0,
      }));

    const existingLinks = items
      .filter((item) => item.kind === 'link' && item.url)
      .map((item) => ({
        label: item.label,
        url: item.url ?? '',
      }));

    setKeptFiles(existingFiles);
    reset({
      subject_id: resource.subject_id,
      title: resource.title,
      description: resource.description ?? '',
      type: resource.type,
      tags: resource.tags,
      links: existingLinks,
    });
    setHydratedEdit(true);
  }, [isEditMode, detailQuery.data, hydratedEdit, reset]);

  const tags = watch('tags');
  const subjectId = watch('subject_id');

  const handleAddTag = () => {
    const cleaned = tagDraft.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (cleaned.length > 32) {
      setSubmitError('Each tag must be 32 characters or fewer.');
      return;
    }
    if (!tags.includes(cleaned) && tags.length < 10) {
      setValue('tags', [...tags, cleaned], { shouldValidate: true });
    }
    setTagDraft('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setValue(
      'tags',
      tags.filter((t) => t !== tagToRemove),
      { shouldValidate: true }
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;

    setFileError(null);
    const validAdditions: PendingPdfUpload[] = [];
    const validationErrors: string[] = [];

    for (const file of selected) {
      const err = await validatePdfFile(file);
      if (err) {
        validationErrors.push(err);
      } else {
        const cleanLabel = file.name.replace(/\.pdf$/i, '').slice(0, 160) || file.name;
        validAdditions.push({ file, label: cleanLabel });
      }
    }

    if (validationErrors.length > 0) {
      setFileError(validationErrors.join(' '));
    }

    if (validAdditions.length > 0) {
      setNewFiles((prev) => [...prev, ...validAdditions]);
    }
  };

  const handleRemoveKeptFile = (filePath: string) => {
    setKeptFiles((prev) => prev.filter((f) => f.file_path !== filePath));
    setRemovedFilePaths((prev) => [...prev, filePath]);
  };

  const onSubmit = async (values: ResourceFormValues) => {
    if (!user) return;
    setSubmitError(null);

    const totalItems = keptFiles.length + newFiles.length + values.links.length;
    if (totalItems === 0) {
      setSubmitError('Add at least one PDF file or one external link before submitting.');
      return;
    }
    if (totalItems > 20) {
      setSubmitError('A single resource can have at most 20 files and links combined.');
      return;
    }

    try {
      if (isEditMode && resourceId) {
        const updatedId = await updateResource.mutateAsync({
          resourceId,
          userId: user.id,
          subject_id: values.subject_id,
          title: values.title,
          description: values.description ?? '',
          type: values.type,
          tags: values.tags,
          keptFiles,
          newFiles,
          removedFilePaths,
          links: values.links.map((l) => ({ label: l.label, url: l.url })),
        });
        navigate(`/library/resources/${updatedId}`, { replace: true });
      } else {
        const createdId = await createResource.mutateAsync({
          userId: user.id,
          subject_id: values.subject_id,
          title: values.title,
          description: values.description ?? '',
          type: values.type,
          tags: values.tags,
          newFiles,
          links: values.links.map((l) => ({ label: l.label, url: l.url })),
        });
        navigate(`/library/resources/${createdId}`, { replace: true });
      }
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save resource.');
    }
  };

  const isBusy = isSubmitting || createResource.isPending || updateResource.isPending;

  if (subjectsQuery.isLoading || (isEditMode && detailQuery.isLoading)) {
    return (
      <div className="max-w-3xl mx-auto py-12 flex items-center justify-center gap-3">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
        <span className="text-sm text-navy-700 dark:text-cream-300">Loading editor...</span>
      </div>
    );
  }

  if (subjectsQuery.error || (isEditMode && detailQuery.error)) {
    const errMsg = subjectsQuery.error?.message || detailQuery.error?.message || 'Error loading data.';
    return (
      <div className="max-w-3xl mx-auto rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
        <p className="text-sm font-bold text-red-600 dark:text-red-400">{errMsg}</p>
        <Link
          to="/library"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Back to Library</span>
        </Link>
      </div>
    );
  }

  if (isEditMode && detailQuery.data && detailQuery.data.resource.uploader_id !== user?.id) {
    return (
      <div className="max-w-3xl mx-auto rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
        <p className="text-sm font-bold text-red-600 dark:text-red-400">
          You can only edit resources that you uploaded.
        </p>
        <Link
          to={`/library/resources/${resourceId}`}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Back to Resource</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            to={
              isEditMode && resourceId
                ? `/library/resources/${resourceId}`
                : subjectId
                  ? `/library/subjects/${subjectId}`
                  : '/library'
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-navy-600 hover:text-coral-500 dark:text-cream-300/70"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
          <h1 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-navy-900 dark:text-cream-100">
            {isEditMode ? 'Edit Resource' : 'Upload Academic Resource'}
          </h1>
          <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/70">
            Attach PDFs (max {formatBytes(MAX_PDF_SIZE_BYTES)} each) and/or external reference links.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 sm:p-8 shadow-soft space-y-6 dark:border-navy-800 dark:bg-navy-900"
      >
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Subject Tree Picker */}
        <Controller
          name="subject_id"
          control={control}
          render={({ field }) => (
            <SubjectTreePicker
              subjects={subjectsQuery.data ?? []}
              selectedSubjectId={field.value}
              onSelectSubjectId={field.onChange}
              defaultYear={profile?.year}
              defaultDepartment={profile?.department}
              error={errors.subject_id?.message}
            />
          )}
        />

        {/* Title & Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              Resource Title
            </label>
            <input
              type="text"
              {...register('title')}
              placeholder="e.g. Module 3 OS Deadlocks Notes + 2024 PYQ"
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              Resource Type
            </label>
            <select
              {...register('type')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            >
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {RESOURCE_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            {errors.type && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.type.message}</p>
            )}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
            Description (optional)
          </label>
          <textarea
            rows={3}
            {...register('description')}
            placeholder="Summarize what units/topics are covered, professor name, or exam relevance..."
            className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.description.message}
            </p>
          )}
        </div>

        {/* Tags */}
        <div>
          <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
            Tags (optional, up to 10)
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="e.g. cie-1, module-2, see-2025"
              className="flex-1 rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="rounded-xl border border-cream-300 bg-cream-100 px-4 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
            >
              Add
            </button>
          </div>
          {tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full bg-coral-100 px-3 py-1 text-xs font-semibold text-coral-700 dark:bg-coral-500/20 dark:text-coral-300"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="hover:text-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* PDF Files Section */}
        <div className="space-y-3 rounded-2xl border border-cream-300/80 bg-cream-100/50 p-4 dark:border-navy-800 dark:bg-navy-850/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-navy-800 dark:text-cream-200">
                PDF Files (Max 10 MB each)
              </h2>
              <p className="text-[11px] text-navy-600/75 dark:text-cream-300/60">
                Checked for PDF MIME type, size limit, and <code className="font-mono">%PDF-</code> header.
              </p>
            </div>
            <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-cream-100 hover:bg-navy-800 dark:bg-coral-500 dark:text-navy-950">
              <UploadCloud className="h-4 w-4" />
              <span>Add PDFs</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                multiple
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </label>
          </div>

          {fileError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{fileError}</span>
            </div>
          )}

          {keptFiles.map((file) => (
            <div
              key={file.file_path}
              className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-cream-300 bg-cream-50 p-3 dark:border-navy-700 dark:bg-navy-900"
            >
              <FileText className="h-4 w-4 text-coral-500 shrink-0" />
              <input
                type="text"
                value={file.label}
                onChange={(e) =>
                  setKeptFiles((prev) =>
                    prev.map((f) =>
                      f.file_path === file.file_path ? { ...f, label: e.target.value } : f
                    )
                  )
                }
                className="flex-1 rounded-lg border border-cream-300 bg-cream-100/60 px-2.5 py-1.5 text-xs text-navy-900 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              <span className="text-[11px] text-navy-600/75 dark:text-cream-300/60">
                {formatBytes(file.size_bytes)} (Uploaded)
              </span>
              <button
                type="button"
                onClick={() => handleRemoveKeptFile(file.file_path)}
                aria-label={`Remove ${file.label}`}
                className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          {newFiles.map((entry, idx) => (
            <div
              key={`${entry.file.name}-${idx}`}
              className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-cream-300 bg-cream-50 p-3 dark:border-navy-700 dark:bg-navy-900"
            >
              <FileText className="h-4 w-4 text-coral-500 shrink-0" />
              <input
                type="text"
                value={entry.label}
                onChange={(e) =>
                  setNewFiles((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                  )
                }
                placeholder="Display label for PDF"
                className="flex-1 rounded-lg border border-cream-300 bg-cream-100/60 px-2.5 py-1.5 text-xs text-navy-900 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              <span className="text-[11px] text-navy-600/75 dark:text-cream-300/60">
                {formatBytes(entry.file.size)}
              </span>
              <button
                type="button"
                onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
                aria-label={`Remove ${entry.label}`}
                className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          {keptFiles.length === 0 && newFiles.length === 0 && (
            <p className="text-xs text-navy-600/70 dark:text-cream-300/60">
              No PDFs attached yet.
            </p>
          )}
        </div>

        {/* External Links Section */}
        <div className="space-y-3 rounded-2xl border border-cream-300/80 bg-cream-100/50 p-4 dark:border-navy-800 dark:bg-navy-850/50">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-navy-800 dark:text-cream-200">
                External Links
              </h2>
              <p className="text-[11px] text-navy-600/75 dark:text-cream-300/60">
                Add Drive folders, YouTube playlists, GitHub repos, or reference articles (http:// or https://).
              </p>
            </div>
            <button
              type="button"
              onClick={() => appendLink({ label: '', url: '' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Link</span>
            </button>
          </div>

          {linkFields.map((field, index) => (
            <div
              key={field.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start rounded-xl border border-cream-300 bg-cream-50 p-3 dark:border-navy-700 dark:bg-navy-900"
            >
              <div className="sm:col-span-4">
                <input
                  type="text"
                  {...register(`links.${index}.label`)}
                  placeholder="Link label (e.g. Gate Smashers OS)"
                  className="w-full rounded-lg border border-cream-300 bg-cream-100/60 px-2.5 py-1.5 text-xs text-navy-900 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
                {errors.links?.[index]?.label && (
                  <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                    {errors.links[index]?.label?.message}
                  </p>
                )}
              </div>

              <div className="sm:col-span-7">
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-navy-400" />
                  <input
                    type="url"
                    {...register(`links.${index}.url`)}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-cream-300 bg-cream-100/60 pl-8 pr-2.5 py-1.5 text-xs text-navy-900 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                  />
                </div>
                {errors.links?.[index]?.url && (
                  <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                    {errors.links[index]?.url?.message}
                  </p>
                )}
              </div>

              <div className="sm:col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => removeLink(index)}
                  aria-label="Remove link"
                  className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          {linkFields.length === 0 && (
            <p className="text-xs text-navy-600/70 dark:text-cream-300/60">
              No external links added yet.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-2xl bg-coral-500 px-6 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-coral-600 disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {isBusy
                ? isEditMode
                  ? 'Saving Changes...'
                  : 'Uploading & Publishing...'
                : isEditMode
                  ? 'Save Changes'
                  : 'Publish Resource'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
