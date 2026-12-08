import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { getSupabaseClient } from '../../lib/supabase';
import type {
  ContactMethod,
  ListingCondition,
  ListingKind,
  MarketCategory,
  OfferType,
  ValidatedMarketImage,
  WantedAccept,
} from './schemas';
import type {
  ListingBrowseViewRow,
  ListingItem,
  ListingRevealViewer,
  ListingRevealsViewRow,
  ListingsFilterParams,
  ListingStatus,
  MyOfferWithWanted,
  OfferForWantedRpcRow,
  OfferWithContact,
  PaginatedMarketPage,
  RevealedContact,
  SimilarListingMatch,
  SimilarListingRpcRow,
  WantedBrowseViewRow,
  WantedFilterParams,
  WantedItem,
  WantedStatus,
} from './types';

export const MARKET_PAGE_SIZE = 20;

export const MARKET_KEYS = {
  all: ['marketplace'] as const,
  listings: (params: ListingsFilterParams) =>
    ['marketplace', 'listings', params] as const,
  wanted: (params: WantedFilterParams) => ['marketplace', 'wanted', params] as const,
  myOffers: (userId: string) => ['marketplace', 'my-offers', userId] as const,
  listingDetail: (id: string) => ['marketplace', 'listing', id] as const,
  wantedDetail: (id: string) => ['marketplace', 'wanted-detail', id] as const,
  similarListings: (title: string, category: string) =>
    ['marketplace', 'similar-listings', title, category] as const,
};

const VALID_CATEGORIES = new Set<string>([
  'books',
  'electronics',
  'lab-equipment',
  'stationery',
  'sports',
  'clothing',
  'other',
]);
const VALID_KINDS = new Set<string>(['sell', 'rent', 'free']);
const VALID_CONDITIONS = new Set<string>(['new', 'good', 'fair', 'worn']);
const VALID_LISTING_STATUS = new Set<string>(['active', 'sold', 'closed', 'expired']);
const VALID_WANTED_STATUS = new Set<string>(['open', 'fulfilled', 'closed', 'expired']);
const VALID_METHODS = new Set<string>(['phone', 'email']);
const VALID_ACCEPTS = new Set<string>(['buy', 'rent', 'free']);
const VALID_OFFER_TYPES = new Set<string>(['sell', 'rent', 'free']);

function sanitizePostgrestLikeToken(raw: string): string {
  return raw
    .replace(/[,()]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCategory(raw: string | null | undefined): MarketCategory {
  return raw && VALID_CATEGORIES.has(raw) ? (raw as MarketCategory) : 'other';
}

function normalizeKind(raw: string | null | undefined): ListingKind {
  return raw && VALID_KINDS.has(raw) ? (raw as ListingKind) : 'sell';
}

function normalizeCondition(raw: string | null | undefined): ListingCondition {
  return raw && VALID_CONDITIONS.has(raw) ? (raw as ListingCondition) : 'good';
}

function normalizeListingStatus(raw: string | null | undefined): ListingStatus {
  return raw && VALID_LISTING_STATUS.has(raw) ? (raw as ListingStatus) : 'active';
}

function normalizeWantedStatus(raw: string | null | undefined): WantedStatus {
  return raw && VALID_WANTED_STATUS.has(raw) ? (raw as WantedStatus) : 'open';
}

function normalizeMethods(raw: string[] | null | undefined): ContactMethod[] {
  return (raw ?? []).filter((m): m is ContactMethod => VALID_METHODS.has(m));
}

function normalizeAccepts(raw: string[] | null | undefined): WantedAccept[] {
  return (raw ?? []).filter((a): a is WantedAccept => VALID_ACCEPTS.has(a));
}

function normalizeOfferType(raw: string | null | undefined): OfferType {
  return raw && VALID_OFFER_TYPES.has(raw) ? (raw as OfferType) : 'sell';
}

function toListingItem(
  row: ListingBrowseViewRow,
  firstImageUrl: string | null = null
): ListingItem {
  return {
    id: row.id ?? '',
    owner_id: row.owner_id ?? '',
    title: row.title ?? 'Item',
    description: row.description ?? '',
    category: normalizeCategory(row.category),
    kind: normalizeKind(row.kind),
    selling_price:
      row.selling_price !== null && row.selling_price !== undefined
        ? Number(row.selling_price)
        : null,
    cost_price:
      row.cost_price !== null && row.cost_price !== undefined
        ? Number(row.cost_price)
        : null,
    rent_price:
      row.rent_price !== null && row.rent_price !== undefined
        ? Number(row.rent_price)
        : null,
    reason: row.reason ?? null,
    condition: normalizeCondition(row.condition),
    pickup_location: row.pickup_location ?? '',
    images: row.images ?? [],
    firstImageUrl,
    contact_methods: normalizeMethods(row.contact_methods),
    status: normalizeListingStatus(row.status),
    renewal_count: Number(row.renewal_count ?? 0),
    created_at: row.created_at ?? new Date().toISOString(),
    updated_at: row.updated_at ?? row.created_at ?? new Date().toISOString(),
    expires_at: row.expires_at ?? new Date().toISOString(),
    owner_name: row.owner_name ?? null,
    owner_department: row.owner_department ?? null,
    owner_year: row.owner_year ?? null,
    owner_avatar_url: row.owner_avatar_url ?? null,
    reveal_count: Number(row.reveal_count ?? 0),
    has_revealed: Boolean(row.has_revealed),
  };
}

function toWantedItem(row: WantedBrowseViewRow): WantedItem {
  return {
    id: row.id ?? '',
    owner_id: row.owner_id ?? '',
    title: row.title ?? 'Wanted item',
    description: row.description ?? '',
    reason: row.reason ?? null,
    category: normalizeCategory(row.category),
    needed_by: row.needed_by ?? new Date().toISOString().slice(0, 10),
    urgent: Boolean(row.urgent),
    accepts: normalizeAccepts(row.accepts),
    budget:
      row.budget !== null && row.budget !== undefined ? Number(row.budget) : null,
    contact_methods: normalizeMethods(row.contact_methods),
    status: normalizeWantedStatus(row.status),
    created_at: row.created_at ?? new Date().toISOString(),
    updated_at: row.updated_at ?? row.created_at ?? new Date().toISOString(),
    expires_at: row.expires_at ?? new Date().toISOString(),
    owner_name: row.owner_name ?? null,
    owner_department: row.owner_department ?? null,
    owner_year: row.owner_year ?? null,
    owner_avatar_url: row.owner_avatar_url ?? null,
    offer_count: Number(row.offer_count ?? 0),
    has_my_offer: Boolean(row.has_my_offer),
  };
}

function toOfferWithContact(row: OfferForWantedRpcRow): OfferWithContact {
  return {
    id: row.id,
    wanted_id: row.wanted_id,
    responder_id: row.responder_id,
    offer_type: normalizeOfferType(row.offer_type),
    price:
      row.price !== null && row.price !== undefined ? Number(row.price) : null,
    message: row.message ?? null,
    contact_methods: normalizeMethods(row.contact_methods),
    created_at: row.created_at,
    responder_name: row.responder_name ?? null,
    responder_department: row.responder_department ?? null,
    responder_year: row.responder_year ?? null,
    responder_avatar_url: row.responder_avatar_url ?? null,
    responder_phone: row.responder_phone ?? null,
    responder_email: row.responder_email ?? null,
    available_methods: normalizeMethods(row.available_methods),
    contact_notice: row.contact_notice ?? null,
  };
}

function toSimilarListing(row: SimilarListingRpcRow): SimilarListingMatch {
  return {
    id: row.id,
    title: row.title,
    category: normalizeCategory(row.category),
    kind: normalizeKind(row.kind),
    selling_price:
      row.selling_price !== null && row.selling_price !== undefined
        ? Number(row.selling_price)
        : null,
    rent_price:
      row.rent_price !== null && row.rent_price !== undefined
        ? Number(row.rent_price)
        : null,
    condition: normalizeCondition(row.condition),
    similarity_score: Number(row.similarity_score ?? 0),
  };
}

async function batchSignFirstImages(
  rows: ListingBrowseViewRow[]
): Promise<ListingItem[]> {
  const firstPaths = Array.from(
    new Set(
      rows
        .map((r) => (r.images && r.images.length > 0 ? r.images[0] : null))
        .filter((p): p is string => Boolean(p))
    )
  );

  const signedMap = new Map<string, string>();
  if (firstPaths.length > 0) {
    const supabase = getSupabaseClient();
    const { data } = await supabase.storage
      .from('market-images')
      .createSignedUrls(firstPaths, 600);

    for (const item of data ?? []) {
      if (item.path && item.signedUrl) {
        signedMap.set(item.path, item.signedUrl);
      }
    }
  }

  return rows.map((row) => {
    const first = row.images && row.images.length > 0 ? row.images[0] : null;
    return toListingItem(row, first ? (signedMap.get(first) ?? null) : null);
  });
}

export async function getSignedMarketImageUrls(paths: string[]): Promise<string[]> {
  if (paths.length === 0) return [];
  const supabase = getSupabaseClient();
  const { data } = await supabase.storage
    .from('market-images')
    .createSignedUrls(paths, 600);

  const map = new Map<string, string>();
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) {
      map.set(entry.path, entry.signedUrl);
    }
  }

  return paths.map((p) => map.get(p) ?? '').filter(Boolean);
}

async function uploadMarketImageBatch(
  userId: string,
  images: ValidatedMarketImage[]
): Promise<string[]> {
  if (images.length === 0) return [];
  const supabase = getSupabaseClient();
  const uploadedPaths: string[] = [];

  try {
    for (const img of images) {
      const path = `${userId}/${crypto.randomUUID()}.${img.ext}`;
      const { error } = await supabase.storage
        .from('market-images')
        .upload(path, img.file, {
          contentType: img.mime,
          upsert: false,
        });
      if (error) {
        throw new Error(`Failed to upload "${img.file.name}": ${error.message}`);
      }
      uploadedPaths.push(path);
    }
    return uploadedPaths;
  } catch (err) {
    await bestEffortRemoveMarketImages(uploadedPaths);
    throw err;
  }
}

export async function bestEffortRemoveMarketImages(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const supabase = getSupabaseClient();
    await supabase.storage.from('market-images').remove(paths);
  } catch {
    // Best-effort cleanup
  }
}

export function useExpireStaleMarketPosts() {
  const queryClient = useQueryClient();

  return useMutation<number, Error, void>({
    mutationFn: async () => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('expire_stale_market_posts');
      if (error) {
        throw new Error(error.message);
      }
      return Number(data ?? 0);
    },
    onSuccess: (updatedCount) => {
      if (updatedCount > 0) {
        void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
      }
    },
  });
}

export function useCleanupExpiredListingImages() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string[]>({
    mutationFn: async (expiredListingIds) => {
      if (expiredListingIds.length === 0) return;
      const supabase = getSupabaseClient();
      const allPaths: string[] = [];

      for (const id of expiredListingIds) {
        try {
          const { data: paths } = await supabase.rpc('clear_expired_listing_images', {
            p_listing_id: id,
          });
          if (Array.isArray(paths)) {
            allPaths.push(...paths);
          }
        } catch {
          // Best-effort per expired listing
        }
      }

      if (allPaths.length > 0) {
        await bestEffortRemoveMarketImages(allPaths);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export function useListingsBrowse(filters: ListingsFilterParams) {
  return useInfiniteQuery<PaginatedMarketPage<ListingItem>, Error>({
    queryKey: MARKET_KEYS.listings(filters),
    initialPageParam: 0,
    refetchOnWindowFocus: true,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.page + 1 : undefined,
    queryFn: async ({ pageParam }) => {
      const page = typeof pageParam === 'number' ? pageParam : 0;
      const supabase = getSupabaseClient();
      const from = page * MARKET_PAGE_SIZE;
      const to = from + MARKET_PAGE_SIZE - 1;

      let query = supabase
        .from('listings_browse')
        .select('*', { count: 'exact' });

      if (filters.ownerId) {
        query = query.eq('owner_id', filters.ownerId);
      } else {
        query = query.eq('status', 'active');
      }

      if (filters.kind !== 'all') {
        query = query.eq('kind', filters.kind);
      }

      if (filters.category !== 'all') {
        query = query.eq('category', filters.category);
      }

      const minNum =
        filters.minPrice.trim() !== '' && Number.isFinite(Number(filters.minPrice))
          ? Math.max(0, Number(filters.minPrice))
          : null;
      const maxNum =
        filters.maxPrice.trim() !== '' && Number.isFinite(Number(filters.maxPrice))
          ? Math.max(0, Number(filters.maxPrice))
          : null;

      if (minNum !== null) {
        query = query.or(
          `selling_price.gte.${minNum},rent_price.gte.${minNum}${
            minNum === 0 ? ',kind.eq.free' : ''
          }`
        );
      }

      if (maxNum !== null) {
        query = query.or(
          `selling_price.lte.${maxNum},rent_price.lte.${maxNum},kind.eq.free`
        );
      }

      const q = sanitizePostgrestLikeToken(filters.search);
      if (q) {
        query = query.or(
          `title.ilike.%${q}%,description.ilike.%${q}%,pickup_location.ilike.%${q}%`
        );
      }

      if (filters.sort === 'price_asc') {
        query = query
          .order('selling_price', { ascending: true, nullsFirst: true })
          .order('rent_price', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
      } else if (filters.sort === 'price_desc') {
        query = query
          .order('selling_price', { ascending: false, nullsFirst: false })
          .order('rent_price', { ascending: false, nullsFirst: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
      } else {
        query = query
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
      }

      const { data, error, count } = await query.range(from, to);
      if (error) {
        throw new Error(error.message);
      }

      const rows = data ?? [];
      const items = await batchSignFirstImages(rows);
      const totalCount = count ?? null;

      return {
        items,
        page,
        hasMore:
          totalCount !== null
            ? from + rows.length < totalCount
            : rows.length === MARKET_PAGE_SIZE,
        totalCount,
      };
    },
  });
}

export function useWantedBrowse(filters: WantedFilterParams) {
  return useInfiniteQuery<PaginatedMarketPage<WantedItem>, Error>({
    queryKey: MARKET_KEYS.wanted(filters),
    initialPageParam: 0,
    refetchOnWindowFocus: true,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.page + 1 : undefined,
    queryFn: async ({ pageParam }) => {
      const page = typeof pageParam === 'number' ? pageParam : 0;
      const supabase = getSupabaseClient();
      const from = page * MARKET_PAGE_SIZE;
      const to = from + MARKET_PAGE_SIZE - 1;

      let query = supabase
        .from('wanted_browse')
        .select('*', { count: 'exact' });

      if (filters.ownerId) {
        query = query.eq('owner_id', filters.ownerId);
      } else {
        query = query.eq('status', 'open');
      }

      if (filters.category !== 'all') {
        query = query.eq('category', filters.category);
      }

      if (filters.urgentOnly) {
        query = query.eq('urgent', true);
      }

      const q = sanitizePostgrestLikeToken(filters.search);
      if (q) {
        query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
      }

      if (filters.sort === 'urgent') {
        query = query
          .order('urgent', { ascending: false })
          .order('needed_by', { ascending: true })
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
      } else if (filters.sort === 'budget_desc') {
        query = query
          .order('budget', { ascending: false, nullsFirst: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
      } else {
        query = query
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
      }

      const { data, error, count } = await query.range(from, to);
      if (error) {
        throw new Error(error.message);
      }

      const rows = data ?? [];
      const totalCount = count ?? null;

      return {
        items: rows.map(toWantedItem),
        page,
        hasMore:
          totalCount !== null
            ? from + rows.length < totalCount
            : rows.length === MARKET_PAGE_SIZE,
        totalCount,
      };
    },
  });
}

export function useMyOffers(userId: string | undefined) {
  return useQuery<MyOfferWithWanted[], Error>({
    queryKey: MARKET_KEYS.myOffers(userId ?? ''),
    enabled: Boolean(userId),
    refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!userId) return [];
      const supabase = getSupabaseClient();

      const { data: offersData, error: offersError } = await supabase
        .from('offers')
        .select('*')
        .eq('responder_id', userId)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (offersError) {
        throw new Error(offersError.message);
      }

      const offerRows = offersData ?? [];
      if (offerRows.length === 0) return [];

      const wantedIds = Array.from(new Set(offerRows.map((o) => o.wanted_id)));
      const { data: wantedData, error: wantedError } = await supabase
        .from('wanted_browse')
        .select('*')
        .in('id', wantedIds);

      if (wantedError) {
        throw new Error(wantedError.message);
      }

      const wantedMap = new Map<string, WantedItem>();
      for (const w of wantedData ?? []) {
        if (w.id) wantedMap.set(w.id, toWantedItem(w));
      }

      return offerRows.map((o) => {
        const w = wantedMap.get(o.wanted_id);
        return {
          id: o.id,
          wanted_id: o.wanted_id,
          offer_type: normalizeOfferType(o.offer_type),
          price:
            o.price !== null && o.price !== undefined ? Number(o.price) : null,
          message: o.message ?? null,
          contact_methods: normalizeMethods(o.contact_methods),
          status: o.status === 'withdrawn' ? 'withdrawn' : 'active',
          created_at: o.created_at,
          wanted_title: w?.title ?? 'Wanted Post',
          wanted_category: w?.category ?? 'other',
          wanted_status: w?.status ?? 'open',
          wanted_needed_by: w?.needed_by ?? '',
        };
      });
    },
  });
}

export interface ListingDetailData {
  listing: ListingItem;
  imageUrls: string[];
  reveals: ListingRevealViewer[];
}

export function useListingDetail(
  listingId: string | undefined,
  currentUserId: string | undefined
) {
  return useQuery<ListingDetailData | null, Error>({
    queryKey: MARKET_KEYS.listingDetail(listingId ?? ''),
    enabled: Boolean(listingId),
    refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!listingId) return null;
      const supabase = getSupabaseClient();

      const { data: row, error } = await supabase
        .from('listings_browse')
        .select('*')
        .eq('id', listingId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      if (!row) return null;

      const listing = toListingItem(row);
      const imageUrls = await getSignedMarketImageUrls(listing.images);
      if (imageUrls.length > 0) {
        listing.firstImageUrl = imageUrls[0];
      }

      let reveals: ListingRevealViewer[] = [];
      if (currentUserId && listing.owner_id === currentUserId) {
        const { data: revealRows } = await supabase
          .from('listing_reveals_view')
          .select('*')
          .eq('listing_id', listingId)
          .order('created_at', { ascending: false });

        reveals = (revealRows ?? []).map((r: ListingRevealsViewRow) => ({
          id: r.id ?? '',
          listing_id: r.listing_id ?? listingId,
          viewer_id: r.viewer_id ?? '',
          created_at: r.created_at ?? new Date().toISOString(),
          viewer_name: r.viewer_name ?? null,
          viewer_department: r.viewer_department ?? null,
          viewer_year: r.viewer_year ?? null,
        }));
      }

      return { listing, imageUrls, reveals };
    },
  });
}

export interface WantedDetailData {
  wanted: WantedItem;
  incomingOffers: OfferWithContact[];
  myActiveOffer: {
    id: string;
    offer_type: OfferType;
    price: number | null;
    message: string | null;
    contact_methods: ContactMethod[];
    created_at: string;
  } | null;
}

export function useWantedDetail(
  wantedId: string | undefined,
  currentUserId: string | undefined
) {
  return useQuery<WantedDetailData | null, Error>({
    queryKey: MARKET_KEYS.wantedDetail(wantedId ?? ''),
    enabled: Boolean(wantedId),
    refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!wantedId) return null;
      const supabase = getSupabaseClient();

      const { data: row, error } = await supabase
        .from('wanted_browse')
        .select('*')
        .eq('id', wantedId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      if (!row) return null;

      const wanted = toWantedItem(row);
      let incomingOffers: OfferWithContact[] = [];
      let myActiveOffer: WantedDetailData['myActiveOffer'] = null;

      if (currentUserId && wanted.owner_id === currentUserId) {
        const { data: offersData, error: offersError } = await supabase.rpc(
          'get_offers_for_wanted',
          { p_wanted_id: wantedId }
        );
        if (offersError) {
          throw new Error(offersError.message);
        }
        incomingOffers = (offersData ?? []).map(toOfferWithContact);
      } else if (currentUserId) {
        const { data: myOfferRow } = await supabase
          .from('offers')
          .select('*')
          .eq('wanted_id', wantedId)
          .eq('responder_id', currentUserId)
          .eq('status', 'active')
          .maybeSingle();

        if (myOfferRow) {
          myActiveOffer = {
            id: myOfferRow.id,
            offer_type: normalizeOfferType(myOfferRow.offer_type),
            price:
              myOfferRow.price !== null && myOfferRow.price !== undefined
                ? Number(myOfferRow.price)
                : null,
            message: myOfferRow.message ?? null,
            contact_methods: normalizeMethods(myOfferRow.contact_methods),
            created_at: myOfferRow.created_at,
          };
        }
      }

      return { wanted, incomingOffers, myActiveOffer };
    },
  });
}

export interface CreateListingInput {
  userId: string;
  title: string;
  description: string;
  category: MarketCategory;
  kind: ListingKind;
  selling_price: number | null;
  cost_price: number | null;
  rent_price: number | null;
  reason: string;
  condition: ListingCondition;
  pickup_location: string;
  contact_methods: ContactMethod[];
  images: ValidatedMarketImage[];
}

export function useCreateListing() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, CreateListingInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      const uploadedPaths = await uploadMarketImageBatch(input.userId, input.images);

      const { data, error } = await supabase.rpc('create_listing', {
        p_title: input.title.trim(),
        p_description: input.description.trim(),
        p_category: input.category,
        p_kind: input.kind,
        p_selling_price:
          input.kind === 'free' ? undefined : (input.selling_price ?? undefined),
        p_cost_price: input.cost_price ?? undefined,
        p_rent_price:
          input.kind === 'free' ? undefined : (input.rent_price ?? undefined),
        p_reason: input.reason.trim() || undefined,
        p_condition: input.condition,
        p_pickup_location: input.pickup_location.trim(),
        p_images: uploadedPaths,
        p_contact_methods: input.contact_methods,
      });

      if (error) {
        await bestEffortRemoveMarketImages(uploadedPaths);
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error('Failed to create listing.');
      }

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export interface UpdateListingInput {
  listingId: string;
  userId: string;
  title: string;
  description: string;
  category: MarketCategory;
  kind: ListingKind;
  selling_price: number | null;
  cost_price: number | null;
  rent_price: number | null;
  reason: string;
  condition: ListingCondition;
  pickup_location: string;
  contact_methods: ContactMethod[];
  keptImagePaths: string[];
  removedImagePaths: string[];
  newImages: ValidatedMarketImage[];
}

export function useUpdateListing() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdateListingInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      const uploadedPaths = await uploadMarketImageBatch(
        input.userId,
        input.newImages
      );
      const nextImages = [...input.keptImagePaths, ...uploadedPaths].slice(0, 3);

      // Strictly update only column-level GRANT UPDATE columns
      const { error } = await supabase
        .from('listings')
        .update({
          title: input.title.trim(),
          description: input.description.trim(),
          category: input.category,
          kind: input.kind,
          selling_price: input.kind === 'free' ? null : input.selling_price,
          cost_price: input.cost_price,
          rent_price: input.kind === 'free' ? null : input.rent_price,
          reason: input.reason.trim() || null,
          condition: input.condition,
          pickup_location: input.pickup_location.trim(),
          images: nextImages,
          contact_methods: input.contact_methods,
        })
        .eq('id', input.listingId)
        .eq('owner_id', input.userId)
        .select('id')
        .single();

      if (error) {
        await bestEffortRemoveMarketImages(uploadedPaths);
        throw new Error(error.message);
      }

      if (input.removedImagePaths.length > 0) {
        await bestEffortRemoveMarketImages(input.removedImagePaths);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: MARKET_KEYS.listingDetail(vars.listingId),
      });
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export function useUpdateListingStatus() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { listingId: string; status: 'sold' | 'closed' }>({
    mutationFn: async ({ listingId, status }) => {
      const supabase = getSupabaseClient();
      const { data: paths, error } = await supabase.rpc('update_listing_status', {
        p_listing_id: listingId,
        p_status: status,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (Array.isArray(paths) && paths.length > 0) {
        await bestEffortRemoveMarketImages(paths);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: MARKET_KEYS.listingDetail(vars.listingId),
      });
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export function useRenewListing() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, { listingId: string }>({
    mutationFn: async ({ listingId }) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('renew_listing', {
        p_listing_id: listingId,
      });

      if (error) {
        throw new Error(error.message);
      }
      return data ?? '';
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: MARKET_KEYS.listingDetail(vars.listingId),
      });
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export interface CreateWantedInput {
  title: string;
  description: string;
  reason: string;
  category: MarketCategory;
  needed_by: string;
  urgent: boolean;
  accepts: WantedAccept[];
  budget: number | null;
  contact_methods: ContactMethod[];
}

export function useCreateWanted() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, CreateWantedInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('create_wanted', {
        p_title: input.title.trim(),
        p_description: input.description.trim(),
        p_reason: input.reason.trim() || undefined,
        p_category: input.category,
        p_needed_by: input.needed_by,
        p_urgent: input.urgent,
        p_accepts: input.accepts,
        p_budget: input.budget ?? undefined,
        p_contact_methods: input.contact_methods,
      });

      if (error) {
        throw new Error(error.message);
      }
      if (!data) {
        throw new Error('Failed to post wanted request.');
      }
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export interface UpdateWantedInput extends CreateWantedInput {
  wantedId: string;
  userId: string;
}

export function useUpdateWanted() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdateWantedInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      // Strictly send only column-level GRANT UPDATE columns
      const { error } = await supabase
        .from('wanted_posts')
        .update({
          title: input.title.trim(),
          description: input.description.trim(),
          reason: input.reason.trim() || null,
          category: input.category,
          needed_by: input.needed_by,
          urgent: input.urgent,
          accepts: input.accepts,
          budget: input.budget,
          contact_methods: input.contact_methods,
        })
        .eq('id', input.wantedId)
        .eq('owner_id', input.userId)
        .select('id')
        .single();

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: MARKET_KEYS.wantedDetail(vars.wantedId),
      });
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export function useUpdateWantedStatus() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { wantedId: string; status: 'fulfilled' | 'closed' }>({
    mutationFn: async ({ wantedId, status }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('update_wanted_status', {
        p_wanted_id: wantedId,
        p_status: status,
      });

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: MARKET_KEYS.wantedDetail(vars.wantedId),
      });
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export interface CreateOfferInput {
  wantedId: string;
  offer_type: OfferType;
  price: number | null;
  message: string;
  contact_methods: ContactMethod[];
}

export function useCreateOffer() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, CreateOfferInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('create_offer', {
        p_wanted_id: input.wantedId,
        p_offer_type: input.offer_type,
        p_price:
          input.offer_type === 'free' ? undefined : (input.price ?? undefined),
        p_message: input.message.trim() || undefined,
        p_contact_methods: input.contact_methods,
      });

      if (error) {
        throw new Error(error.message);
      }
      if (!data) {
        throw new Error('Failed to submit offer.');
      }
      return data;
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: MARKET_KEYS.wantedDetail(vars.wantedId),
      });
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export function useWithdrawOffer() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { offerId: string; wantedId: string }>({
    mutationFn: async ({ offerId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('withdraw_offer', {
        p_offer_id: offerId,
      });

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: MARKET_KEYS.wantedDetail(vars.wantedId),
      });
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export function useRevealListingContact() {
  const queryClient = useQueryClient();

  return useMutation<RevealedContact, Error, { listingId: string }>({
    mutationFn: async ({ listingId }) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('reveal_listing_contact', {
        p_listing_id: listingId,
      });

      if (error) {
        throw new Error(error.message);
      }

      const raw = (data ?? {}) as {
        phone?: string;
        email?: string;
        available_methods?: string[];
        notice?: string;
      };

      return {
        phone: raw.phone,
        email: raw.email,
        available_methods: normalizeMethods(raw.available_methods),
        notice: raw.notice,
      };
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: MARKET_KEYS.listingDetail(vars.listingId),
      });
      void queryClient.invalidateQueries({ queryKey: MARKET_KEYS.all });
    },
  });
}

export function useSimilarActiveListings(params: {
  title: string;
  category?: MarketCategory;
  enabled?: boolean;
}) {
  const cleanTitle = params.title.trim();
  const canQuery = (params.enabled ?? true) && cleanTitle.length >= 6;

  return useQuery<SimilarListingMatch[], Error>({
    queryKey: MARKET_KEYS.similarListings(
      cleanTitle.toLowerCase(),
      params.category ?? ''
    ),
    enabled: canQuery,
    staleTime: 30_000,
    queryFn: async () => {
      if (cleanTitle.length < 6) return [];
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('find_similar_listings', {
        p_title: cleanTitle,
        p_category: params.category ?? undefined,
        p_limit: 3,
      });

      if (error) {
        throw new Error(error.message);
      }
      return (data ?? []).map(toSimilarListing);
    },
  });
}

export function useReportMarketContent() {
  return useMutation<
    void,
    Error,
    { targetType: 'listing' | 'wanted' | 'offer'; targetId: string; reason: string }
  >({
    mutationFn: async ({ targetType, targetId, reason }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('report_content', {
        p_target_type: targetType,
        p_target_id: targetId,
        p_reason: reason.trim(),
      });

      if (error) {
        throw new Error(error.message);
      }
    },
  });
}
