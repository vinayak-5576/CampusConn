import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { useCreateListing, useUpdateListing } from '../api';
import {
  CONTACT_METHOD_LABELS,
  CONTACT_METHODS,
  LISTING_CONDITION_LABELS,
  LISTING_CONDITIONS,
  LISTING_KIND_LABELS,
  LISTING_KINDS,
  listingFormSchema,
  MARKET_CATEGORIES,
  MARKET_CATEGORY_LABELS,
  MAX_MARKET_IMAGES,
  validateMarketImageFile,
  type ContactMethod,
  type ListingFormValues,
  type ValidatedMarketImage,
} from '../schemas';
import type { ListingItem } from '../types';
import { SafetyNotice } from './SafetyNotice';

interface PostListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  editingListing?: ListingItem | null;
  onCreated?: (listingId: string) => void;
}

export const PostListingModal: React.FC<PostListingModalProps> = ({
  isOpen,
  onClose,
  userId,
  editingListing,
  onCreated,
}) => {
  const isEditing = Boolean(editingListing);
  const createListing = useCreateListing();
  const updateListing = useUpdateListing();

  const [keptImagePaths, setKeptImagePaths] = useState<string[]>([]);
  const [removedImagePaths, setRemovedImagePaths] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<ValidatedMarketImage[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ListingFormValues>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: {
      title: editingListing?.title ?? '',
      description: editingListing?.description ?? '',
      category: editingListing?.category ?? 'books',
      kind: editingListing?.kind ?? 'sell',
      selling_price:
        editingListing?.selling_price !== null && editingListing?.selling_price !== undefined
          ? String(editingListing.selling_price)
          : '',
      cost_price:
        editingListing?.cost_price !== null && editingListing?.cost_price !== undefined
          ? String(editingListing.cost_price)
          : '',
      rent_price:
        editingListing?.rent_price !== null && editingListing?.rent_price !== undefined
          ? String(editingListing.rent_price)
          : '',
      reason: editingListing?.reason ?? '',
      condition: editingListing?.condition ?? 'good',
      pickup_location: editingListing?.pickup_location ?? '',
      contact_methods: editingListing?.contact_methods ?? ['phone'],
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      title: editingListing?.title ?? '',
      description: editingListing?.description ?? '',
      category: editingListing?.category ?? 'books',
      kind: editingListing?.kind ?? 'sell',
      selling_price:
        editingListing?.selling_price !== null && editingListing?.selling_price !== undefined
          ? String(editingListing.selling_price)
          : '',
      cost_price:
        editingListing?.cost_price !== null && editingListing?.cost_price !== undefined
          ? String(editingListing.cost_price)
          : '',
      rent_price:
        editingListing?.rent_price !== null && editingListing?.rent_price !== undefined
          ? String(editingListing.rent_price)
          : '',
      reason: editingListing?.reason ?? '',
      condition: editingListing?.condition ?? 'good',
      pickup_location: editingListing?.pickup_location ?? '',
      contact_methods: editingListing?.contact_methods ?? ['phone'],
    });
    setKeptImagePaths(editingListing?.images ?? []);
    setRemovedImagePaths([]);
    setNewImages([]);
    setImageError(null);
    setSubmitError(null);
  }, [isOpen, editingListing, reset]);

  if (!isOpen) return null;

  const selectedKind = watch('kind');
  const selectedMethods = watch('contact_methods');
  const totalImagesCount = keptImagePaths.length + newImages.length;

  const toggleContactMethod = (method: ContactMethod) => {
    const exists = selectedMethods.includes(method);
    const next = exists
      ? selectedMethods.filter((m) => m !== method)
      : [...selectedMethods, method];
    setValue('contact_methods', next, { shouldValidate: true });
  };

  const handleImagePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (picked.length === 0) return;

    setImageError(null);
    if (totalImagesCount + picked.length > MAX_MARKET_IMAGES) {
      setImageError(`Maximum ${MAX_MARKET_IMAGES} images allowed per listing.`);
      return;
    }

    const accepted: ValidatedMarketImage[] = [];
    for (const file of picked) {
      const check = await validateMarketImageFile(file);
      if ('error' in check) {
        setImageError(check.error);
        return;
      }
      accepted.push(check.valid);
    }

    setNewImages((prev) => [...prev, ...accepted]);
  };

  const toNullableNumber = (raw: string | undefined): number | null => {
    if (!raw || raw.trim() === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const onSubmit = async (values: ListingFormValues) => {
    setSubmitError(null);
    const sellingPrice =
      values.kind === 'free' ? null : toNullableNumber(values.selling_price);
    const costPrice = toNullableNumber(values.cost_price);
    const rentPrice =
      values.kind === 'free' ? null : toNullableNumber(values.rent_price);

    try {
      if (editingListing) {
        await updateListing.mutateAsync({
          listingId: editingListing.id,
          userId,
          title: values.title,
          description: values.description,
          category: values.category,
          kind: values.kind,
          selling_price: sellingPrice,
          cost_price: costPrice,
          rent_price: rentPrice,
          reason: values.reason ?? '',
          condition: values.condition,
          pickup_location: values.pickup_location,
          contact_methods: values.contact_methods,
          keptImagePaths,
          removedImagePaths,
          newImages,
        });
        onClose();
      } else {
        const newId = await createListing.mutateAsync({
          userId,
          title: values.title,
          description: values.description,
          category: values.category,
          kind: values.kind,
          selling_price: sellingPrice,
          cost_price: costPrice,
          rent_price: rentPrice,
          reason: values.reason ?? '',
          condition: values.condition,
          pickup_location: values.pickup_location,
          contact_methods: values.contact_methods,
          images: newImages,
        });
        onClose();
        onCreated?.(newId);
      }
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save listing.'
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
              {isEditing ? 'Edit Listing' : 'Post an Item'}
            </h2>
            <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/65">
              List books, calculators, lab coats, or electronics for RVCE peers (max 10 active & 10/day).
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

          {/* Kind pills */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Listing Type
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {LISTING_KINDS.map((k) => {
                const active = selectedKind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setValue('kind', k, { shouldValidate: true });
                      if (k === 'free') {
                        setValue('selling_price', '');
                        setValue('rent_price', '');
                      }
                    }}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      active
                        ? 'border-coral-500 bg-coral-500 text-white'
                        : 'border-cream-300 bg-cream-100/70 text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200'
                    }`}
                  >
                    {LISTING_KIND_LABELS[k]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="listing-category"
                className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300"
              >
                Category
              </label>
              <select
                id="listing-category"
                {...register('category')}
                className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              >
                {MARKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {MARKET_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="listing-condition"
                className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300"
              >
                Condition
              </label>
              <select
                id="listing-condition"
                {...register('condition')}
                className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              >
                {LISTING_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {LISTING_CONDITION_LABELS[cond]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Title */}
          <div>
            <label
              htmlFor="listing-title"
              className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300"
            >
              Title
            </label>
            <input
              id="listing-title"
              type="text"
              placeholder="e.g., Casio fx-991EX Scientific Calculator"
              {...register('title')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.title.message}
              </p>
            )}
          </div>

          {/* Prices (informational) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {selectedKind !== 'free' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                  {selectedKind === 'sell' ? 'Selling Price (₹) *' : 'Selling Price (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  step="any"
                  placeholder="e.g., 650"
                  {...register('selling_price')}
                  className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
                {errors.selling_price && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.selling_price.message}
                  </p>
                )}
              </div>
            )}

            {selectedKind === 'rent' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                  Rent Price / Day (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  step="any"
                  placeholder="e.g., 30"
                  {...register('rent_price')}
                  className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
                {errors.rent_price && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.rent_price.message}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                Bought At (₹, optional)
              </label>
              <input
                type="number"
                min={0}
                max={1000000}
                step="any"
                placeholder="Original price"
                {...register('cost_price')}
                className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              {errors.cost_price && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.cost_price.message}
                </p>
              )}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Description &amp; Specifications
            </label>
            <textarea
              rows={4}
              placeholder="Include model, edition, included accessories, or usage history..."
              {...register('description')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                Campus Pickup Location
              </label>
              <input
                type="text"
                placeholder="e.g., Cauvery Hostel / CSE Block"
                {...register('pickup_location')}
                className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              {errors.pickup_location && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.pickup_location.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                Reason for Selling/Giving (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Graduating / Completed semester"
                {...register('reason')}
                className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              {errors.reason && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.reason.message}
                </p>
              )}
            </div>
          </div>

          {/* Contact Methods */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
              Contact Methods Shown on Reveal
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
                      onChange={() => toggleContactMethod(m)}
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

          {/* Images (Optional 0-3) */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                Photos (Optional, 0–3 &middot; PNG/JPEG/WebP &le; 5 MB)
              </label>
              <span className="text-[11px] text-navy-500 dark:text-cream-400">
                {totalImagesCount}/{MAX_MARKET_IMAGES}
              </span>
            </div>

            {totalImagesCount < MAX_MARKET_IMAGES && (
              <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-cream-400 bg-cream-100/50 px-4 py-3.5 text-xs font-semibold text-navy-700 hover:border-coral-500 dark:border-navy-700 dark:bg-navy-850/60 dark:text-cream-300">
                <ImagePlus className="h-4 w-4 text-coral-500" />
                <span>Add item photos</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  multiple
                  onChange={handleImagePick}
                  className="hidden"
                />
              </label>
            )}

            {imageError && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{imageError}</p>
            )}

            {(keptImagePaths.length > 0 || newImages.length > 0) && (
              <ul className="mt-2.5 space-y-1.5">
                {keptImagePaths.map((path) => (
                  <li
                    key={path}
                    className="flex items-center justify-between rounded-xl border border-cream-300 bg-cream-100/70 px-3 py-2 text-xs dark:border-navy-700 dark:bg-navy-850"
                  >
                    <span className="truncate font-medium text-navy-800 dark:text-cream-200">
                      Existing photo ({path.split('/').pop()})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setKeptImagePaths((prev) => prev.filter((p) => p !== path));
                        setRemovedImagePaths((prev) => [...prev, path]);
                      }}
                      className="text-navy-500 hover:text-red-600 dark:text-cream-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
                {newImages.map((img, idx) => (
                  <li
                    key={`${img.file.name}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-cream-300 bg-cream-100/70 px-3 py-2 text-xs dark:border-navy-700 dark:bg-navy-850"
                  >
                    <span className="truncate font-medium text-navy-800 dark:text-cream-200">
                      {img.file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-navy-500 hover:text-red-600 dark:text-cream-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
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
              disabled={isSubmitting || createListing.isPending || updateListing.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-60 transition"
            >
              {(isSubmitting || createListing.isPending || updateListing.isPending) && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              {isEditing ? 'Save Changes' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
