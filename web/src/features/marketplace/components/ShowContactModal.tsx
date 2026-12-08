import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  Loader2,
  Mail,
  Phone,
  X,
} from 'lucide-react';
import { useRevealListingContact } from '../api';
import type { ListingItem, RevealedContact } from '../types';
import { SafetyNotice } from './SafetyNotice';

interface ShowContactModalProps {
  listing: ListingItem | null;
  onClose: () => void;
}

export const ShowContactModal: React.FC<ShowContactModalProps> = ({
  listing,
  onClose,
}) => {
  const revealContact = useRevealListingContact();
  const [contact, setContact] = useState<RevealedContact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | null>(null);

  useEffect(() => {
    setContact(null);
    setError(null);
    setCopiedField(null);
  }, [listing?.id]);

  if (!listing) return null;

  const handleConfirmReveal = async () => {
    setError(null);
    try {
      const data = await revealContact.mutateAsync({ listingId: listing.id });
      setContact(data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to reveal contact details.'
      );
    }
  };

  const handleCopy = async (field: 'phone' | 'email', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900">
        <div className="flex items-start justify-between gap-3 border-b border-cream-200 pb-3.5 dark:border-navy-800">
          <div>
            <h3 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
              Seller Contact Details
            </h3>
            <p className="mt-0.5 text-xs text-navy-600/80 dark:text-cream-300/65 truncate max-w-[300px]">
              {listing.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-navy-500 hover:bg-cream-200 dark:text-cream-400 dark:hover:bg-navy-800"
            aria-label="Close contact dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <SafetyNotice compact />

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!contact ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-cream-300/80 bg-cream-100/70 p-4 text-xs text-navy-800 dark:border-navy-700 dark:bg-navy-850/70 dark:text-cream-200">
                <p className="font-semibold">
                  {listing.has_revealed
                    ? 'You already unlocked this contact earlier.'
                    : 'The seller will see you viewed their contact (your name, department, and year).'}
                </p>
                <p className="mt-1 text-navy-600/80 dark:text-cream-300/70">
                  Seller:{' '}
                  <span className="font-bold">
                    {listing.owner_name || 'RVCE Student'}
                  </span>
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-bold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmReveal()}
                  disabled={revealContact.isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-60 transition"
                >
                  {revealContact.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  {listing.has_revealed ? 'View Contact' : 'Confirm & Show Contact'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {contact.notice && (
                <p className="rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-xs text-navy-700 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-300">
                  {contact.notice}
                </p>
              )}

              {contact.phone && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-cream-300 bg-cream-100/80 px-4 py-3 dark:border-navy-700 dark:bg-navy-850">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
                      Phone / WhatsApp
                    </p>
                    <a
                      href={`tel:${contact.phone}`}
                      className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-bold text-coral-600 hover:underline dark:text-coral-400"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {contact.phone}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy('phone', contact.phone!)}
                    className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-cream-50 px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
                  >
                    {copiedField === 'phone' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              )}

              {contact.email && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-cream-300 bg-cream-100/80 px-4 py-3 dark:border-navy-700 dark:bg-navy-850">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-cream-400">
                      RVCE Email
                    </p>
                    <a
                      href={`mailto:${contact.email}`}
                      className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-bold text-coral-600 hover:underline dark:text-coral-400 truncate max-w-[230px]"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{contact.email}</span>
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy('email', contact.email!)}
                    className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-cream-50 px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200 shrink-0"
                  >
                    {copiedField === 'email' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-cream-100 dark:bg-coral-500 dark:text-navy-950"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
