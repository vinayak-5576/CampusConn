import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Eye,
  Flag,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  RotateCw,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useSession } from '../auth/AuthContext';
import {
  useListingDetail,
  useRenewListing,
  useReportMarketContent,
  useUpdateListingStatus,
} from './api';
import { PostListingModal } from './components/PostListingModal';
import { SafetyNotice } from './components/SafetyNotice';
import { ShowContactModal } from './components/ShowContactModal';
import {
  CONTACT_METHOD_LABELS,
  LISTING_CONDITION_LABELS,
  LISTING_KIND_LABELS,
  MARKET_CATEGORY_LABELS,
  reportMarketSchema,
  type ReportMarketValues,
} from './schemas';

export const ListingDetailPage: React.FC = () => {
  const { listingId } = useParams<{ listingId: string }>();
  const { user } = useSession();

  const detailQuery = useListingDetail(listingId, user?.id);
  const updateStatus = useUpdateListingStatus();
  const renewListing = useRenewListing();
  const reportContent = useReportMarketContent();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const reportForm = useForm<ReportMarketValues>({
    resolver: zodResolver(reportMarketSchema),
    defaultValues: { reason: '' },
  });

  const handleStatusChange = async (status: 'sold' | 'closed') => {
    if (!listingId) return;
    setBanner(null);
    try {
      await updateStatus.mutateAsync({ listingId, status });
      setBanner({ type: 'success', text: `Listing marked as ${status}.` });
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update listing status.',
      });
    }
  };

  const handleRenew = async () => {
    if (!listingId) return;
    setBanner(null);
    try {
      await renewListing.mutateAsync({ listingId });
      setBanner({ type: 'success', text: 'Listing renewed for 30 more days.' });
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to renew listing.',
      });
    }
  };

  const handleReportSubmit = async (values: ReportMarketValues) => {
    if (!listingId) return;
    setBanner(null);
    try {
      await reportContent.mutateAsync({
        targetType: 'listing',
        targetId: listingId,
        reason: values.reason,
      });
      setShowReportModal(false);
      reportForm.reset({ reason: '' });
      setBanner({ type: 'success', text: 'Report submitted for moderation review.' });
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to submit report.',
      });
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="h-8 w-36 animate-pulse rounded-xl bg-cream-200 dark:bg-navy-800" />
        <div className="h-64 animate-pulse rounded-3xl bg-cream-100 dark:bg-navy-900/70" />
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <div className="mx-auto max-w-4xl rounded-3xl border border-red-300 bg-red-50 p-8 text-center dark:border-red-500/40 dark:bg-red-500/10">
        <AlertTriangle className="mx-auto h-8 w-8 text-red-500" />
        <p className="mt-2 text-sm font-bold text-red-800 dark:text-red-300">
          Failed to load listing
        </p>
        <p className="mt-1 text-xs text-red-700 dark:text-red-300">
          {detailQuery.error.message}
        </p>
        <button
          type="button"
          onClick={() => void detailQuery.refetch()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  const detail = detailQuery.data;
  if (!detail || !user) {
    return (
      <div className="mx-auto max-w-4xl rounded-3xl border border-cream-300 bg-cream-50 p-8 text-center dark:border-navy-800 dark:bg-navy-900/70">
        <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
          Listing not found
        </h2>
        <Link
          to="/marketplace"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Marketplace
        </Link>
      </div>
    );
  }

  const { listing, imageUrls, reveals } = detail;
  const isOwner = user.id === listing.owner_id;
  const isActive = listing.status === 'active';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-700 hover:text-coral-600 dark:text-cream-300 dark:hover:text-coral-400"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Marketplace
        </Link>

        {!isOwner && (
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-navy-500 hover:text-coral-600 dark:text-cream-400"
          >
            <Flag className="h-3.5 w-3.5" />
            Report Listing
          </button>
        )}
      </div>

      <SafetyNotice />

      {banner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
            banner.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300'
              : 'border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-cream-300/80 bg-cream-50/95 p-6 space-y-6 dark:border-navy-800 dark:bg-navy-900/75">
        {/* Photos */}
        {imageUrls.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {imageUrls.map((url, idx) => (
              <a
                key={`${url}-${idx}`}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="block aspect-[4/3] overflow-hidden rounded-2xl border border-cream-300/70 bg-navy-950/5 dark:border-navy-800"
              >
                <img
                  src={url}
                  alt={`${listing.title} photo ${idx + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </a>
            ))}
          </div>
        ) : (
          <div className="flex h-36 items-center justify-center rounded-2xl border border-cream-200 bg-cream-100/60 text-xs text-navy-500 dark:border-navy-800 dark:bg-navy-850/50 dark:text-cream-400">
            <ShoppingBag className="h-5 w-5 mr-2 text-coral-500" />
            No photos uploaded
          </div>
        )}

        {/* Header Badges & Price */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                  isActive
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-cream-200 text-navy-700 dark:bg-navy-800 dark:text-cream-300'
                }`}
              >
                {listing.status}
              </span>
              <span className="rounded-full bg-navy-900/10 px-2.5 py-0.5 text-xs font-bold text-navy-800 dark:bg-cream-100/10 dark:text-cream-200">
                {LISTING_KIND_LABELS[listing.kind]}
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                {MARKET_CATEGORY_LABELS[listing.category]}
              </span>
              <span className="text-xs font-semibold text-navy-600/80 dark:text-cream-300/70">
                Condition: {LISTING_CONDITION_LABELS[listing.condition]}
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 dark:text-cream-100">
              {listing.title}
            </h1>
          </div>

          <div className="rounded-2xl border border-coral-300/60 bg-coral-50 px-4 py-3 text-right shrink-0 dark:border-coral-500/30 dark:bg-coral-500/10">
            <p className="text-xl font-extrabold text-coral-600 dark:text-coral-400">
              {listing.kind === 'free'
                ? 'Free'
                : listing.kind === 'rent' && listing.rent_price !== null
                  ? `₹${listing.rent_price}/day`
                  : listing.selling_price !== null
                    ? `₹${listing.selling_price}`
                    : 'Negotiable'}
            </p>
            {listing.kind === 'rent' && listing.selling_price !== null && (
              <p className="text-[11px] text-navy-600 dark:text-cream-300/75">
                Buy option: ₹{listing.selling_price}
              </p>
            )}
            {listing.cost_price !== null && (
              <p className="text-[11px] text-navy-500 dark:text-cream-400">
                Bought at: ₹{listing.cost_price}
              </p>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-navy-600 dark:text-cream-300/70">
              Description &amp; Specifications
            </h3>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-navy-800 dark:text-cream-200">
              {listing.description}
            </p>
          </div>

          {listing.reason && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-navy-600 dark:text-cream-300/70">
                Reason for Selling / Giving
              </h3>
              <p className="mt-1 text-sm text-navy-800 dark:text-cream-200">
                {listing.reason}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-cream-200 bg-cream-100/60 p-4 text-xs dark:border-navy-800 dark:bg-navy-850/60">
            <div>
              <span className="font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
                Pickup Location
              </span>
              <p className="mt-1 inline-flex items-center gap-1 font-semibold text-navy-900 dark:text-cream-100">
                <MapPin className="h-3.5 w-3.5 text-coral-500" />
                {listing.pickup_location}
              </p>
            </div>
            <div>
              <span className="font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
                Posted By
              </span>
              <p className="mt-1 inline-flex items-center gap-1 font-semibold text-navy-900 dark:text-cream-100">
                <UserIcon className="h-3.5 w-3.5 text-coral-500" />
                {listing.owner_name || 'RVCE Student'}
                {listing.owner_department ? ` · ${listing.owner_department}` : ''}
                {listing.owner_year ? ` Y${listing.owner_year}` : ''}
              </p>
            </div>
            <div>
              <span className="font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
                Listing Expiry
              </span>
              <p className="mt-1 inline-flex items-center gap-1 font-semibold text-navy-900 dark:text-cream-100">
                <Clock className="h-3.5 w-3.5 text-coral-500" />
                {new Date(listing.expires_at).toLocaleDateString()}
              </p>
            </div>
          </div>

          <p className="text-xs text-navy-600/80 dark:text-cream-300/70">
            Contact methods enabled:{' '}
            <span className="font-semibold">
              {listing.contact_methods
                .map((m) => CONTACT_METHOD_LABELS[m])
                .join(', ')}
            </span>
          </p>
        </div>

        {/* Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cream-200 pt-4 dark:border-navy-800">
          {!isOwner ? (
            isActive ? (
              <button
                type="button"
                onClick={() => setShowContact(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-coral-500 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-coral-600 transition"
              >
                <Eye className="h-4 w-4" />
                {listing.has_revealed ? 'View Seller Contact' : 'Show Contact'}
              </button>
            ) : (
              <p className="text-xs font-semibold text-navy-600 dark:text-cream-300">
                Contact reveal is closed because this listing is {listing.status}.
              </p>
            )
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              {isActive && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:text-cream-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  {listing.renewal_count < 2 && (
                    <button
                      type="button"
                      disabled={renewListing.isPending}
                      onClick={() => void handleRenew()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 disabled:opacity-50 dark:border-navy-700 dark:text-cream-200"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      Renew +30d ({listing.renewal_count}/2)
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={updateStatus.isPending}
                    onClick={() => void handleStatusChange('sold')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Sold
                  </button>
                  <button
                    type="button"
                    disabled={updateStatus.isPending}
                    onClick={() => void handleStatusChange('closed')}
                    className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-700 hover:bg-cream-200 disabled:opacity-50 dark:border-navy-700 dark:text-cream-300"
                  >
                    Close Listing
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Owner-only: Who Revealed Contact */}
      {isOwner && (
        <section className="rounded-3xl border border-cream-300/80 bg-cream-50/90 p-5 space-y-3 dark:border-navy-800 dark:bg-navy-900/70">
          <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            Contact Views ({reveals.length})
          </h2>
          {reveals.length === 0 ? (
            <p className="text-xs text-navy-600/80 dark:text-cream-300/65">
              No student has revealed your contact details yet.
            </p>
          ) : (
            <ul className="divide-y divide-cream-200 dark:divide-navy-800">
              {reveals.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <span className="font-bold text-navy-900 dark:text-cream-100">
                    {r.viewer_name || 'RVCE Student'}{' '}
                    <span className="font-normal text-navy-600 dark:text-cream-300/70">
                      {[r.viewer_department, r.viewer_year ? `Year ${r.viewer_year}` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="text-navy-500 dark:text-cream-400">
                    {new Date(r.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setShowReportModal(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900">
            <div className="flex items-center justify-between pb-3 border-b border-cream-200 dark:border-navy-800">
              <h3 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                Report Listing
              </h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="rounded-xl p-1 text-navy-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={reportForm.handleSubmit(handleReportSubmit)}
              className="mt-4 space-y-4"
            >
              <textarea
                rows={3}
                placeholder="Explain why this listing should be reviewed..."
                {...reportForm.register('reason')}
                className="w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
              {reportForm.formState.errors.reason && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {reportForm.formState.errors.reason.message}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportForm.formState.isSubmitting || reportContent.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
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

      {isOwner && isActive && (
        <PostListingModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          userId={user.id}
          editingListing={listing}
        />
      )}

      <ShowContactModal
        listing={showContact ? listing : null}
        onClose={() => setShowContact(false)}
      />
    </div>
  );
};
