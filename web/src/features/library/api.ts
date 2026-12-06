import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as tus from 'tus-js-client';
import { getSupabaseClient } from '../../lib/supabase';
import type { Json } from '../../types/database';
import type { ResourceTypeValue } from './schemas';
import type {
  ResourceDetailData,
  ResourceItemRow,
  ResourceStatsViewRow,
  ResourceSummary,
  SubjectRow,
} from './types';

export const LIBRARY_KEYS = {
  subjects: ['library', 'subjects'] as const,
  subjectResources: (subjectId: string) => ['library', 'resources', 'subject', subjectId] as const,
  myUploads: (userId: string) => ['library', 'resources', 'mine', userId] as const,
  savedResources: (userId: string) => ['library', 'resources', 'saved', userId] as const,
  resourceDetail: (resourceId: string) => ['library', 'resource', resourceId] as const,
};

const VALID_TYPES = new Set<string>(['notes', 'pyq', 'ppt', 'book', 'placement', 'link']);

function toResourceSummary(row: ResourceStatsViewRow): ResourceSummary {
  const rawType = row.type ?? 'notes';
  const type: ResourceTypeValue = VALID_TYPES.has(rawType)
    ? (rawType as ResourceTypeValue)
    : 'notes';

  return {
    id: row.id ?? '',
    title: row.title ?? '',
    description: row.description ?? null,
    subject_id: row.subject_id ?? '',
    type,
    tags: row.tags ?? [],
    uploader_id: row.uploader_id ?? '',
    is_hidden: Boolean(row.is_hidden),
    created_at: row.created_at ?? new Date().toISOString(),
    updated_at: row.updated_at ?? row.created_at ?? new Date().toISOString(),
    uploader_name: row.uploader_name ?? null,
    uploader_usn: row.uploader_usn ?? null,
    uploader_department: row.uploader_department ?? null,
    uploader_year: row.uploader_year ?? null,
    subject_name: row.subject_name ?? 'Subject',
    subject_year: row.subject_year ?? 1,
    subject_cycle: row.subject_cycle ?? null,
    vote_count: Number(row.vote_count ?? 0),
    item_count: Number(row.item_count ?? 0),
    has_voted: Boolean(row.has_voted),
    has_bookmarked: Boolean(row.has_bookmarked),
  };
}

export function useSubjects() {
  return useQuery<SubjectRow[], Error>({
    queryKey: LIBRARY_KEYS.subjects,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .order('year', { ascending: true })
        .order('sort_order', { ascending: true });

      if (error) {
        throw new Error(error.message);
      }
      return data ?? [];
    },
  });
}

export function useSubjectResources(subjectId: string | undefined) {
  return useQuery<ResourceSummary[], Error>({
    queryKey: LIBRARY_KEYS.subjectResources(subjectId ?? ''),
    enabled: Boolean(subjectId),
    queryFn: async () => {
      if (!subjectId) return [];
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('resources_with_stats')
        .select('*')
        .eq('subject_id', subjectId)
        .order('created_at', { ascending: false });

      if (error) {
        throw new Error(error.message);
      }
      return (data ?? []).map(toResourceSummary);
    },
  });
}

export function useMyUploads(userId: string | undefined) {
  return useQuery<ResourceSummary[], Error>({
    queryKey: LIBRARY_KEYS.myUploads(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return [];
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('resources_with_stats')
        .select('*')
        .eq('uploader_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        throw new Error(error.message);
      }
      return (data ?? []).map(toResourceSummary);
    },
  });
}

export function useSavedResources(userId: string | undefined) {
  return useQuery<ResourceSummary[], Error>({
    queryKey: LIBRARY_KEYS.savedResources(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return [];
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('resources_with_stats')
        .select('*')
        .eq('has_bookmarked', true)
        .order('created_at', { ascending: false });

      if (error) {
        throw new Error(error.message);
      }
      return (data ?? []).map(toResourceSummary);
    },
  });
}

export function useResourceDetail(resourceId: string | undefined) {
  return useQuery<ResourceDetailData, Error>({
    queryKey: LIBRARY_KEYS.resourceDetail(resourceId ?? ''),
    enabled: Boolean(resourceId),
    queryFn: async () => {
      if (!resourceId) {
        throw new Error('Missing resource ID');
      }
      const supabase = getSupabaseClient();

      const [{ data: resourceRow, error: resourceError }, { data: itemRows, error: itemsError }] =
        await Promise.all([
          supabase.from('resources_with_stats').select('*').eq('id', resourceId).maybeSingle(),
          supabase
            .from('resource_items')
            .select('*')
            .eq('resource_id', resourceId)
            .order('created_at', { ascending: true }),
        ]);

      if (resourceError) throw new Error(resourceError.message);
      if (itemsError) throw new Error(itemsError.message);
      if (!resourceRow) throw new Error('Resource not found or you do not have access.');

      return {
        resource: toResourceSummary(resourceRow),
        items: itemRows ?? [],
      };
    },
  });
}

export async function getSignedPdfUrl(filePath: string): Promise<string> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage.from('resources').createSignedUrl(filePath, 3600);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate PDF access URL.');
  }
  return data.signedUrl;
}

export function useToggleVote() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { resourceId: string; currentlyVoted: boolean; userId: string }>({
    mutationFn: async ({ resourceId, currentlyVoted, userId }) => {
      const supabase = getSupabaseClient();
      if (currentlyVoted) {
        const { error } = await supabase
          .from('resource_votes')
          .delete()
          .eq('resource_id', resourceId)
          .eq('user_id', userId);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from('resource_votes')
          .insert({ resource_id: resourceId, user_id: userId });
        if (error && error.code !== '23505') {
          throw new Error(error.message);
        }
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['library'] });
    },
  });
}

export function useToggleBookmark() {
  const queryClient = useQueryClient();

  return useMutation<
    void,
    Error,
    { resourceId: string; currentlyBookmarked: boolean; userId: string }
  >({
    mutationFn: async ({ resourceId, currentlyBookmarked, userId }) => {
      const supabase = getSupabaseClient();
      if (currentlyBookmarked) {
        const { error } = await supabase
          .from('resource_bookmarks')
          .delete()
          .eq('resource_id', resourceId)
          .eq('user_id', userId);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from('resource_bookmarks')
          .insert({ resource_id: resourceId, user_id: userId });
        if (error && error.code !== '23505') {
          throw new Error(error.message);
        }
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['library'] });
    },
  });
}

export function useSubmitReport() {
  return useMutation<void, Error, { resourceId: string; reason: string; userId: string }>({
    mutationFn: async ({ resourceId, reason, userId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.from('reports').insert({
        target_type: 'resource',
        target_id: resourceId,
        reporter_id: userId,
        reason: reason.trim(),
      });

      if (error) {
        if (error.code === '23505') {
          throw new Error('You have already reported this resource.');
        }
        throw new Error(error.message);
      }
    },
  });
}

export interface PendingPdfUpload {
  file: File;
  label: string;
}

export interface ExistingFileItem {
  file_path: string;
  label: string;
  size_bytes: number;
}

export interface LinkItemPayload {
  label: string;
  url: string;
}

export interface SaveResourceInput {
  userId: string;
  subject_id: string;
  title: string;
  description: string;
  type: ResourceTypeValue;
  tags: string[];
  newFiles: PendingPdfUpload[];
  links: LinkItemPayload[];
}

export interface UpdateResourceInput extends SaveResourceInput {
  resourceId: string;
  keptFiles: ExistingFileItem[];
  removedFilePaths: string[];
}

function getTusUploadEndpoint(): string {
  const rawUrl = (import.meta.env.VITE_SUPABASE_URL?.trim() || '').replace(/\/+$/, '');
  const storageUrl = rawUrl.includes('.supabase.co')
    ? rawUrl.replace('.supabase.co', '.storage.supabase.co')
    : rawUrl;
  return `${storageUrl}/storage/v1/upload/resumable`;
}

function uploadSinglePdfResumable(
  accessToken: string,
  filePath: string,
  entry: PendingPdfUpload
): Promise<void> {
  const endpoint = getTusUploadEndpoint();

  return new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(entry.file, {
      endpoint,
      retryDelays: [0, 1000, 3000, 5000],
      headers: {
        authorization: `Bearer ${accessToken}`,
        'x-upsert': 'false',
      },
      uploadDataDuringCreation: true,
      storeFingerprintForResuming: false,
      removeFingerprintOnSuccess: true,
      chunkSize: 6 * 1024 * 1024, // Supabase Storage TUS requires 6 MB chunks
      metadata: {
        bucketName: 'resources',
        objectName: filePath,
        contentType: 'application/pdf',
        cacheControl: '3600',
      },
      onError: (err) => {
        const message = err instanceof Error ? err.message : 'Upload failed';
        reject(new Error(`Failed to upload "${entry.label}": ${message}`));
      },
      onSuccess: () => {
        resolve();
      },
    });

    upload.start();
  });
}

async function uploadPdfBatch(
  userId: string,
  files: PendingPdfUpload[]
): Promise<{ uploadedPaths: string[]; fileItems: ExistingFileItem[] }> {
  const supabase = getSupabaseClient();
  const uploadedPaths: string[] = [];
  const fileItems: ExistingFileItem[] = [];

  if (files.length === 0) {
    return { uploadedPaths, fileItems };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error(sessionError?.message || 'Your session expired. Please sign in again.');
  }

  try {
    for (const entry of files) {
      const filePath = `${userId}/${crypto.randomUUID()}.pdf`;
      await uploadSinglePdfResumable(session.access_token, filePath, entry);

      uploadedPaths.push(filePath);
      fileItems.push({
        file_path: filePath,
        label: entry.label,
        size_bytes: entry.file.size,
      });
    }
    return { uploadedPaths, fileItems };
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from('resources').remove(uploadedPaths);
    }
    throw err;
  }
}

function buildRpcItemsPayload(
  files: ExistingFileItem[],
  links: LinkItemPayload[]
): Json[] {
  const filePayloads: Json[] = files.map((file) => ({
    kind: 'file',
    file_path: file.file_path,
    label: file.label,
    size_bytes: file.size_bytes,
  }));

  const linkPayloads: Json[] = links.map((link) => ({
    kind: 'link',
    url: link.url.trim(),
    label: link.label.trim(),
  }));

  return [...filePayloads, ...linkPayloads];
}

export function useCreateResource() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, SaveResourceInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      const { uploadedPaths, fileItems } = await uploadPdfBatch(input.userId, input.newFiles);
      const itemsJson = buildRpcItemsPayload(fileItems, input.links);

      const { data, error } = await supabase.rpc('create_resource_with_items', {
        p_title: input.title,
        p_description: input.description,
        p_subject_id: input.subject_id,
        p_type: input.type,
        p_tags: input.tags,
        p_items: itemsJson,
      });

      if (error) {
        if (uploadedPaths.length > 0) {
          await supabase.storage.from('resources').remove(uploadedPaths);
        }
        throw new Error(error.message);
      }

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['library'] });
    },
  });
}

export function useUpdateResource() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, UpdateResourceInput>({
    mutationFn: async (input) => {
      const supabase = getSupabaseClient();
      const { uploadedPaths, fileItems: newlyUploadedItems } = await uploadPdfBatch(
        input.userId,
        input.newFiles
      );

      const mergedFiles = [...input.keptFiles, ...newlyUploadedItems];
      const itemsJson = buildRpcItemsPayload(mergedFiles, input.links);

      const { data, error } = await supabase.rpc('update_resource_with_items', {
        p_resource_id: input.resourceId,
        p_title: input.title,
        p_description: input.description,
        p_subject_id: input.subject_id,
        p_type: input.type,
        p_tags: input.tags,
        p_items: itemsJson,
      });

      if (error) {
        if (uploadedPaths.length > 0) {
          await supabase.storage.from('resources').remove(uploadedPaths);
        }
        throw new Error(error.message);
      }

      // Only remove deleted storage files AFTER the database update succeeds
      if (input.removedFilePaths.length > 0) {
        await supabase.storage.from('resources').remove(input.removedFilePaths);
      }

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['library'] });
    },
  });
}

export function useDeleteResource() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { resourceId: string }>({
    mutationFn: async ({ resourceId }) => {
      const supabase = getSupabaseClient();

      // 1. Collect attached PDF storage paths prior to deleting DB rows
      const { data: items, error: fetchError } = await supabase
        .from('resource_items')
        .select('file_path, kind')
        .eq('resource_id', resourceId);

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      const filePaths = (items ?? [])
        .filter((item): item is Pick<ResourceItemRow, 'file_path' | 'kind'> & { file_path: string } =>
          item.kind === 'file' && typeof item.file_path === 'string' && item.file_path.length > 0
        )
        .map((item) => item.file_path);

      // 2. Delete the resource row first (cascades resource_items); verify ownership via .single()
      const { error: deleteError } = await supabase
        .from('resources')
        .delete()
        .eq('id', resourceId)
        .select('id')
        .single();

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      // 3. Only after DB deletion succeeds, remove files from Storage
      if (filePaths.length > 0) {
        await supabase.storage.from('resources').remove(filePaths);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['library'] });
    },
  });
}
