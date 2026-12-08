import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { getSupabaseClient } from '../../lib/supabase';
import type { Json } from '../../types/database';
import type {
  AllowedAttachmentMime,
  DoubtCategory,
  ValidatedAttachmentFile,
} from './schemas';
import type {
  AnswerItem,
  AnswerWithVotesViewRow,
  DoubtAttachmentItem,
  DoubtAttachmentRow,
  DoubtDetailData,
  DoubtFeedItem,
  DoubtFeedViewRow,
  DoubtsFeedFilters,
  DoubtsFeedPageResult,
  ForYouFeedRpcRow,
  SimilarDoubtItem,
  SimilarDoubtRpcRow,
} from './types';

export const DOUBTS_PAGE_SIZE = 20;

export const DOUBTS_KEYS = {
  all: ['doubts'] as const,
  feed: (filters: DoubtsFeedFilters) => ['doubts', 'feed', filters] as const,
  detail: (doubtId: string) => ['doubts', 'detail', doubtId] as const,
  similar: (
    title: string,
    category: string,
    tagsKey: string,
    excludeId: string,
    limit: number
  ) => ['doubts', 'similar', title, category, tagsKey, excludeId, limit] as const,
};

const VALID_CATEGORIES = new Set<string>(['academic', 'research', 'project', 'placement']);
const VALID_MIMES = new Set<string>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

/**
 * Escapes LIKE wildcards (`\`, `%`, `_`) and strips PostgREST filter delimiters
 * so `.or()` search cannot match unintended records or break filter parsing.
 */
function sanitizePostgrestLikeToken(raw: string): string {
  return raw
    .replace(/[,()]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCategory(raw: string | null | undefined): DoubtCategory {
  if (raw && VALID_CATEGORIES.has(raw)) {
    return raw as DoubtCategory;
  }
  return 'academic';
}

function toDoubtFeedItem(
  row: DoubtFeedViewRow | ForYouFeedRpcRow,
  firstImageSignedUrl: string | null = null
): DoubtFeedItem {
  const matchReason =
    'match_reason' in row ? (row.match_reason ?? null) : null;

  return {
    id: row.id ?? '',
    author_id: row.author_id ?? '',
    title: row.title ?? '[deleted]',
    body: row.body ?? '[deleted]',
    category: normalizeCategory(row.category),
    subject_id: row.subject_id ?? null,
    tags: row.tags ?? [],
    accepted_answer_id: row.accepted_answer_id ?? null,
    problem_url: row.problem_url ?? null,
    my_approach: row.my_approach ?? null,
    first_image_path: row.first_image_path ?? null,
    first_image_signed_url: firstImageSignedUrl,
    is_deleted: Boolean(row.is_deleted),
    created_at: row.created_at ?? new Date().toISOString(),
    updated_at: row.updated_at ?? row.created_at ?? new Date().toISOString(),
    last_activity_at: row.last_activity_at ?? row.created_at ?? new Date().toISOString(),
    author_name: row.author_name ?? null,
    author_department: row.author_department ?? null,
    author_year: row.author_year ?? null,
    author_avatar_url: row.author_avatar_url ?? null,
    subject_name: row.subject_name ?? null,
    subject_year: row.subject_year ?? null,
    subject_cycle: row.subject_cycle ?? null,
    answer_count: Number(row.answer_count ?? 0),
    vote_count: Number(row.vote_count ?? 0),
    attachment_count: Number(row.attachment_count ?? 0),
    has_accepted: Boolean(row.has_accepted),
    my_vote: Boolean(row.my_vote),
    has_my_answer: Boolean(row.has_my_answer),
    match_reason: matchReason,
  };
}

function toSimilarDoubtItem(row: SimilarDoubtRpcRow): SimilarDoubtItem {
  return {
    id: row.id,
    title: row.title,
    category: normalizeCategory(row.category),
    answer_count: Number(row.answer_count ?? 0),
    has_accepted: Boolean(row.has_accepted),
    vote_count: Number(row.vote_count ?? 0),
    created_at: row.created_at,
    similarity_score: Number(row.similarity_score ?? 0),
  };
}

function toAnswerItem(row: AnswerWithVotesViewRow): AnswerItem {
  return {
    id: row.id ?? '',
    doubt_id: row.doubt_id ?? '',
    author_id: row.author_id ?? '',
    parent_id: row.parent_id ?? null,
    body: row.body ?? '[deleted]',
    is_deleted: Boolean(row.is_deleted),
    created_at: row.created_at ?? new Date().toISOString(),
    updated_at: row.updated_at ?? row.created_at ?? new Date().toISOString(),
    author_name: row.author_name ?? null,
    author_department: row.author_department ?? null,
    author_year: row.author_year ?? null,
    author_avatar_url: row.author_avatar_url ?? null,
    vote_count: Number(row.vote_count ?? 0),
    my_vote: Boolean(row.my_vote),
    is_accepted: Boolean(row.is_accepted),
  };
}

function toAttachmentItem(
  row: DoubtAttachmentRow,
  signedUrl?: string
): DoubtAttachmentItem {
  const mime: AllowedAttachmentMime = VALID_MIMES.has(row.mime)
    ? (row.mime as AllowedAttachmentMime)
    : 'application/pdf';

  return {
    id: row.id,
    doubt_id: row.doubt_id,
    answer_id: row.answer_id,
    uploader_id: row.uploader_id,
    file_path: row.file_path,
    mime,
    size_bytes: row.size_bytes,
    created_at: row.created_at,
    signedUrl,
  };
}

async function attachThumbnailUrls(
  rows: (DoubtFeedViewRow | ForYouFeedRpcRow)[]
): Promise<DoubtFeedItem[]> {
  const paths = Array.from(
    new Set(
      rows
        .map((r) => r.first_image_path)
        .filter((p): p is string => typeof p === 'string' && p.length > 0)
    )
  );

  const signedMap = new Map<string, string>();
  if (paths.length > 0) {
    const supabase = getSupabaseClient();
    const { data } = await supabase.storage
      .from('doubt-attachments')
      .createSignedUrls(paths, 600);

    for (const item of data ?? []) {
      if (item.path && item.signedUrl) {
        signedMap.set(item.path, item.signedUrl);
      }
    }
  }

  return rows.map((row) =>
    toDoubtFeedItem(
      row,
      row.first_image_path ? (signedMap.get(row.first_image_path) ?? null) : null
    )
  );
}

async function uploadAttachmentBatch(
  userId: string,
  files: ValidatedAttachmentFile[]
): Promise<{
  uploadedPaths: string[];
  payload: Json[];
}> {
  const supabase = getSupabaseClient();
  const uploadedPaths: string[] = [];
  const payload: Json[] = [];

  if (files.length === 0) {
    return { uploadedPaths, payload };
  }

  try {
    for (const entry of files) {
      const filePath = `${userId}/${crypto.randomUUID()}.${entry.ext}`;
      const { error } = await supabase.storage
        .from('doubt-attachments')
        .upload(filePath, entry.file, {
          contentType: entry.mime,
          upsert: false,
        });

      if (error) {
        throw new Error(`Failed to upload "${entry.file.name}": ${error.message}`);
      }

      uploadedPaths.push(filePath);
      payload.push({
        file_path: filePath,
        mime: entry.mime,
        size_bytes: entry.file.size,
      });
    }

    return { uploadedPaths, payload };
  } catch (err) {
    if (uploadedPaths.length > 0) {
      try {
        await supabase.storage.from('doubt-attachments').remove(uploadedPaths);
      } catch {
        // Best-effort cleanup
      }
    }
    throw err;
  }
}

async function bestEffortRemoveStorageFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const supabase = getSupabaseClient();
    await supabase.storage.from('doubt-attachments').remove(paths);
  } catch {
    // Best-effort cleanup after DB deletion
  }
}

export function useDoubtsFeed(filters: DoubtsFeedFilters) {
  return useInfiniteQuery<DoubtsFeedPageResult, Error>({
    queryKey: DOUBTS_KEYS.feed(filters),
    initialPageParam: 0,
    refetchOnWindowFocus: true,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.page + 1 : undefined,
    queryFn: async ({ pageParam }) => {
      const page = typeof pageParam === 'number' ? pageParam : 0;
      const supabase = getSupabaseClient();

      if (
        (filters.tab === 'for_you' ||
          filters.tab === 'mine' ||
          filters.tab === 'my_answers') &&
        !filters.userId
      ) {
        return { items: [], page, hasMore: false, totalCount: 0 };
      }

      if (filters.tab === 'for_you') {
        const { data, error } = await supabase.rpc('get_for_you_feed', {
          p_limit: DOUBTS_PAGE_SIZE,
          p_offset: page * DOUBTS_PAGE_SIZE,
          p_category: filters.category !== 'all' ? filters.category : undefined,
          p_subject_id: filters.subjectId || undefined,
          p_tag: filters.tag.trim().toLowerCase() || undefined,
          p_search: filters.search.trim() || undefined,
        });

        if (error) {
          throw new Error(error.message);
        }

        const rows = data ?? [];
        const items = await attachThumbnailUrls(rows);
        return {
          items,
          page,
          hasMore: rows.length === DOUBTS_PAGE_SIZE,
          totalCount: null,
        };
      }

      const from = page * DOUBTS_PAGE_SIZE;
      const to = from + DOUBTS_PAGE_SIZE - 1;

      let query = supabase
        .from('doubts_feed')
        .select('*', { count: 'exact' })
        .eq('is_deleted', false);

      if (filters.tab === 'mine' && filters.userId) {
        query = query.eq('author_id', filters.userId);
      } else if (filters.tab === 'my_answers') {
        query = query.eq('has_my_answer', true);
      } else if (filters.tab === 'unanswered') {
        query = query.eq('answer_count', 0);
      }

      if (filters.category !== 'all') {
        query = query.eq('category', filters.category);
      }

      if (filters.subjectId) {
        query = query.eq('subject_id', filters.subjectId);
      }

      const cleanTag = filters.tag.trim().toLowerCase();
      if (cleanTag) {
        query = query.contains('tags', [cleanTag]);
      }

      const q = sanitizePostgrestLikeToken(filters.search);
      if (q) {
        query = query.or(
          `title.ilike.%${q}%,body.ilike.%${q}%,tags_text.ilike.%${q}%`
        );
      }

      if (filters.sort === 'newest') {
        query = query.order('created_at', { ascending: false }).order('id', { ascending: true });
      } else if (filters.sort === 'votes') {
        query = query
          .order('vote_count', { ascending: false })
          .order('last_activity_at', { ascending: false })
          .order('id', { ascending: true });
      } else {
        query = query
          .order('last_activity_at', { ascending: false })
          .order('id', { ascending: true });
      }

      const { data, error, count } = await query.range(from, to);

      if (error) {
        throw new Error(error.message);
      }

      const rows = data ?? [];
      const items = await attachThumbnailUrls(rows);
      const totalCount = count ?? null;

      return {
        items,
        page,
        hasMore:
          totalCount !== null
            ? from + rows.length < totalCount
            : rows.length === DOUBTS_PAGE_SIZE,
        totalCount,
      };
    },
  });
}

export function useSimilarDoubts(params: {
  title: string;
  category?: DoubtCategory | null;
  tags?: string[];
  excludeId?: string | null;
  limit?: number;
  enabled?: boolean;
}) {
  const trimmedTitle = params.title.trim();
  const limit = params.limit ?? 5;
  const cleanTags = (params.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const canQuery = (params.enabled ?? true) && trimmedTitle.length >= 8;

  return useQuery<SimilarDoubtItem[], Error>({
    queryKey: DOUBTS_KEYS.similar(
      trimmedTitle.toLowerCase(),
      params.category ?? '',
      cleanTags.join(','),
      params.excludeId ?? '',
      limit
    ),
    enabled: canQuery,
    staleTime: 30_000,
    queryFn: async () => {
      if (trimmedTitle.length < 8) return [];
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('find_similar_doubts', {
        p_title: trimmedTitle,
        p_category: params.category ?? undefined,
        p_tags: cleanTags,
        p_exclude_id: params.excludeId ?? undefined,
        p_limit: limit,
      });

      if (error) {
        throw new Error(error.message);
      }

      return (data ?? []).map(toSimilarDoubtItem);
    },
  });
}

export function useDoubtDetail(doubtId: string | undefined) {
  return useQuery<DoubtDetailData | null, Error>({
    queryKey: DOUBTS_KEYS.detail(doubtId ?? ''),
    enabled: Boolean(doubtId),
    refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!doubtId) return null;
      const supabase = getSupabaseClient();

      const { data: doubtRow, error: doubtError } = await supabase
        .from('doubts_feed')
        .select('*')
        .eq('id', doubtId)
        .maybeSingle();

      if (doubtError) {
        throw new Error(doubtError.message);
      }

      if (!doubtRow) {
        return null;
      }

      const { data: answerRows, error: answersError } = await supabase
        .from('answers_with_votes')
        .select('*')
        .eq('doubt_id', doubtId)
        .order('created_at', { ascending: true });

      if (answersError) {
        throw new Error(answersError.message);
      }

      const answers = (answerRows ?? []).map(toAnswerItem);
      const answerIds = answers.map((a) => a.id).filter(Boolean);

      let attachmentRows: DoubtAttachmentRow[] = [];
      if (answerIds.length > 0) {
        const { data: attData, error: attError } = await supabase
          .from('doubt_attachments')
          .select('*')
          .or(`doubt_id.eq.${doubtId},answer_id.in.(${answerIds.join(',')})`)
          .order('created_at', { ascending: true });

        if (attError) {
          throw new Error(attError.message);
        }
        attachmentRows = attData ?? [];
      } else {
        const { data: attData, error: attError } = await supabase
          .from('doubt_attachments')
          .select('*')
          .eq('doubt_id', doubtId)
          .order('created_at', { ascending: true });

        if (attError) {
          throw new Error(attError.message);
        }
        attachmentRows = attData ?? [];
      }

      const signedUrlMap = new Map<string, string>();
      const paths = attachmentRows.map((a) => a.file_path);
      if (paths.length > 0) {
        const { data: signedData } = await supabase.storage
          .from('doubt-attachments')
          .createSignedUrls(paths, 600);

        for (const item of signedData ?? []) {
          if (item.path && item.signedUrl) {
            signedUrlMap.set(item.path, item.signedUrl);
          }
        }
      }

      return {
        doubt: toDoubtFeedItem(doubtRow),
        answers,
        attachments: attachmentRows.map((row) =>
          toAttachmentItem(row, signedUrlMap.get(row.file_path))
        ),
      };
    },
  });
}

export interface CreateDoubtInput {
  userId: string;
  title: string;
  body: string;
  category: DoubtCategory;
  subject_id: string;
  problem_url: string;
  my_approach: string;
  tags: string[];
  files: ValidatedAttachmentFile[];
}

export function useCreateDoubt() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, CreateDoubtInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      const { uploadedPaths, payload } = await uploadAttachmentBatch(
        input.userId,
        input.files
      );

      const { data, error } = await supabase.rpc('create_doubt', {
        p_title: input.title.trim(),
        p_body: input.body.trim(),
        p_category: input.category,
        p_subject_id: input.subject_id || undefined,
        p_tags: input.tags,
        p_attachments: payload,
        p_problem_url:
          input.category === 'placement' ? input.problem_url.trim() || undefined : undefined,
        p_my_approach:
          input.category === 'placement' ? input.my_approach.trim() || undefined : undefined,
      });

      if (error) {
        await bestEffortRemoveStorageFiles(uploadedPaths);
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error('Failed to create doubt.');
      }

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.all });
    },
  });
}

export interface UpdateDoubtInput {
  doubtId: string;
  userId: string;
  title: string;
  body: string;
  category: DoubtCategory;
  subject_id: string;
  problem_url: string;
  my_approach: string;
  tags: string[];
}

export function useUpdateDoubt() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdateDoubtInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      // Strictly send only column-level GRANT UPDATE fields
      const { error } = await supabase
        .from('doubts')
        .update({
          title: input.title.trim(),
          body: input.body.trim(),
          category: input.category,
          subject_id: input.category === 'academic' ? input.subject_id || null : null,
          problem_url:
            input.category === 'placement' ? input.problem_url.trim() || null : null,
          my_approach:
            input.category === 'placement' ? input.my_approach.trim() || null : null,
          tags: input.tags,
        })
        .eq('id', input.doubtId)
        .eq('author_id', input.userId)
        .select('id')
        .single();

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.detail(vars.doubtId) });
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.all });
    },
  });
}

export function useSoftDeleteDoubt() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { doubtId: string }>({
    mutationFn: async ({ doubtId }) => {
      const supabase = getSupabaseClient();
      const { data: paths, error } = await supabase.rpc('soft_delete_doubt', {
        p_doubt_id: doubtId,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (Array.isArray(paths) && paths.length > 0) {
        await bestEffortRemoveStorageFiles(paths);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.detail(vars.doubtId) });
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.all });
    },
  });
}

export interface CreateAnswerInput {
  userId: string;
  doubtId: string;
  parentId?: string | null;
  body: string;
  files: ValidatedAttachmentFile[];
}

export function useCreateAnswer() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, CreateAnswerInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      const { uploadedPaths, payload } = await uploadAttachmentBatch(
        input.userId,
        input.files
      );

      const { data, error } = await supabase.rpc('create_answer', {
        p_doubt_id: input.doubtId,
        p_parent_id: input.parentId ?? undefined,
        p_body: input.body.trim(),
        p_attachments: payload,
      });

      if (error) {
        await bestEffortRemoveStorageFiles(uploadedPaths);
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error('Failed to post answer.');
      }

      return data;
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.detail(vars.doubtId) });
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.all });
    },
  });
}

export function useUpdateAnswer() {
  const queryClient = useQueryClient();

  return useMutation<
    void,
    Error,
    { doubtId: string; answerId: string; userId: string; body: string }
  >({
    mutationFn: async ({ answerId, userId, body }) => {
      const supabase = getSupabaseClient();
      // Strictly send only column-level GRANT UPDATE field (`body`)
      const { error } = await supabase
        .from('answers')
        .update({ body: body.trim() })
        .eq('id', answerId)
        .eq('author_id', userId)
        .select('id')
        .single();

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.detail(vars.doubtId) });
    },
  });
}

export function useSoftDeleteAnswer() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { doubtId: string; answerId: string }>({
    mutationFn: async ({ answerId }) => {
      const supabase = getSupabaseClient();
      const { data: paths, error } = await supabase.rpc('soft_delete_answer', {
        p_answer_id: answerId,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (Array.isArray(paths) && paths.length > 0) {
        await bestEffortRemoveStorageFiles(paths);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.detail(vars.doubtId) });
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.all });
    },
  });
}

export function useToggleDoubtVote() {
  const queryClient = useQueryClient();

  return useMutation<
    { voted: boolean; vote_count: number },
    Error,
    { targetType: 'doubt' | 'answer'; targetId: string; doubtId: string }
  >({
    mutationFn: async ({ targetType, targetId }) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('toggle_vote', {
        p_target_type: targetType,
        p_target_id: targetId,
      });

      if (error) {
        throw new Error(error.message);
      }

      const raw = (data ?? {}) as { voted?: boolean; vote_count?: number };
      return {
        voted: Boolean(raw.voted),
        vote_count: Number(raw.vote_count ?? 0),
      };
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.detail(vars.doubtId) });
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.all });
    },
  });
}

export function useAcceptAnswer() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { doubtId: string; answerId: string | null }>({
    mutationFn: async ({ doubtId, answerId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('accept_answer', {
        p_doubt_id: doubtId,
        p_answer_id: answerId ?? undefined,
      });

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.detail(vars.doubtId) });
      void queryClient.invalidateQueries({ queryKey: DOUBTS_KEYS.all });
    },
  });
}

export function useReportDoubtContent() {
  return useMutation<
    void,
    Error,
    { targetType: 'doubt' | 'answer'; targetId: string; reason: string }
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

/**
 * Subscribe to Realtime changes on `public.answers` scoped to a single doubt,
 * returning an unmount cleanup callback.
 */
export function subscribeToDoubtAnswers(
  doubtId: string,
  onChange: () => void
): () => void {
  const supabase = getSupabaseClient();
  const channel = supabase
    .channel(`doubt-answers:${doubtId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'answers',
        filter: `doubt_id=eq.${doubtId}`,
      },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
