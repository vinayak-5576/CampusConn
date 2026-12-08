import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Copy,
  Flag,
  Flame,
  Loader2,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  Send,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useSession } from '../auth/AuthContext';
import {
  useCreateOffer,
  useReportMarketContent,
  useUpdateWantedStatus,
  useWantedDetail,
  useWithdrawOffer,
} from './api';
import { PostWantedModal } from './components/PostWantedModal';
import { SafetyNotice } from './components/SafetyNotice';
import {
  CONTACT_METHOD_LABELS,
  CONTACT_METHODS,
  MARKET_CATEGORY_LABELS,
  OFFER_TYPE_LABELS,
  OFFER_TYPES,
  offerFormSchema,
  reportMarketSchema,
  WANTED_ACCEPT_LABELS,
  type ContactMethod,
  type OfferFormValues,
  type OfferType,
  type ReportMarketValues,
} from './schemas';

export const WantedDetailPage: React.FC = () => {
  const { wantedId } = useParams<{ wantedId: string }>();
  const { user } = useSession();

  const detailQuery = useWantedDetail(wantedId, user?.id);
  const updateStatus = useUpdateWantedStatus();
  const createOffer = useCreateOffer();
  const withdrawOffer = useWithdrawOffer();
  const reportContent = useReportMarketContent();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'wanted' | 'offer';
    targetId: string;
  } | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const offerForm = useForm<OfferFormValues>({
    resolver: zodResolver(offerFormSchema),
    defaultValues: {
      offer_type: 'sell',
      price: '',
      message: '',
      contact_methods: ['phone'],
    },
  });

  const reportForm = useForm<ReportMarketValues>({
    resolver: zodResolver(reportMarketSchema),
    defaultValues: { reason: '' },
  });

  const selectedOfferType = offerForm.watch('offer_type');
  const selectedOfferMethods = offerForm.watch('contact_methods');

  const toggleOfferMethod = (m: ContactMethod) => {
    const next = selectedOfferMethods.includes(m)
      ? selectedOfferMethods.filter((x) => x !== m)
      : [...selectedOfferMethods, m];
    offerForm.setValue('contact_methods', next, { shouldValidate: true });
  };

  const handleCopy = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleOfferSubmit = async (values: OfferFormValues) => {
    if (!wantedId) return;
    setBanner(null);
    const parsedPrice =
      values.offer_type === 'free' || !values.price || values.price.trim() === ''
        ? null
        : Number(values.price);
    try {
      await createOffer.mutateAsync({
        wantedId,
        offer_type: values.offer_type,
        price: parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null,
        message: values.message ?? '',
        contact_methods: values.contact_methods,
      });
      offerForm.reset();
      setBanner({
        type: 'success',
        text: 'Your offer was sent to the post owner.',
      });
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit offer.',
      });
    }
  };

  const handleReportSubmit = async (values: ReportMarketValues) => {
    if (!reportTarget) return;
    setBanner(null);
    try {
      await reportContent.mutateAsync({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        reason: values.reason,
      });
      setReportTarget(null);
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
        <div className="h-56 animate-pulse rounded-3xl bg-cream-100 dark:bg-navy-900/70" />
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <div className="mx-auto max-w-4xl rounded-3xl border border-red-300 bg-red-50 p-8 text-center dark:border-red-500/40 dark:bg-red-500/10">
        <AlertTriangle className="mx-auto h-8 w-8 text-red-500" />
        <p className="mt-2 text-sm font-bold text-red-800 dark:text-red-300">
          Failed to load wanted request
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
          Wanted request not found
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

  const { wanted, incomingOffers, myActiveOffer } = detail;
  const isOwner = user.id === wanted.owner_id;
  const isOpen = wanted.status === 'open';

  const allowedOfferTypes: OfferType[] = OFFER_TYPES.filter((t) =>
    t === 'sell' ? wanted.accepts.includes('buy') : wanted.accepts.includes(t)
  );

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
            onClick={() =>
              setReportTarget({ targetType: 'wanted', targetId: wanted.id })
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-navy-500 hover:text-coral-600 dark:text-cream-400"
          >
            <Flag className="h-3.5 w-3.5" />
            Report Request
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

      {/* Wanted Post Card */}
      <div className="rounded-3xl border border-cream-300/80 bg-cream-50/95 p-6 space-y-5 dark:border-navy-800 dark:bg-navy-900/75">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                isOpen
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'bg-cream-200 text-navy-700 dark:bg-navy-800 dark:text-cream-300'
              }`}
            >
              {wanted.status}
            </span>
            {wanted.urgent && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700 dark:bg-red-500/20 dark:text-red-300">
                <Flame className="h-3.5 w-3.5" />
                Urgent
              </span>
            )}
            <span className="rounded-full bg-navy-900/10 px-2.5 py-0.5 text-xs font-bold text-navy-800 dark:bg-cream-100/10 dark:text-cream-200">
              {MARKET_CATEGORY_LABELS[wanted.category]}
            </span>
          </div>

          {wanted.budget !== null && (
            <span className="rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
              Max Budget: ₹{wanted.budget}
            </span>
          )}
        </div>

        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 dark:text-cream-100">
          {wanted.title}
        </h1>

        <p className="whitespace-pre-wrap text-sm leading-relaxed text-navy-800 dark:text-cream-200">
          {wanted.description}
        </p>

        {wanted.reason && (
          <p className="text-xs text-navy-600 dark:text-cream-300/75">
            <span className="font-bold uppercase tracking-wider">Reason: </span>
            {wanted.reason}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4 border-t border-cream-200 pt-3 text-xs text-navy-600/80 dark:border-navy-800 dark:text-cream-300/70">
          <span className="inline-flex items-center gap-1 font-semibold text-navy-900 dark:text-cream-100">
            <UserIcon className="h-3.5 w-3.5 text-coral-500" />
            {wanted.owner_name || 'RVCE Student'}
            {wanted.owner_department ? ` · ${wanted.owner_department}` : ''}
            {wanted.owner_year ? ` Y${wanted.owner_year}` : ''}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-coral-500" />
            Needed by {wanted.needed_by}
          </span>
          <span>
            Open to:{' '}
            <strong>
              {wanted.accepts.map((a) => WANTED_ACCEPT_LABELS[a]).join(', ')}
            </strong>
          </span>
        </div>

        {isOwner && isOpen && (
          <div className="flex flex-wrap items-center gap-2.5 border-t border-cream-200 pt-4 dark:border-navy-800">
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-800 dark:border-navy-700 dark:text-cream-200"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              disabled={updateStatus.isPending}
              onClick={() =>
                void updateStatus.mutateAsync({
                  wantedId: wanted.id,
                  status: 'fulfilled',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Fulfilled
            </button>
            <button
              type="button"
              disabled={updateStatus.isPending}
              onClick={() =>
                void updateStatus.mutateAsync({
                  wantedId: wanted.id,
                  status: 'closed',
                })
              }
              className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-700 dark:border-navy-700 dark:text-cream-300"
            >
              Close Request
            </button>
          </div>
        )}
      </div>

      {/* Responder Section: Existing Offer or "I have this" Form */}
      {!isOwner && isOpen && (
        <section className="rounded-3xl border border-cream-300/80 bg-cream-50/95 p-6 space-y-4 dark:border-navy-800 dark:bg-navy-900/75">
          {myActiveOffer ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                  Your Active Offer
                </h2>
                <button
                  type="button"
                  disabled={withdrawOffer.isPending}
                  onClick={() =>
                    void withdrawOffer.mutateAsync({
                      offerId: myActiveOffer.id,
                      wantedId: wanted.id,
                    })
                  }
                  className="rounded-xl border border-red-300 px-3.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-500/40 dark:text-red-300"
                >
                  Withdraw Offer
                </button>
              </div>
              <p className="text-xs font-semibold text-coral-600 dark:text-coral-400">
                {OFFER_TYPE_LABELS[myActiveOffer.offer_type]}
                {myActiveOffer.price !== null ? ` · ₹${myActiveOffer.price}` : ''}
              </p>
              {myActiveOffer.message && (
                <p className="text-sm text-navy-800 dark:text-cream-200">
                  {myActiveOffer.message}
                </p>
              )}
              <p className="text-xs text-navy-600/80 dark:text-cream-300/70">
                Shared contact methods:{' '}
                {myActiveOffer.contact_methods
                  .map((m) => CONTACT_METHOD_LABELS[m])
                  .join(', ')}
              </p>
            </div>
          ) : (
            <>
              <div>
                <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                  I Have This
                </h2>
                <p className="mt-0.5 text-xs text-navy-600/80 dark:text-cream-300/65">
                  Send an offer to help out. The post owner will see your selected contact methods.
                </p>
              </div>

              <form
                onSubmit={offerForm.handleSubmit(handleOfferSubmit)}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                      Offer Type
                    </label>
                    <select
                      {...offerForm.register('offer_type')}
                      className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                    >
                      {allowedOfferTypes.map((t) => (
                        <option key={t} value={t}>
                          {OFFER_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedOfferType !== 'free' && (
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                        Price (₹, optional)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        step="any"
                        placeholder={
                          selectedOfferType === 'rent' ? 'Per day' : 'Asking price'
                        }
                        {...offerForm.register('price')}
                        className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                      />
                      {offerForm.formState.errors.price && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                          {offerForm.formState.errors.price.message}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                    Message (Optional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Mention condition, availability on campus, etc."
                    {...offerForm.register('message')}
                    className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy-700 dark:text-cream-300">
                    Contact Methods Shared With Post Owner
                  </label>
                  <p className="mt-0.5 text-[11px] text-navy-600/80 dark:text-cream-300/65">
                    The post owner will see only the methods you select here.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-3">
                    {CONTACT_METHODS.map((m) => {
                      const checked = selectedOfferMethods.includes(m);
                      return (
                        <label
                          key={m}
                          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                            checked
                              ? 'border-coral-500 bg-coral-500/10 text-coral-700 dark:text-coral-300'
                              : 'border-cream-300 bg-cream-100/60 text-navy-700 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOfferMethod(m)}
                            className="accent-coral-500"
                          />
                          {CONTACT_METHOD_LABELS[m]}
                        </label>
                      );
                    })}
                  </div>
                  {offerForm.formState.errors.contact_methods && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {offerForm.formState.errors.contact_methods.message}
                    </p>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={offerForm.formState.isSubmitting || createOffer.isPending}
                    className="inline-flex items-center gap-2 rounded-xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-60"
                  >
                    {(offerForm.formState.isSubmitting || createOffer.isPending) ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Send Offer
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}

      {/* Owner-only: Incoming Offers with Revealed Responder Contact */}
      {isOwner && (
        <section className="space-y-3">
          <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            Incoming Offers ({incomingOffers.length})
          </h2>

          {incomingOffers.length === 0 ? (
            <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 text-center text-xs text-navy-600/80 dark:border-navy-800 dark:bg-navy-900/60 dark:text-cream-300/65">
              No offers received yet.
            </div>
          ) : (
            incomingOffers.map((offer) => (
              <div
                key={offer.id}
                className="rounded-2xl border border-cream-300/80 bg-cream-50/95 p-5 space-y-3 dark:border-navy-800 dark:bg-navy-900/75"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-navy-900 dark:text-cream-100">
                      {offer.responder_name || 'RVCE Student'}
                    </span>
                    <span className="text-navy-600/80 dark:text-cream-300/70">
                      {[
                        offer.responder_department,
                        offer.responder_year ? `Year ${offer.responder_year}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-coral-500/15 px-2.5 py-0.5 text-xs font-bold text-coral-600 dark:text-coral-300">
                      {OFFER_TYPE_LABELS[offer.offer_type]}
                      {offer.price !== null ? ` · ₹${offer.price}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({ targetType: 'offer', targetId: offer.id })
                      }
                      className="text-xs font-semibold text-navy-500 hover:text-coral-600"
                      title="Report offer"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {offer.message && (
                  <p className="text-sm text-navy-800 dark:text-cream-200">
                    {offer.message}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {offer.responder_phone && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-cream-300 bg-cream-100 px-3 py-1.5 text-xs dark:border-navy-700 dark:bg-navy-850">
                      <a
                        href={`tel:${offer.responder_phone}`}
                        className="inline-flex items-center gap-1 font-bold text-coral-600 hover:underline dark:text-coral-400"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {offer.responder_phone}
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(`phone-${offer.id}`, offer.responder_phone!)
                        }
                        className="text-navy-600 hover:text-coral-600 dark:text-cream-300"
                      >
                        {copiedKey === `phone-${offer.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  {offer.responder_email && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-cream-300 bg-cream-100 px-3 py-1.5 text-xs dark:border-navy-700 dark:bg-navy-850">
                      <a
                        href={`mailto:${offer.responder_email}`}
                        className="inline-flex items-center gap-1 font-bold text-coral-600 hover:underline dark:text-coral-400"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {offer.responder_email}
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(`email-${offer.id}`, offer.responder_email!)
                        }
                        className="text-navy-600 hover:text-coral-600 dark:text-cream-300"
                      >
                        {copiedKey === `email-${offer.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  {offer.contact_notice && (
                    <p className="text-xs text-navy-600 dark:text-cream-300/75">
                      {offer.contact_notice}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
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
                Report {reportTarget.targetType === 'wanted' ? 'Request' : 'Offer'}
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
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
                placeholder="Describe why this content violates guidelines..."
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
                  onClick={() => setReportTarget(null)}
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

      {isOwner && isOpen && (
        <PostWantedModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          userId={user.id}
          editingWanted={wanted}
        />
      )}
    </div>
  );
};
