import type { Database } from '../../types/database';
import type {
  ContactMethod,
  ListingCondition,
  ListingKind,
  MarketCategory,
  OfferType,
  WantedAccept,
} from './schemas';

export type ListingRow = Database['public']['Tables']['listings']['Row'];
export type WantedPostRow = Database['public']['Tables']['wanted_posts']['Row'];
export type OfferRow = Database['public']['Tables']['offers']['Row'];
export type ListingBrowseViewRow = Database['public']['Views']['listings_browse']['Row'];
export type WantedBrowseViewRow = Database['public']['Views']['wanted_browse']['Row'];
export type ListingRevealsViewRow = Database['public']['Views']['listing_reveals_view']['Row'];
export type OfferForWantedRpcRow =
  Database['public']['Functions']['get_offers_for_wanted']['Returns'][number];
export type SimilarListingRpcRow =
  Database['public']['Functions']['find_similar_listings']['Returns'][number];

export type ListingStatus = 'active' | 'sold' | 'closed' | 'expired';
export type WantedStatus = 'open' | 'fulfilled' | 'closed' | 'expired';
export type MarketTab = 'buy_sell' | 'wanted' | 'my_posts' | 'my_offers';
export type ListingSort = 'newest' | 'price_asc' | 'price_desc';
export type WantedSort = 'urgent' | 'newest' | 'budget_desc';

export interface ListingItem {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  category: MarketCategory;
  kind: ListingKind;
  selling_price: number | null;
  cost_price: number | null;
  rent_price: number | null;
  reason: string | null;
  condition: ListingCondition;
  pickup_location: string;
  images: string[];
  firstImageUrl: string | null;
  contact_methods: ContactMethod[];
  status: ListingStatus;
  renewal_count: number;
  created_at: string;
  updated_at: string;
  expires_at: string;
  owner_name: string | null;
  owner_department: string | null;
  owner_year: number | null;
  owner_avatar_url: string | null;
  reveal_count: number;
  has_revealed: boolean;
}

export interface WantedItem {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  reason: string | null;
  category: MarketCategory;
  needed_by: string;
  urgent: boolean;
  accepts: WantedAccept[];
  budget: number | null;
  contact_methods: ContactMethod[];
  status: WantedStatus;
  created_at: string;
  updated_at: string;
  expires_at: string;
  owner_name: string | null;
  owner_department: string | null;
  owner_year: number | null;
  owner_avatar_url: string | null;
  offer_count: number;
  has_my_offer: boolean;
}

export interface RevealedContact {
  phone?: string;
  email?: string;
  available_methods: ContactMethod[];
  notice?: string;
}

export interface ListingRevealViewer {
  id: string;
  listing_id: string;
  viewer_id: string;
  created_at: string;
  viewer_name: string | null;
  viewer_department: string | null;
  viewer_year: number | null;
}

export interface OfferWithContact {
  id: string;
  wanted_id: string;
  responder_id: string;
  offer_type: OfferType;
  price: number | null;
  message: string | null;
  contact_methods: ContactMethod[];
  created_at: string;
  responder_name: string | null;
  responder_department: string | null;
  responder_year: number | null;
  responder_avatar_url: string | null;
  responder_phone: string | null;
  responder_email: string | null;
  available_methods: ContactMethod[];
  contact_notice: string | null;
}

export interface MyOfferWithWanted {
  id: string;
  wanted_id: string;
  offer_type: OfferType;
  price: number | null;
  message: string | null;
  contact_methods: ContactMethod[];
  status: 'active' | 'withdrawn';
  created_at: string;
  wanted_title: string;
  wanted_category: MarketCategory;
  wanted_status: WantedStatus;
  wanted_needed_by: string;
}

export interface SimilarListingMatch {
  id: string;
  title: string;
  category: MarketCategory;
  kind: ListingKind;
  selling_price: number | null;
  rent_price: number | null;
  condition: ListingCondition;
  similarity_score: number;
}

export interface ListingsFilterParams {
  kind: ListingKind | 'all';
  category: MarketCategory | 'all';
  minPrice: string;
  maxPrice: string;
  search: string;
  sort: ListingSort;
  ownerId?: string;
}

export interface WantedFilterParams {
  category: MarketCategory | 'all';
  urgentOnly: boolean;
  search: string;
  sort: WantedSort;
  ownerId?: string;
}

export interface PaginatedMarketPage<T> {
  items: T[];
  page: number;
  hasMore: boolean;
  totalCount: number | null;
}
