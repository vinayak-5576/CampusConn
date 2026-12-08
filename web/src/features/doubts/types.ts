import type { Database } from '../../types/database';
import type { AllowedAttachmentMime, DoubtCategory, DoubtSort, DoubtTab } from './schemas';

export type DoubtRow = Database['public']['Tables']['doubts']['Row'];
export type AnswerRow = Database['public']['Tables']['answers']['Row'];
export type DoubtAttachmentRow = Database['public']['Tables']['doubt_attachments']['Row'];
export type DoubtFeedViewRow = Database['public']['Views']['doubts_feed']['Row'];
export type AnswerWithVotesViewRow = Database['public']['Views']['answers_with_votes']['Row'];
export type ForYouFeedRpcRow = Database['public']['Functions']['get_for_you_feed']['Returns'][number];
export type SimilarDoubtRpcRow =
  Database['public']['Functions']['find_similar_doubts']['Returns'][number];

export interface DoubtFeedItem {
  id: string;
  author_id: string;
  title: string;
  body: string;
  category: DoubtCategory;
  subject_id: string | null;
  tags: string[];
  accepted_answer_id: string | null;
  problem_url: string | null;
  my_approach: string | null;
  first_image_path: string | null;
  first_image_signed_url: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  last_activity_at: string;
  author_name: string | null;
  author_department: string | null;
  author_year: number | null;
  author_avatar_url: string | null;
  subject_name: string | null;
  subject_year: number | null;
  subject_cycle: string | null;
  answer_count: number;
  vote_count: number;
  attachment_count: number;
  has_accepted: boolean;
  my_vote: boolean;
  has_my_answer: boolean;
  match_reason: string | null;
}

export interface SimilarDoubtItem {
  id: string;
  title: string;
  category: DoubtCategory;
  answer_count: number;
  has_accepted: boolean;
  vote_count: number;
  created_at: string;
  similarity_score: number;
}

export interface AnswerItem {
  id: string;
  doubt_id: string;
  author_id: string;
  parent_id: string | null;
  body: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  author_name: string | null;
  author_department: string | null;
  author_year: number | null;
  author_avatar_url: string | null;
  vote_count: number;
  my_vote: boolean;
  is_accepted: boolean;
}

export interface DoubtAttachmentItem {
  id: string;
  doubt_id: string | null;
  answer_id: string | null;
  uploader_id: string;
  file_path: string;
  mime: AllowedAttachmentMime;
  size_bytes: number;
  created_at: string;
  signedUrl?: string;
}

export interface DoubtDetailData {
  doubt: DoubtFeedItem;
  answers: AnswerItem[];
  attachments: DoubtAttachmentItem[];
}

export interface DoubtsFeedFilters {
  tab: DoubtTab;
  category: DoubtCategory | 'all';
  subjectId: string;
  tag: string;
  search: string;
  sort: DoubtSort;
  userId?: string;
}

export interface DoubtsFeedPageResult {
  items: DoubtFeedItem[];
  page: number;
  hasMore: boolean;
  totalCount: number | null;
}
