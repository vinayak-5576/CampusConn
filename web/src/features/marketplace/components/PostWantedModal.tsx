import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ExternalLink,
  Flame,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useCreateWanted,
  useSimilarActiveListings,
  useUpdateWanted,
} from '../api';
import {
  CONTACT_METHOD_LABELS,
  CONTACT_METHODS,
  LISTING_KIND_LABELS,
  MARKET_CATEGORIES,
  MARKET_CATEGORY_LABELS,
  WANTED_ACCEPT_LABELS,
  WANTED_ACCEPTS,
  wantedFormSchema,
  type ContactMethod,
  type WantedAccept,
  type WantedFormValues,
} from '../schemas';
import type { WantedItem } from '../types';
import { SafetyNotice } from './SafetyNotice';

interface PostWantedModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  editingWanted?: WantedItem | null;
  onCreated?: (wantedId: string) => void;
}

function getDefaultNeededByDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

function getDateBounds(): { min: string; max: string } {
  const today = new Date();
  const max = new Date();
  max.setDate(today.getDate() + 30);
  return {
    min: today.toISOString().slice(0, 10),
    max: max.toISOString().slice(0, 10),
  };
}

export const PostWantedModal: React.FC<PostWantedModalProps> = ({
  isOpen,
  onClose,
  userId,
  editingWanted,
  onCreated,
}) => {
  const isEditing = Boolean(editingWanted);
  const createWanted = useCreateWanted();
  const updateWanted = useUpdateWanted();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [debouncedTitle, setDebouncedTitle] = useState('');
  const bounds = getDateBounds();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<WantedFormValues>({
    resolver: zodResolver(wantedFormSchema),
    defaultValues: {
      title: editingWanted?.title ?? '',
      description: editingWanted?.description ?? '',
      reason: editingWanted?.reason ?? '',
      category: editingWanted?.category ?? 'books',
      needed_by: editingWanted?.needed_by ?? getDefaultNeededByDate(),
      urgent: editingWanted?.urgent ?? false,
      accepts: editingWanted?.accepts ?? ['buy', 'rent'],
      budget:
        editingWanted?.budget !== null && editingWanted?.budget !== undefined
          ? String(editingWanted.budget)
          : '',
      contact_methods: editingWanted?.contact_methods ?? ['phone'],
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      title: editingWanted?.title ?? '',
      description: editingWanted?.description ?? '',
      reason: editingWanted?.reason ?? '',
      category: editingWanted?.category ?? 'books',
      needed_by: editingWanted?.needed_by ?? getDefaultNeededByDate(),
      urgent: editingWanted?.urgent ?? false,
      accepts: editingWanted?.accepts ?? ['buy', 'rent'],
      budget:
        editingWanted?.budget !== null && editingWanted?.budget !== undefined
          ? String(editingWanted.budget)
          : '',
      contact_methods: editingWanted?.contact_methods ?? ['phone'],
    });
    setDebouncedTitle((editingWanted?.title ?? '').trim());
    setSubmitError(null);
  }, [isOpen, editingWanted, reset]);

  const watchedTitle = watch('title');
  const selectedCategory = watch('category');
  const selectedAccepts = watch('accepts');
  const selectedMethods = watch('contact_methods');
  const isUrgent = watch('urgent');

  useEffect(() => {
    if (!isOpen || isEditing) return;
    const timer = window.setTimeout(() => {
      setDebouncedTitle((watchedTitle ?? '').trim());
    }, 500);
    return () => window.clearTimeout(timer);
  }, [watchedTitle, isOpen, isEditing]);

  const similarListingsQuery = useSimilarActiveListings({
    title: debouncedTitle,
    category: selectedCategory,
    enabled: isOpen && !isEditing && debouncedTitle.length >= 6,
  });

  if (!isOpen) return null;

  const matchingListings = similarListingsQuery.data ?? [];

  const toggleAccept = (val: WantedAccept) => {
    const next = selectedAccepts.includes(val)
      ? selectedAccepts.filter((a) => a !== val)
      : [...selectedAccepts, val];
    setValue('accepts', next, { shouldValidate: true });
  };

  const toggleMethod = (val: ContactMethod) => {
    const next = selectedMethods.includes(val)
      ? selectedMethods.filter((m) => m !== val)
      : [...selectedMethods, val];
    setValue('contact_methods', next, { shouldValidate: true });
  };

  const onSubmit = async (values: WantedFormValues) => {
    setSubmitError(null);
    const budget =
      values.budget && values.budget.trim() !== '' && Number.isFinite(Number(values.budget))
        ? Number(values.budget)
        : null;

    try {
      if (editingWanted) {
        await updateWanted.mutateAsync({
          wantedId: editingWanted.id,
          userId,
          title: values.title,
          description: values.description,
          reason: values.reason ?? '',
          category: values.category,
          needed_by: values.needed_by,
          urgent: values.urgent,
          accepts: values.accepts,
          budget,
          contact_methods: values.contact_methods,
        });
        onClose();
      } else {
        const newId = await createWanted.mutateAsync({
          title: values.title,
          description: values.description,
          reason: values.reason ?? '',
          category: values.category,
          needed_by: values.needed_by,
          urgent: values.urgent,
          accepts: values.accepts,
          budget,
          contact_methods: values.contact_methods,
        });
        onClose();
        onCreated?.(newId);
      }
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save wanted post.'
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
              {isEditing ? 'Edit Wanted Request' : 'Post a Wanted Request'}
            </h2>
            <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/65">
              Ask RVCE peers if someone has the item you need (max 5 wanted posts/day).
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
          <SafetyNotice compact />

          {submitError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Title + Matching Active Listings */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              What do you need?
            </label>
            <input
              type="text"
              placeholder="e.g., Blue lab coat size M or Mini drafter"
              {...register('title')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.title.message}
              </p>
            )}

            {!isEditing &&
              debouncedTitle.length >= 6 &&
              (similarListingsQuery.isFetching || matchingListings.length > 0) && (
                <div className="mt-2.5 rounded-2xl border border-emerald-300/70 bg-emerald-50/80 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Already listed on the board?
                    </span>
                    {similarListingsQuery.isFetching && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                  </div>
                  {matchingListings.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {matchingListings.map((m) => (
                        <li key={m.id}>
                          <Link
                            to={`/marketplace/listings/${m.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-xl bg-cream-50/90 px-3 py-1.5 text-xs font-semibold text-navy-900 hover:text-coral-600 dark:bg-navy-900/80 dark:text-cream-100 dark:hover:text-coral-400"
                          >
                            <span className="truncate">{m.title}</span>
                            <span className="inline-flex items-center gap-1.5 shrink-0 text-[11px] text-navy-600/80 dark:text-cream-300/70">
                              <span>{LISTING_KIND_LABELS[m.kind]}</span>
                              {m.selling_price !== null && <span>₹{m.selling_price}</span>}
                              {m.kind === 'rent' && m.rent_price !== null && (
                                <span>₹{m.rent_price}/day</span>
                              )}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                Category
              </label>
              <select
                {...register('category')}
                className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              >
                {MARKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {MARKET_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                Needed By
              </label>
              <input
                type="date"
                min={bounds.min}
                max={bounds.max}
                {...register('needed_by')}
                className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              {errors.needed_by && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.needed_by.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                Max Budget (₹, opt.)
              </label>
              <input
                type="number"
                min={0}
                max={1000000}
                step="any"
                placeholder="e.g., 400"
                {...register('budget')}
                className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              {errors.budget && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.budget.message}
                </p>
              )}
            </div>
          </div>

          <label
            className={`flex cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold transition ${
              isUrgent
                ? 'border-red-400 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300'
                : 'border-cream-300 bg-cream-100/60 text-navy-800 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Flame className="h-4 w-4 text-coral-500" />
              Mark as Urgent (e.g., exam or lab tomorrow)
            </span>
            <input
              type="checkbox"
              {...register('urgent')}
              className="h-4 w-4 accent-coral-500"
            />
          </label>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Open To
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {WANTED_ACCEPTS.map((a) => {
                const checked = selectedAccepts.includes(a);
                return (
                  <label
                    key={a}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      checked
                        ? 'border-coral-500 bg-coral-500/10 text-coral-700 dark:text-coral-300'
                        : 'border-cream-300 bg-cream-100/60 text-navy-700 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAccept(a)}
                      className="accent-coral-500"
                    />
                    {WANTED_ACCEPT_LABELS[a]}
                  </label>
                );
              })}
            </div>
            {errors.accepts && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.accepts.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Details / Specific Requirements
            </label>
            <textarea
              rows={3}
              placeholder="Mention size, semester/edition, duration needed, etc."
              {...register('description')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.description.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Reason (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g., Needed for Chemistry lab assessment"
              {...register('reason')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Preferred Contact Methods
            </label>
            <div className="mt-2 flex flex-wrap gap-3">
              {CONTACT_METHODS.map((m) => {
                const checked = selectedMethods.includes(m);
                return (
                  <label
                    key={m}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      checked
                        ? 'border-coral-500 bg-coral-500/10 text-coral-700 dark:text-coral-300'
                        : 'border-cream-300 bg-cream-100/60 text-navy-700 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMethod(m)}
                      className="accent-coral-500"
                    />
                    {CONTACT_METHOD_LABELS[m]}
                  </label>
                );
              })}
            </div>
            {errors.contact_methods && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.contact_methods.message}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-cream-200 pt-4 dark:border-navy-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-700 dark:border-navy-700 dark:text-cream-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || createWanted.isPending || updateWanted.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-60 transition"
            >
              {(isSubmitting || createWanted.isPending || updateWanted.isPending) && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              {isEditing ? 'Save Changes' : 'Post Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
