import type { Database } from '../../types/database';

export type ProjectRow = Database['public']['Tables']['projects']['Row'];
export type TeamRow = Database['public']['Tables']['teams']['Row'];
export type TeamMemberRow = Database['public']['Tables']['team_members']['Row'];
export type TeamRequestRow = Database['public']['Tables']['team_requests']['Row'];
export type TeamDirectoryViewRow = Database['public']['Views']['teams_directory']['Row'];
export type StudentDirectoryViewRow = Database['public']['Views']['students_directory']['Row'];

export type RequestKind = 'invite' | 'request';
export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface PublicProfileSummary {
  id: string;
  full_name: string | null;
  usn: string | null;
  department: string | null;
  year: number | null;
  bio: string | null;
  skills: string[];
  avatar_url: string | null;
  looking_for_team: boolean;
}

export interface TeamDirectoryItem {
  id: string;
  name: string;
  description: string | null;
  needed_skills: string[];
  looking: boolean;
  max_size: number;
  owner_id: string;
  created_at: string;
  owner_name: string | null;
  owner_usn: string | null;
  owner_department: string | null;
  owner_year: number | null;
  owner_avatar_url: string | null;
  member_count: number;
}

export interface StudentDirectoryItem extends PublicProfileSummary {
  created_at: string | null;
  projects: ProjectRow[];
}

export interface TeamMemberWithProfile {
  team_id: string;
  user_id: string;
  role: string;
  joined_at: string;
  profile: PublicProfileSummary;
}

export interface TeamRequestWithMeta {
  id: string;
  team_id: string;
  user_id: string;
  kind: RequestKind;
  status: RequestStatus;
  message: string | null;
  created_at: string;
  responded_at: string | null;
  team: {
    id: string;
    name: string;
    owner_id: string;
    looking: boolean;
    max_size: number;
  };
  student: PublicProfileSummary;
}

export interface TeamDetailData {
  team: TeamDirectoryItem;
  members: TeamMemberWithProfile[];
  myRequests: TeamRequestWithMeta[];
}
