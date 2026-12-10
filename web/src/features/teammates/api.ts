import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient } from '../../lib/supabase';
import type { ProjectFormValues, TeamFormValues } from './schemas';
import type {
  ProjectRow,
  PublicProfileSummary,
  RequestKind,
  RequestStatus,
  StudentDirectoryItem,
  StudentDirectoryViewRow,
  TeamDetailData,
  TeamDirectoryItem,
  TeamDirectoryViewRow,
  TeamMemberWithProfile,
  TeamRequestWithMeta,
} from './types';

export const TEAMMATES_PAGE_SIZE = 20;

export const TEAMMATES_KEYS = {
  all: ['teammates'] as const,
  projects: (userId: string) => ['teammates', 'projects', userId] as const,
  teams: (params: TeamsQueryParams) => ['teammates', 'teams', params] as const,
  students: (params: StudentsQueryParams) => ['teammates', 'students', params] as const,
  myTeams: (userId: string) => ['teammates', 'my-teams', userId] as const,
  teamDetail: (teamId: string) => ['teammates', 'team', teamId] as const,
  memberContacts: (teamId: string) => ['teammates', 'member-contacts', teamId] as const,
  inbox: (userId: string) => ['teammates', 'inbox', userId] as const,
};

export interface TeamsQueryParams {
  search: string;
  skill: string;
  lookingOnly: boolean;
  page: number;
}

export interface StudentsQueryParams {
  search: string;
  skill: string;
  department: string;
  year: string;
  page: number;
}

export interface PaginatedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

function sanitizePostgrestToken(raw: string): string {
  return raw.replace(/[,()%_*]/g, ' ').replace(/\s+/g, ' ').trim();
}

function toTeamDirectoryItem(row: TeamDirectoryViewRow): TeamDirectoryItem {
  return {
    id: row.id ?? '',
    name: row.name ?? 'Team',
    description: row.description ?? null,
    needed_skills: row.needed_skills ?? [],
    looking: Boolean(row.looking),
    max_size: row.max_size ?? 4,
    owner_id: row.owner_id ?? '',
    created_at: row.created_at ?? new Date().toISOString(),
    owner_name: row.owner_name ?? null,
    owner_usn: row.owner_usn ?? null,
    owner_department: row.owner_department ?? null,
    owner_year: row.owner_year ?? null,
    owner_avatar_url: row.owner_avatar_url ?? null,
    member_count: Number(row.member_count ?? 0),
  };
}

function toPublicProfile(row: {
  id: string;
  full_name: string | null;
  usn: string | null;
  department: string | null;
  year: number | null;
  bio: string | null;
  skills: string[] | null;
  avatar_url: string | null;
  looking_for_team: boolean;
}): PublicProfileSummary {
  return {
    id: row.id,
    full_name: row.full_name,
    usn: row.usn,
    department: row.department,
    year: row.year,
    bio: row.bio,
    skills: row.skills ?? [],
    avatar_url: row.avatar_url,
    looking_for_team: row.looking_for_team,
  };
}

// ============================================================================
// Portfolio Projects (Profile + Student Cards)
// ============================================================================
export function useUserProjects(userId: string | undefined) {
  return useQuery<ProjectRow[], Error>({
    queryKey: TEAMMATES_KEYS.projects(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return [];
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation<ProjectRow, Error, { userId: string; values: ProjectFormValues }>({
    mutationFn: async ({ userId, values }) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('projects')
        .insert({
          owner_id: userId,
          title: values.title.trim(),
          description: values.description?.trim() || null,
          tech: values.tech,
          repo_url: values.repo_url.trim() || null,
          live_url: values.live_url.trim() || null,
        })
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation<ProjectRow, Error, { projectId: string; values: ProjectFormValues }>({
    mutationFn: async ({ projectId, values }) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('projects')
        .update({
          title: values.title.trim(),
          description: values.description?.trim() || null,
          tech: values.tech,
          repo_url: values.repo_url.trim() || null,
          live_url: values.live_url.trim() || null,
        })
        .eq('id', projectId)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { projectId: string }>({
    mutationFn: async ({ projectId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', projectId)
        .select('id')
        .single();

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

// ============================================================================
// Teams Directory (Paginated 20/page server-side)
// ============================================================================
export function useTeamsDirectory(params: TeamsQueryParams) {
  return useQuery<PaginatedResult<TeamDirectoryItem>, Error>({
    queryKey: TEAMMATES_KEYS.teams(params),
    queryFn: async () => {
      const supabase = getSupabaseClient();
      const from = params.page * TEAMMATES_PAGE_SIZE;
      const to = from + TEAMMATES_PAGE_SIZE - 1;

      let query = supabase.from('teams_directory').select('*', { count: 'exact' });

      if (params.lookingOnly) {
        query = query.eq('looking', true);
      }

      const cleanSkill = sanitizePostgrestToken(params.skill).toLowerCase();
      if (cleanSkill) {
        query = query.ilike('skills_search', `%${cleanSkill}%`);
      }

      const cleanSearch = sanitizePostgrestToken(params.search);
      if (cleanSearch) {
        query = query.or(
          `name.ilike.%${cleanSearch}%,description.ilike.%${cleanSearch}%,skills_search.ilike.%${cleanSearch.toLowerCase()}%`
        );
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) throw new Error(error.message);

      return {
        items: (data ?? []).map(toTeamDirectoryItem),
        totalCount: count ?? 0,
        page: params.page,
        pageSize: TEAMMATES_PAGE_SIZE,
      };
    },
  });
}

// ============================================================================
// Students Directory (Paginated 20/page server-side, opt-in only, no email/phone)
// ============================================================================
export function useStudentsDirectory(params: StudentsQueryParams) {
  return useQuery<PaginatedResult<StudentDirectoryItem>, Error>({
    queryKey: TEAMMATES_KEYS.students(params),
    queryFn: async () => {
      const supabase = getSupabaseClient();
      const from = params.page * TEAMMATES_PAGE_SIZE;
      const to = from + TEAMMATES_PAGE_SIZE - 1;

      let query = supabase.from('students_directory').select('*', { count: 'exact' });

      if (params.department && params.department !== 'all') {
        query = query.eq('department', params.department);
      }

      if (params.year && params.year !== 'all') {
        const parsedYear = Number(params.year);
        if (!Number.isNaN(parsedYear)) {
          query = query.eq('year', parsedYear);
        }
      }

      const cleanSkill = sanitizePostgrestToken(params.skill).toLowerCase();
      if (cleanSkill) {
        query = query.ilike('skills_search', `%${cleanSkill}%`);
      }

      const cleanSearch = sanitizePostgrestToken(params.search);
      if (cleanSearch) {
        query = query.or(
          `full_name.ilike.%${cleanSearch}%,usn.ilike.%${cleanSearch}%,bio.ilike.%${cleanSearch}%,skills_search.ilike.%${cleanSearch.toLowerCase()}%`
        );
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) throw new Error(error.message);

      const rows: StudentDirectoryViewRow[] = data ?? [];
      const studentIds = rows.map((r) => r.id).filter((id): id is string => Boolean(id));

      const projectsByOwner = new Map<string, ProjectRow[]>();
      if (studentIds.length > 0) {
        const { data: projRows, error: projError } = await supabase
          .from('projects')
          .select('*')
          .in('owner_id', studentIds)
          .order('created_at', { ascending: false });

        if (projError) throw new Error(projError.message);

        for (const p of projRows ?? []) {
          const existing = projectsByOwner.get(p.owner_id) ?? [];
          existing.push(p);
          projectsByOwner.set(p.owner_id, existing);
        }
      }

      const items: StudentDirectoryItem[] = rows.map((row) => {
        const id = row.id ?? '';
        return {
          id,
          full_name: row.full_name ?? null,
          usn: row.usn ?? null,
          department: row.department ?? null,
          year: row.year ?? null,
          bio: row.bio ?? null,
          skills: row.skills ?? [],
          avatar_url: row.avatar_url ?? null,
          looking_for_team: Boolean(row.looking_for_team),
          created_at: row.created_at ?? null,
          projects: projectsByOwner.get(id) ?? [],
        };
      });

      return {
        items,
        totalCount: count ?? 0,
        page: params.page,
        pageSize: TEAMMATES_PAGE_SIZE,
      };
    },
  });
}

// ============================================================================
// My Teams & Team Detail
// ============================================================================
export function useMyTeams(userId: string | undefined) {
  return useQuery<TeamDirectoryItem[], Error>({
    queryKey: TEAMMATES_KEYS.myTeams(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return [];
      const supabase = getSupabaseClient();
      const { data: memberships, error: memError } = await supabase
        .from('team_members')
        .select('team_id')
        .eq('user_id', userId);

      if (memError) throw new Error(memError.message);
      const teamIds = (memberships ?? []).map((m) => m.team_id);
      if (teamIds.length === 0) return [];

      const { data: teams, error: teamsError } = await supabase
        .from('teams_directory')
        .select('*')
        .in('id', teamIds)
        .order('created_at', { ascending: false });

      if (teamsError) throw new Error(teamsError.message);
      return (teams ?? []).map(toTeamDirectoryItem);
    },
  });
}

export function useTeamDetail(teamId: string | undefined) {
  return useQuery<TeamDetailData, Error>({
    queryKey: TEAMMATES_KEYS.teamDetail(teamId ?? ''),
    enabled: Boolean(teamId),
    queryFn: async () => {
      if (!teamId) throw new Error('Missing team ID');
      const supabase = getSupabaseClient();

      const [
        { data: teamRow, error: teamError },
        { data: memberRows, error: membersError },
        { data: requestRows, error: requestsError },
      ] = await Promise.all([
        supabase.from('teams_directory').select('*').eq('id', teamId).maybeSingle(),
        supabase
          .from('team_members')
          .select(
            'team_id, user_id, role, joined_at, profile:profiles!team_members_user_id_fkey(id, full_name, usn, department, year, bio, skills, avatar_url, looking_for_team)'
          )
          .eq('team_id', teamId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('team_requests')
          .select(
            'id, team_id, user_id, kind, status, message, created_at, responded_at, student:profiles!team_requests_user_id_fkey(id, full_name, usn, department, year, bio, skills, avatar_url, looking_for_team)'
          )
          .eq('team_id', teamId)
          .order('created_at', { ascending: false }),
      ]);

      if (teamError) throw new Error(teamError.message);
      if (membersError) throw new Error(membersError.message);
      if (requestsError) throw new Error(requestsError.message);
      if (!teamRow) throw new Error('Team not found.');

      const team = toTeamDirectoryItem(teamRow);

      const members: TeamMemberWithProfile[] = (memberRows ?? []).map((row) => ({
        team_id: row.team_id,
        user_id: row.user_id,
        role: row.role,
        joined_at: row.joined_at,
        profile: toPublicProfile(row.profile),
      }));

      const myRequests: TeamRequestWithMeta[] = (requestRows ?? []).map((row) => ({
        id: row.id,
        team_id: row.team_id,
        user_id: row.user_id,
        kind: row.kind as RequestKind,
        status: row.status as RequestStatus,
        message: row.message,
        created_at: row.created_at,
        responded_at: row.responded_at,
        team: {
          id: team.id,
          name: team.name,
          owner_id: team.owner_id,
          looking: team.looking,
          max_size: team.max_size,
        },
        student: toPublicProfile(row.student),
      }));

      return { team, members, myRequests };
    },
  });
}

// ============================================================================
// Inbox & Pending Badge Count
// ============================================================================
export function useTeamInbox(userId: string | undefined) {
  return useQuery<{
    incoming: TeamRequestWithMeta[];
    outgoing: TeamRequestWithMeta[];
    pendingIncomingCount: number;
  }, Error>({
    queryKey: TEAMMATES_KEYS.inbox(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return { incoming: [], outgoing: [], pendingIncomingCount: 0 };
      const supabase = getSupabaseClient();

      const { data, error } = await supabase
        .from('team_requests')
        .select(
          'id, team_id, user_id, kind, status, message, created_at, responded_at, team:teams!team_requests_team_id_fkey(id, name, owner_id, looking, max_size), student:profiles!team_requests_user_id_fkey(id, full_name, usn, department, year, bio, skills, avatar_url, looking_for_team)'
        )
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);

      const all: TeamRequestWithMeta[] = (data ?? []).map((row) => ({
        id: row.id,
        team_id: row.team_id,
        user_id: row.user_id,
        kind: row.kind as RequestKind,
        status: row.status as RequestStatus,
        message: row.message,
        created_at: row.created_at,
        responded_at: row.responded_at,
        team: {
          id: row.team.id,
          name: row.team.name,
          owner_id: row.team.owner_id,
          looking: row.team.looking,
          max_size: row.team.max_size,
        },
        student: toPublicProfile(row.student),
      }));

      const incoming = all.filter(
        (req) =>
          (req.kind === 'request' && req.team.owner_id === userId) ||
          (req.kind === 'invite' && req.user_id === userId)
      );

      const outgoing = all.filter(
        (req) =>
          (req.kind === 'request' && req.user_id === userId) ||
          (req.kind === 'invite' && req.team.owner_id === userId)
      );

      const pendingIncomingCount = incoming.filter((r) => r.status === 'pending').length;

      return { incoming, outgoing, pendingIncomingCount };
    },
  });
}

// ============================================================================
// Team & Request RPC Mutations
// ============================================================================
export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, TeamFormValues>({
    mutationFn: async (values) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('create_team', {
        p_name: values.name.trim(),
        p_description: values.description?.trim() || undefined,
        p_needed_skills: values.needed_skills,
        p_looking: values.looking,
        p_max_size: values.max_size,
      });

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { teamId: string; values: TeamFormValues }>({
    mutationFn: async ({ teamId, values }) => {
      const supabase = getSupabaseClient();
      // Column-level UPDATE grant: only send allowed columns (never owner_id)
      const { error } = await supabase
        .from('teams')
        .update({
          name: values.name.trim(),
          description: values.description?.trim() || null,
          needed_skills: values.needed_skills,
          looking: values.looking,
          max_size: values.max_size,
        })
        .eq('id', teamId)
        .select('id')
        .single();

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { teamId: string }>({
    mutationFn: async ({ teamId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('teams')
        .delete()
        .eq('id', teamId)
        .select('id')
        .single();

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useSendTeamRequest() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, { teamId: string; message?: string }>({
    mutationFn: async ({ teamId, message }) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('send_team_request', {
        p_team_id: teamId,
        p_message: message?.trim() || undefined,
      });

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useSendTeamInvite() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, { teamId: string; studentId: string; message?: string }>({
    mutationFn: async ({ teamId, studentId, message }) => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('send_team_invite', {
        p_team_id: teamId,
        p_student_id: studentId,
        p_message: message?.trim() || undefined,
      });

      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useRespondToRequest() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { requestId: string; action: 'accept' | 'decline' }>({
    mutationFn: async ({ requestId, action }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('respond_to_request', {
        p_request_id: requestId,
        p_action: action,
      });

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useCancelRequest() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { requestId: string }>({
    mutationFn: async ({ requestId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('cancel_request', {
        p_request_id: requestId,
      });

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useLeaveTeam() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { teamId: string }>({
    mutationFn: async ({ teamId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('leave_team', {
        p_team_id: teamId,
      });

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { teamId: string; memberId: string }>({
    mutationFn: async ({ teamId, memberId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('remove_member', {
        p_team_id: teamId,
        p_member_id: memberId,
      });

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useTransferOwnership() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { teamId: string; newOwnerId: string }>({
    mutationFn: async ({ teamId, newOwnerId }) => {
      const supabase = getSupabaseClient();
      const { error } = await supabase.rpc('transfer_ownership', {
        p_team_id: teamId,
        p_new_owner_id: newOwnerId,
      });

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEAMMATES_KEYS.all });
    },
  });
}

export function useTeamMemberContacts(teamId: string | undefined, isMember: boolean) {
  return useQuery<Record<string, string>, Error>({
    queryKey: TEAMMATES_KEYS.memberContacts(teamId ?? ''),
    enabled: Boolean(teamId && isMember),
    staleTime: 60_000,
    queryFn: async () => {
      if (!teamId) return {};
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc('get_team_member_contacts', {
        p_team_id: teamId,
      });

      if (error) throw new Error(error.message);

      const contacts: Record<string, string> = {};
      for (const row of data ?? []) {
        if (row.user_id && row.email) {
          contacts[row.user_id] = row.email;
        }
      }
      return contacts;
    },
  });
}
