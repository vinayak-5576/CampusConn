import type { Database } from '../../types/database';
import type { ResourceTypeValue } from './schemas';

export type SubjectRow = Database['public']['Tables']['subjects']['Row'];
export type ResourceRow = Database['public']['Tables']['resources']['Row'];
export type ResourceItemRow = Database['public']['Tables']['resource_items']['Row'];
export type ResourceVoteRow = Database['public']['Tables']['resource_votes']['Row'];
export type ResourceBookmarkRow = Database['public']['Tables']['resource_bookmarks']['Row'];
export type ReportRow = Database['public']['Tables']['reports']['Row'];
export type ResourceStatsViewRow = Database['public']['Views']['resources_with_stats']['Row'];

export type Year1Cycle = 'physics' | 'chemistry';

export interface SubjectNode extends SubjectRow {
  children: SubjectRow[];
}

export interface ResourceSummary {
  id: string;
  title: string;
  description: string | null;
  subject_id: string;
  type: ResourceTypeValue;
  tags: string[];
  uploader_id: string;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  uploader_name: string | null;
  uploader_usn: string | null;
  uploader_department: string | null;
  uploader_year: number | null;
  subject_name: string;
  subject_year: number;
  subject_cycle: string | null;
  vote_count: number;
  item_count: number;
  has_voted: boolean;
  has_bookmarked: boolean;
}

export interface ResourceDetailData {
  resource: ResourceSummary;
  items: ResourceItemRow[];
}

export type ResourceSortOption = 'votes' | 'newest';
