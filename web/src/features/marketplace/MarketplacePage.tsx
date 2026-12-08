import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  ShoppingBag,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useSession } from '../auth/AuthContext';
import {
  useCleanupExpiredListingImages,
  useExpireStaleMarketPosts,
  useListingsBrowse,
  useMyOffers,
  useRenewListing,
  useUpdateListingStatus,
  useUpdateWantedStatus,
  useWantedBrowse,
  useWithdrawOffer,
} from './api';
import { PostListingModal } from './components/PostListingModal';
import { PostWantedModal } from './components/PostWantedModal';
import { SafetyNotice } from './components/SafetyNotice';
import { ShowContactModal } from './components/ShowContactModal';
import {
  LISTING_CONDITION_LABELS,
  LISTING_KIND_LABELS,
  LISTING_KINDS,
  MARKET_CATEGORIES,
  MARKET_CATEGORY_LABELS,
  OFFER_TYPE_LABELS,
  WANTED_ACCEPT_LABELS,
  type ListingKind,
  type MarketCategory,
} from './schemas';
import type {
  ListingItem,
  ListingSort,
  MarketTab,
  WantedItem,
  WantedSort,
} from './types';

const TAB_OPTIONS: { id: MarketTab; label: string }[] = [
  { id: 'buy_sell', label: 'Buy/Sell Board' },
  { id: 'wanted', label: 'Wanted' },
  { id: 'my_posts', label: 'My Posts' },
  { id: 'my_offers', label: 'My Offers' },
];

function formatPriceBadge(listing: ListingItem): string {
  if (listing.kind === 'free') return 'Free';
  if (listing.kind === 'rent') {
    return listing.rent_price !== null ? `₹${listing.rent_price}/day` : 'For Rent';
  }
  return listing.selling_price !== null ? `₹${listing.selling_price}` : 'For Sale';
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    open: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    sold: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
    fulfilled: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
    closed: 'bg-cream-200 text-navy-700 dark:bg-navy-800 dark:text-cream-300',
    expired: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  };
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
        map[status] ?? map.closed
      }`}
    >
      {status}
    </span>
  );
}

export const MarketplacePage: React.FC = () => {
  const { user } = useSession();
  const navigate = useNavigate();

  const [tab, setTab] = useState<MarketTab>('buy_sell');
  const [kindFilter, setKindFilter] = useState<ListingKind | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<MarketCategory | 'all'>('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [listingSort, setListingSort] = useState<ListingSort>('newest');
  const [wantedSort, setWantedSort] = useState<WantedSort>('urgent');

  const [isPostListingOpen, setIsPostListingOpen] = useState(false);
  const [isPostWantedOpen, setIsPostWantedOpen] = useState(false);
  const [contactListing, setContactListing] = useState<ListingItem | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const listingsSentinelRef = useRef<HTMLDivElement | null>(null);
  const wantedSentinelRef = useRef<HTMLDivElement | null>(null);
  const cleanedExpiredRef = useRef<Set<string>>(new Set());

  const expireMutation = useExpireStaleMarketPosts();
  const cleanupExpiredImages = useCleanupExpiredListingImages();
  const updateListingStatus = useUpdateListingStatus();
  const renewListing = useRenewListing();
  const updateWantedStatus = useUpdateWantedStatus();
  const withdrawOffer = useWithdrawOffer();

  // Lazy expiry on mount
  useEffect(() => {
    if (!user) return;
    expireMutation.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const browseListingsQuery = useListingsBrowse({
    kind: kindFilter,
    category: categoryFilter,
    minPrice,
    maxPrice,
    search: debouncedSearch,
    sort: listingSort,
  });

  const browseWantedQuery = useWantedBrowse({
    category: categoryFilter,
    urgentOnly,
    search: debouncedSearch,
    sort: wantedSort,
  });

  const myListingsQuery = useListingsBrowse({
    kind: 'all',
    category: 'all',
    minPrice: '',
    maxPrice: '',
    search: '',
    sort: 'newest',
    ownerId: user?.id ?? '__none__',
  });

  const myWantedQuery = useWantedBrowse({
    category: 'all',
    urgentOnly: false,
    search: '',
    sort: 'newest',
    ownerId: user?.id ?? '__none__',
  });

  const myOffersQuery = useMyOffers(user?.id);

  const listingItems = useMemo<ListingItem[]>(() => {
    const seen = new Set<string>();
    const merged: ListingItem[] = [];
    for (const p of browseListingsQuery.data?.pages ?? []) {
      for (const item of p.items) {
        if (!item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [browseListingsQuery.data?.pages]);

  const wantedItems = useMemo<WantedItem[]>(() => {
    const seen = new Set<string>();
    const merged: WantedItem[] = [];
    for (const p of browseWantedQuery.data?.pages ?? []) {
      for (const item of p.items) {
        if (!item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [browseWantedQuery.data?.pages]);

  const myListings = useMemo<ListingItem[]>(() => {
    const seen = new Set<string>();
    const merged: ListingItem[] = [];
    for (const p of myListingsQuery.data?.pages ?? []) {
      for (const item of p.items) {
        if (!item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [myListingsQuery.data?.pages]);

  const myWanted = useMemo<WantedItem[]>(() => {
    const seen = new Set<string>();
    const merged: WantedItem[] = [];
    for (const p of myWantedQuery.data?.pages ?? []) {
      for (const item of p.items) {
        if (!item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [myWantedQuery.data?.pages]);

  // Clean up storage images for owner's expired listings when My Posts is opened
  useEffect(() => {
    if (tab !== 'my_posts' || myListings.length === 0) return;
    const toClean = myListings
      .filter(
        (l) =>
          l.status === 'expired' &&
          l.images.length > 0 &&
          !cleanedExpiredRef.current.has(l.id)
      )
      .map((l) => l.id);

    if (toClean.length > 0) {
      toClean.forEach((id) => cleanedExpiredRef.current.add(id));
      cleanupExpiredImages.mutate(toClean);
    }
  }, [tab, myListings, cleanupExpiredImages]);

  // Infinite scroll for Buy/Sell Board
  useEffect(() => {
    const el = listingsSentinelRef.current;
    if (
      tab !== 'buy_sell' ||
      !el ||
      !browseListingsQuery.hasNextPage ||
      browseListingsQuery.isFetchingNextPage
    ) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void browseListingsQuery.fetchNextPage();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    tab,
    browseListingsQuery.hasNextPage,
    browseListingsQuery.isFetchingNextPage,
    browseListingsQuery.fetchNextPage,
    listingItems.length,
  ]);

  // Infinite scroll for Wanted Board
  useEffect(() => {
    const el = wantedSentinelRef.current;
    if (
      tab !== 'wanted' ||
      !el ||
      !browseWantedQuery.hasNextPage ||
      browseWantedQuery.isFetchingNextPage
    ) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void browseWantedQuery.fetchNextPage();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    tab,
    browseWantedQuery.hasNextPage,
    browseWantedQuery.isFetchingNextPage,
    browseWantedQuery.fetchNextPage,
    wantedItems.length,
  ]);

  const hasFilters =
    kindFilter !== 'all' ||
    categoryFilter !== 'all' ||
    minPrice !== '' ||
    maxPrice !== '' ||
    urgentOnly ||
    debouncedSearch !== '';

  const resetFilters = () => {
    setKindFilter('all');
    setCategoryFilter('all');
    setMinPrice('');
    setMaxPrice('');
    setUrgentOnly(false);
    setSearchInput('');
    setDebouncedSearch('');
  };

  const handleRenew = async (listingId: string) => {
    setActionBanner(null);
    try {
      await renewListing.mutateAsync({ listingId });
      setActionBanner({
        type: 'success',
        text: 'Listing extended by 30 days.',
      });
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not renew listing.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 dark:text-cream-100">
            Campus Marketplace
          </h1>
          <p className="mt-1 text-sm text-navy-600/85 dark:text-cream-300/70">
            Buy, sell, rent, borrow, or post what you need across RVCE.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsPostWantedOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-cream-300 bg-cream-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-navy-900 hover:border-coral-500 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100 transition"
          >
            <Plus className="h-4 w-4 text-coral-500" />
            Post a Request
          </button>
          <button
            type="button"
            onClick={() => setIsPostListingOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-coral-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-coral-600 transition"
          >
            <Plus className="h-4 w-4" />
            Post an Item
          </button>
        </div>
      </div>

      <SafetyNotice />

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

      {/* Tabs + Sort */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-cream-300/80 pb-3 dark:border-navy-800">
        <div className="flex flex-wrap gap-2">
          {TAB_OPTIONS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-navy-900 text-cream-100 dark:bg-coral-500 dark:text-navy-950'
                    : 'bg-cream-200/70 text-navy-700 hover:bg-cream-300/70 dark:bg-navy-850 dark:text-cream-300 dark:hover:bg-navy-800'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {(tab === 'buy_sell' || tab === 'wanted') && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60">
              Sort
            </span>
            {tab === 'buy_sell' ? (
              <select
                value={listingSort}
                onChange={(e) => setListingSort(e.target.value as ListingSort)}
                className="rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-xs font-semibold text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            ) : (
              <select
                value={wantedSort}
                onChange={(e) => setWantedSort(e.target.value as WantedSort)}
                className="rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-xs font-semibold text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-900 dark:text-cream-100"
              >
                <option value="urgent">Urgent First</option>
                <option value="newest">Newest</option>
                <option value="budget_desc">Highest Budget</option>
              </select>
            )}
          </div>
        )}
      </div>

      {/* Filters Bar for Browse Tabs */}
      {(tab === 'buy_sell' || tab === 'wanted') && (
        <div className="space-y-3 rounded-2xl border border-cream-300/80 bg-cream-50/90 p-4 dark:border-navy-800 dark:bg-navy-900/70">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-500/70 dark:text-cream-400/60" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, description, or pickup spot..."
                className="w-full rounded-xl border border-cream-300 bg-cream-100/60 py-2 pl-10 pr-3.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as MarketCategory | 'all')
                }
                className="w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              >
                <option value="all">All Categories</option>
                {MARKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {MARKET_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            {tab === 'buy_sell' ? (
              <div className="md:col-span-4 flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="Min ₹"
                  className="w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Max ₹"
                  className="w-full rounded-xl border border-cream-300 bg-cream-100/60 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-xl border border-cream-300 p-2 text-navy-700 hover:bg-cream-200 dark:border-navy-700 dark:text-cream-300"
                    title="Reset filters"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="md:col-span-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUrgentOnly((v) => !v)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    urgentOnly
                      ? 'border-red-400 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300'
                      : 'border-cream-300 bg-cream-100/60 text-navy-800 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5 text-coral-500" />
                  Urgent Only
                </button>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-xl border border-cream-300 p-2 text-navy-700 hover:bg-cream-200 dark:border-navy-700 dark:text-cream-300"
                    title="Reset filters"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {tab === 'buy_sell' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-navy-600/70 dark:text-cream-300/60">
                <Tag className="h-3 w-3" />
                Type:
              </span>
              <button
                type="button"
                onClick={() => setKindFilter('all')}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  kindFilter === 'all'
                    ? 'bg-coral-500 text-white'
                    : 'bg-cream-200/70 text-navy-700 dark:bg-navy-850 dark:text-cream-300'
                }`}
              >
                All
              </button>
              {LISTING_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    kindFilter === k
                      ? 'bg-coral-500 text-white'
                      : 'bg-cream-200/70 text-navy-700 dark:bg-navy-850 dark:text-cream-300'
                  }`}
                >
                  {LISTING_KIND_LABELS[k]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: BUY/SELL BOARD */}
      {tab === 'buy_sell' && (
        <>
          {browseListingsQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-72 animate-pulse rounded-3xl border border-cream-300/70 bg-cream-100/70 dark:border-navy-800 dark:bg-navy-900/60"
                />
              ))}
            </div>
          ) : browseListingsQuery.isError ? (
            <div className="rounded-3xl border border-red-300 bg-red-50 p-6 text-center dark:border-red-500/40 dark:bg-red-500/10">
              <AlertTriangle className="mx-auto h-8 w-8 text-red-500" />
              <p className="mt-2 text-sm font-bold text-red-800 dark:text-red-300">
                Failed to load listings
              </p>
              <p className="mt-1 text-xs text-red-700/90 dark:text-red-300/80">
                {browseListingsQuery.error.message}
              </p>
              <button
                type="button"
                onClick={() => void browseListingsQuery.refetch()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : listingItems.length === 0 ? (
            <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-10 text-center dark:border-navy-800 dark:bg-navy-900/60">
              <ShoppingBag className="mx-auto h-10 w-10 text-coral-500" />
              <h3 className="mt-3 font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                No active listings found
              </h3>
              <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/65">
                {hasFilters
                  ? 'Try clearing filters or broadening your price range.'
                  : 'Be the first to list an item for fellow RVCE students.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {listingItems.map((item) => {
                const isOwn = user?.id === item.owner_id;
                return (
                  <article
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-3xl border border-cream-300/80 bg-cream-50/95 shadow-soft-sm transition hover:border-coral-400/70 dark:border-navy-800 dark:bg-navy-900/75"
                  >
                    <Link
                      to={`/marketplace/listings/${item.id}`}
                      className="block relative aspect-[16/10] bg-cream-200/60 dark:bg-navy-850 overflow-hidden"
                    >
                      {item.firstImageUrl ? (
                        <img
                          src={item.firstImageUrl}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-navy-400 dark:text-cream-400/40">
                          <ShoppingBag className="h-9 w-9" />
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-navy-900/80 px-2.5 py-0.5 text-[11px] font-bold text-cream-100 backdrop-blur-sm">
                        {LISTING_KIND_LABELS[item.kind]}
                      </span>
                      <span className="absolute right-3 bottom-3 rounded-xl bg-coral-500 px-3 py-1 text-xs font-extrabold text-white shadow-sm">
                        {formatPriceBadge(item)}
                      </span>
                    </Link>

                    <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-navy-600/80 dark:text-cream-300/65">
                          <span>{MARKET_CATEGORY_LABELS[item.category]}</span>
                          <span>&middot;</span>
                          <span>{LISTING_CONDITION_LABELS[item.condition]}</span>
                        </div>

                        <Link
                          to={`/marketplace/listings/${item.id}`}
                          className="block font-serif text-base font-bold text-navy-900 hover:text-coral-600 dark:text-cream-100 dark:hover:text-coral-400 line-clamp-1"
                        >
                          {item.title}
                        </Link>

                        <p className="line-clamp-2 text-xs text-navy-700/80 dark:text-cream-200/75">
                          {item.description}
                        </p>
                      </div>

                      <div className="space-y-2.5 border-t border-cream-200/80 pt-3 dark:border-navy-800">
                        <div className="flex items-center justify-between text-[11px] text-navy-600/80 dark:text-cream-300/65">
                          <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                            <MapPin className="h-3 w-3 shrink-0 text-coral-500" />
                            <span className="truncate">{item.pickup_location}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <UserIcon className="h-3 w-3" />
                            {item.owner_name || 'RVCE Student'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            to={`/marketplace/listings/${item.id}`}
                            className="flex-1 text-center rounded-xl border border-cream-300 px-3 py-1.5 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:text-cream-200"
                          >
                            Details
                          </Link>
                          {!isOwn && (
                            <button
                              type="button"
                              onClick={() => setContactListing(item)}
                              className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-bold text-cream-100 hover:bg-navy-800 dark:bg-coral-500 dark:text-navy-950 dark:hover:bg-coral-400"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Show Contact
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div ref={listingsSentinelRef} className="flex justify-center py-4">
            {browseListingsQuery.isFetchingNextPage && (
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-navy-600 dark:text-cream-300">
                <Loader2 className="h-4 w-4 animate-spin text-coral-500" />
                Loading more listings...
              </span>
            )}
          </div>
        </>
      )}

      {/* TAB 2: WANTED BOARD */}
      {tab === 'wanted' && (
        <>
          {browseWantedQuery.isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-36 animate-pulse rounded-3xl border border-cream-300/70 bg-cream-100/70 dark:border-navy-800 dark:bg-navy-900/60"
                />
              ))}
            </div>
          ) : browseWantedQuery.isError ? (
            <div className="rounded-3xl border border-red-300 bg-red-50 p-6 text-center dark:border-red-500/40 dark:bg-red-500/10">
              <AlertTriangle className="mx-auto h-8 w-8 text-red-500" />
              <p className="mt-2 text-sm font-bold text-red-800 dark:text-red-300">
                Failed to load wanted requests
              </p>
              <button
                type="button"
                onClick={() => void browseWantedQuery.refetch()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : wantedItems.length === 0 ? (
            <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-10 text-center dark:border-navy-800 dark:bg-navy-900/60">
              <MessageSquare className="mx-auto h-10 w-10 text-coral-500" />
              <h3 className="mt-3 font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                No open wanted requests
              </h3>
              <p className="mt-1 text-xs text-navy-600/80 dark:text-cream-300/65">
                Post a request if you need books, lab gear, or components soon.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {wantedItems.map((w) => (
                <article
                  key={w.id}
                  className="rounded-3xl border border-cream-300/80 bg-cream-50/95 p-5 shadow-soft-sm transition hover:border-coral-400/70 dark:border-navy-800 dark:bg-navy-900/75"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {w.urgent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700 dark:bg-red-500/20 dark:text-red-300">
                          <Flame className="h-3 w-3" />
                          Urgent
                        </span>
                      )}
                      <span className="rounded-full bg-navy-900/10 px-2.5 py-0.5 text-[11px] font-bold text-navy-800 dark:bg-cream-100/10 dark:text-cream-200">
                        {MARKET_CATEGORY_LABELS[w.category]}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-navy-600/80 dark:text-cream-300/70">
                        <Clock className="h-3 w-3" />
                        Needed by {w.needed_by}
                      </span>
                    </div>

                    {w.budget !== null && (
                      <span className="rounded-xl bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                        Budget up to ₹{w.budget}
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/marketplace/wanted/${w.id}`}
                    className="mt-2.5 block font-serif text-lg font-bold text-navy-900 hover:text-coral-600 dark:text-cream-100 dark:hover:text-coral-400"
                  >
                    {w.title}
                  </Link>

                  <p className="mt-1 line-clamp-2 text-xs sm:text-sm text-navy-700/85 dark:text-cream-200/75">
                    {w.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-cream-200/80 pt-3 text-xs dark:border-navy-800">
                    <div className="flex flex-wrap items-center gap-2 text-navy-600/80 dark:text-cream-300/70">
                      <span className="font-semibold text-navy-800 dark:text-cream-200">
                        {w.owner_name || 'RVCE Student'}
                      </span>
                      <span>&middot; Open to:</span>
                      {w.accepts.map((a) => (
                        <span
                          key={a}
                          className="rounded-lg bg-cream-200/80 px-2 py-0.5 text-[11px] font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200"
                        >
                          {WANTED_ACCEPT_LABELS[a]}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-semibold text-navy-600 dark:text-cream-300">
                        {w.offer_count} {w.offer_count === 1 ? 'offer' : 'offers'}
                      </span>
                      <Link
                        to={`/marketplace/wanted/${w.id}`}
                        className="rounded-xl bg-coral-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-coral-600"
                      >
                        {w.owner_id === user?.id
                          ? 'View Offers'
                          : w.has_my_offer
                            ? 'Offered'
                            : 'I have this'}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div ref={wantedSentinelRef} className="flex justify-center py-4">
            {browseWantedQuery.isFetchingNextPage && (
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-navy-600 dark:text-cream-300">
                <Loader2 className="h-4 w-4 animate-spin text-coral-500" />
                Loading more requests...
              </span>
            )}
          </div>
        </>
      )}

      {/* TAB 3: MY POSTS */}
      {tab === 'my_posts' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
              My Listings ({myListings.length})
            </h2>
            {myListingsQuery.isLoading ? (
              <div className="h-28 animate-pulse rounded-2xl bg-cream-100 dark:bg-navy-900/60" />
            ) : myListings.length === 0 ? (
              <p className="rounded-2xl border border-cream-300/80 bg-cream-50 p-5 text-xs text-navy-600/80 dark:border-navy-800 dark:bg-navy-900/60 dark:text-cream-300/65">
                You haven&apos;t posted any items yet.
              </p>
            ) : (
              <div className="space-y-3">
                {myListings.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-cream-300/80 bg-cream-50 p-4 dark:border-navy-800 dark:bg-navy-900/70"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill status={l.status} />
                        <span className="text-xs font-bold text-coral-600 dark:text-coral-400">
                          {formatPriceBadge(l)}
                        </span>
                        <span className="text-[11px] text-navy-600/75 dark:text-cream-300/60">
                          &middot; {l.reveal_count} contact{' '}
                          {l.reveal_count === 1 ? 'reveal' : 'reveals'}
                        </span>
                      </div>
                      <Link
                        to={`/marketplace/listings/${l.id}`}
                        className="block truncate font-serif text-base font-bold text-navy-900 hover:text-coral-600 dark:text-cream-100"
                      >
                        {l.title}
                      </Link>
                      <p className="text-[11px] text-navy-600/75 dark:text-cream-300/60">
                        Expires {new Date(l.expires_at).toLocaleDateString()} &middot; Renewals used:{' '}
                        {l.renewal_count}/2
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={`/marketplace/listings/${l.id}`}
                        className="rounded-xl border border-cream-300 px-3 py-1.5 text-xs font-bold text-navy-800 dark:border-navy-700 dark:text-cream-200"
                      >
                        Open
                      </Link>
                      {l.status === 'active' && (
                        <>
                          {l.renewal_count < 2 && (
                            <button
                              type="button"
                              disabled={renewListing.isPending}
                              onClick={() => void handleRenew(l.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-cream-300 px-3 py-1.5 text-xs font-bold text-navy-800 hover:border-coral-400 disabled:opacity-50 dark:border-navy-700 dark:text-cream-200"
                            >
                              <RotateCw className="h-3 w-3" />
                              Renew +30d
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={updateListingStatus.isPending}
                            onClick={() =>
                              void updateListingStatus.mutateAsync({
                                listingId: l.id,
                                status: 'sold',
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Mark Sold
                          </button>
                          <button
                            type="button"
                            disabled={updateListingStatus.isPending}
                            onClick={() =>
                              void updateListingStatus.mutateAsync({
                                listingId: l.id,
                                status: 'closed',
                              })
                            }
                            className="rounded-xl border border-cream-300 px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-cream-200 disabled:opacity-50 dark:border-navy-700 dark:text-cream-300"
                          >
                            Close
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
              My Wanted Requests ({myWanted.length})
            </h2>
            {myWantedQuery.isLoading ? (
              <div className="h-28 animate-pulse rounded-2xl bg-cream-100 dark:bg-navy-900/60" />
            ) : myWanted.length === 0 ? (
              <p className="rounded-2xl border border-cream-300/80 bg-cream-50 p-5 text-xs text-navy-600/80 dark:border-navy-800 dark:bg-navy-900/60 dark:text-cream-300/65">
                You haven&apos;t posted any wanted requests yet.
              </p>
            ) : (
              <div className="space-y-3">
                {myWanted.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-cream-300/80 bg-cream-50 p-4 dark:border-navy-800 dark:bg-navy-900/70"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill status={w.status} />
                        <span className="text-[11px] font-semibold text-navy-600 dark:text-cream-300">
                          {w.offer_count} {w.offer_count === 1 ? 'offer' : 'offers'} &middot; Needed by{' '}
                          {w.needed_by}
                        </span>
                      </div>
                      <Link
                        to={`/marketplace/wanted/${w.id}`}
                        className="block truncate font-serif text-base font-bold text-navy-900 hover:text-coral-600 dark:text-cream-100"
                      >
                        {w.title}
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={`/marketplace/wanted/${w.id}`}
                        className="rounded-xl border border-cream-300 px-3 py-1.5 text-xs font-bold text-navy-800 dark:border-navy-700 dark:text-cream-200"
                      >
                        View Offers
                      </Link>
                      {w.status === 'open' && (
                        <>
                          <button
                            type="button"
                            disabled={updateWantedStatus.isPending}
                            onClick={() =>
                              void updateWantedStatus.mutateAsync({
                                wantedId: w.id,
                                status: 'fulfilled',
                              })
                            }
                            className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Fulfilled
                          </button>
                          <button
                            type="button"
                            disabled={updateWantedStatus.isPending}
                            onClick={() =>
                              void updateWantedStatus.mutateAsync({
                                wantedId: w.id,
                                status: 'closed',
                              })
                            }
                            className="rounded-xl border border-cream-300 px-3 py-1.5 text-xs font-bold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                          >
                            Close
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: MY OFFERS */}
      {tab === 'my_offers' && (
        <div className="space-y-3">
          <h2 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
            My Active Offers
          </h2>
          {myOffersQuery.isLoading ? (
            <div className="h-28 animate-pulse rounded-2xl bg-cream-100 dark:bg-navy-900/60" />
          ) : (myOffersQuery.data ?? []).length === 0 ? (
            <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-8 text-center text-xs text-navy-600/80 dark:border-navy-800 dark:bg-navy-900/60 dark:text-cream-300/65">
              You haven&apos;t sent any active offers on Wanted posts yet.
            </div>
          ) : (
            (myOffersQuery.data ?? []).map((o) => (
              <div
                key={o.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-cream-300/80 bg-cream-50 p-4 dark:border-navy-800 dark:bg-navy-900/70"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={o.wanted_status} />
                    <span className="rounded-full bg-coral-500/15 px-2.5 py-0.5 text-[11px] font-bold text-coral-600 dark:text-coral-300">
                      {OFFER_TYPE_LABELS[o.offer_type]}
                      {o.price !== null ? ` · ₹${o.price}` : ''}
                    </span>
                  </div>
                  <Link
                    to={`/marketplace/wanted/${o.wanted_id}`}
                    className="block truncate font-serif text-base font-bold text-navy-900 hover:text-coral-600 dark:text-cream-100"
                  >
                    {o.wanted_title}
                  </Link>
                  {o.message && (
                    <p className="text-xs text-navy-700/80 dark:text-cream-300/75 line-clamp-1">
                      &ldquo;{o.message}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/marketplace/wanted/${o.wanted_id}`}
                    className="rounded-xl border border-cream-300 px-3 py-1.5 text-xs font-bold text-navy-800 dark:border-navy-700 dark:text-cream-200"
                  >
                    Open Request
                  </Link>
                  <button
                    type="button"
                    disabled={withdrawOffer.isPending}
                    onClick={() =>
                      void withdrawOffer.mutateAsync({
                        offerId: o.id,
                        wantedId: o.wanted_id,
                      })
                    }
                    className="rounded-xl border border-red-300 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-500/40 dark:text-red-300"
                  >
                    Withdraw
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {user && (
        <>
          <PostListingModal
            isOpen={isPostListingOpen}
            onClose={() => setIsPostListingOpen(false)}
            userId={user.id}
            onCreated={(id) => navigate(`/marketplace/listings/${id}`)}
          />
          <PostWantedModal
            isOpen={isPostWantedOpen}
            onClose={() => setIsPostWantedOpen(false)}
            userId={user.id}
            onCreated={(id) => navigate(`/marketplace/wanted/${id}`)}
          />
        </>
      )}

      <ShowContactModal
        listing={contactListing}
        onClose={() => setContactListing(null)}
      />
    </div>
  );
};
