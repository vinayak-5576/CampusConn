import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderGit2,
  Github,
  Inbox,
  Plus,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { RVCE_DEPARTMENTS } from '../auth/schemas';
import { useSession } from '../auth/AuthContext';
import {
  TEAMMATES_PAGE_SIZE,
  useCancelRequest,
  useMyTeams,
  useRespondToRequest,
  useSendTeamInvite,
  useStudentsDirectory,
  useTeamInbox,
  useTeamsDirectory,
} from './api';
import { CreateTeamModal } from './components/CreateTeamModal';
import type { StudentDirectoryItem, TeamRequestWithMeta } from './types';

type TeammatesTab = 'teams' | 'students' | 'inbox' | 'my-teams';

function StatusBadge({ status }: { status: TeamRequestWithMeta['status'] }) {
  const styles: Record<TeamRequestWithMeta['status'], string> = {
    pending: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
    accepted: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
    declined: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
    cancelled: 'bg-cream-200 text-navy-600 dark:bg-navy-800 dark:text-cream-400',
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${styles[status]}`}>
      {status}
    </span>
  );
}

export const TeammatesPage: React.FC = () => {
  const { user } = useSession();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab: TeammatesTab =
    tabParam === 'students' || tabParam === 'inbox' || tabParam === 'my-teams'
      ? tabParam
      : 'teams';

  // Teams search/filter/pagination state
  const [teamSearch, setTeamSearch] = useState('');
  const [teamSkill, setTeamSkill] = useState('');
  const [lookingOnly, setLookingOnly] = useState(true);
  const [teamsPage, setTeamsPage] = useState(0);

  // Students search/filter/pagination state
  const [studentSearch, setStudentSearch] = useState('');
  const [studentSkill, setStudentSkill] = useState('');
  const [studentDept, setStudentDept] = useState('all');
  const [studentYear, setStudentYear] = useState('all');
  const [studentsPage, setStudentsPage] = useState(0);

  // Create team & invite modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [pendingInviteStudent, setPendingInviteStudent] =
    useState<StudentDirectoryItem | null>(null);
  const [inviteTarget, setInviteTarget] = useState<StudentDirectoryItem | null>(null);
  const [inviteTeamId, setInviteTeamId] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const teamsQuery = useTeamsDirectory({
    search: teamSearch,
    skill: teamSkill,
    lookingOnly,
    page: teamsPage,
  });

  const studentsQuery = useStudentsDirectory({
    search: studentSearch,
    skill: studentSkill,
    department: studentDept,
    year: studentYear,
    page: studentsPage,
  });

  const myTeamsQuery = useMyTeams(user?.id);
  const inboxQuery = useTeamInbox(user?.id);

  const sendInvite = useSendTeamInvite();
  const respondToRequest = useRespondToRequest();
  const cancelRequest = useCancelRequest();

  const myOwnedOpenTeams = useMemo(
    () =>
      (myTeamsQuery.data ?? []).filter(
        (t) => t.owner_id === user?.id && t.looking && t.member_count < t.max_size
      ),
    [myTeamsQuery.data, user?.id]
  );

  const setTab = (next: TeammatesTab) => {
    setActionFeedback(null);
    const params = new URLSearchParams(searchParams);
    if (next === 'teams') {
      params.delete('tab');
    } else {
      params.set('tab', next);
    }
    setSearchParams(params, { replace: true });
  };

  const openInviteModal = (student: StudentDirectoryItem) => {
    setActionFeedback(null);
    setInviteTarget(student);
    setInviteTeamId(myOwnedOpenTeams[0]?.id ?? '');
    setInviteMessage('');
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteTarget || !inviteTeamId) return;
    setActionFeedback(null);
    try {
      await sendInvite.mutateAsync({
        teamId: inviteTeamId,
        studentId: inviteTarget.id,
        message: inviteMessage,
      });
      setInviteTarget(null);
      setActionFeedback({
        type: 'success',
        text: `Invite sent to ${inviteTarget.full_name || 'student'}.`,
      });
    } catch (err: unknown) {
      setActionFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send invite.',
      });
    }
  };

  const handleRespond = async (requestId: string, action: 'accept' | 'decline') => {
    setActionFeedback(null);
    try {
      await respondToRequest.mutateAsync({ requestId, action });
      setActionFeedback({
        type: 'success',
        text: action === 'accept' ? 'Accepted and updated team roster!' : 'Request declined.',
      });
    } catch (err: unknown) {
      setActionFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to respond to request.',
      });
    }
  };

  const handleCancel = async (requestId: string) => {
    setActionFeedback(null);
    try {
      await cancelRequest.mutateAsync({ requestId });
      setActionFeedback({ type: 'success', text: 'Request cancelled.' });
    } catch (err: unknown) {
      setActionFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to cancel request.',
      });
    }
  };

  const pendingCount = inboxQuery.data?.pendingIncomingCount ?? 0;

  const teamsTotalPages = Math.max(
    1,
    Math.ceil((teamsQuery.data?.totalCount ?? 0) / TEAMMATES_PAGE_SIZE)
  );
  const studentsTotalPages = Math.max(
    1,
    Math.ceil((studentsQuery.data?.totalCount ?? 0) / TEAMMATES_PAGE_SIZE)
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-100 px-3 py-1 text-[11px] font-bold text-coral-600 dark:bg-coral-500/20 dark:text-coral-300">
            <Users className="h-3.5 w-3.5" />
            <span>Project Teammate Finder</span>
          </span>
          <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-navy-900 dark:text-cream-100">
            Find Teammates & Build Together
          </h1>
          <p className="mt-1 text-sm text-navy-600/80 dark:text-cream-300/70">
            Join open RVCE project teams, invite opted-in peers by skill, and manage team rosters.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPendingInviteStudent(null);
            setIsCreateModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-coral-500 px-5 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-coral-600 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Create Team</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-cream-300/80 pb-3 dark:border-navy-800">
        {(
          [
            { id: 'teams', label: 'Teams', icon: Users },
            { id: 'students', label: 'Students', icon: UserPlus },
            { id: 'inbox', label: 'Inbox', icon: Inbox, count: pendingCount },
            { id: 'my-teams', label: 'My Teams', icon: UserCheck },
          ] as Array<{ id: TeammatesTab; label: string; icon: React.ElementType; count?: number }>
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                isActive
                  ? 'bg-navy-900 text-cream-100 shadow-soft dark:bg-coral-500 dark:text-navy-950'
                  : 'bg-cream-50 text-navy-700 border border-cream-300/80 hover:border-coral-400 dark:bg-navy-900 dark:text-cream-300 dark:border-navy-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className="rounded-full bg-coral-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {actionFeedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl p-4 text-xs font-medium ${
            actionFeedback.type === 'success'
              ? 'border border-coral-200 bg-coral-50 text-coral-800 dark:border-coral-900 dark:bg-coral-950/40 dark:text-coral-200'
              : 'border border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          <span>{actionFeedback.text}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: TEAMS */}
      {activeTab === 'teams' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
              <input
                type="text"
                value={teamSearch}
                onChange={(e) => {
                  setTeamSearch(e.target.value);
                  setTeamsPage(0);
                }}
                placeholder="Search team name or project idea..."
                className="w-full rounded-2xl border border-cream-300 bg-cream-50 pl-10 pr-4 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-cream-100"
              />
            </div>

            <div className="sm:col-span-4">
              <input
                type="text"
                value={teamSkill}
                onChange={(e) => {
                  setTeamSkill(e.target.value);
                  setTeamsPage(0);
                }}
                placeholder="Filter by needed skill (e.g. React, ML)"
                className="w-full rounded-2xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-cream-100"
              />
            </div>

            <label className="sm:col-span-3 flex items-center gap-2 rounded-2xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-xs font-bold text-navy-800 cursor-pointer dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200">
              <input
                type="checkbox"
                checked={lookingOnly}
                onChange={(e) => {
                  setLookingOnly(e.target.checked);
                  setTeamsPage(0);
                }}
                className="h-4 w-4 rounded border-cream-300 text-coral-500 focus:ring-coral-500"
              />
              <span>Open teams only</span>
            </label>
          </div>

          {teamsQuery.isLoading ? (
            <div className="flex items-center gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-8 dark:border-navy-800 dark:bg-navy-900">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
              <span className="text-sm text-navy-700 dark:text-cream-300">Loading teams...</span>
            </div>
          ) : teamsQuery.error ? (
            <div className="rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
              <div className="flex items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400">
                <AlertTriangle className="h-4 w-4" />
                <span>{teamsQuery.error.message}</span>
              </div>
              <button
                type="button"
                onClick={() => void teamsQuery.refetch()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : (teamsQuery.data?.items.length ?? 0) === 0 ? (
            <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-10 text-center dark:border-navy-700 dark:bg-navy-900/50">
              <Users className="mx-auto h-10 w-10 text-navy-400 dark:text-cream-400/50" />
              <p className="mt-3 text-sm font-medium text-navy-800 dark:text-cream-200">
                No matching teams found. Create one and recruit teammates!
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {teamsQuery.data?.items.map((team) => (
                  <Link
                    key={team.id}
                    to={`/teammates/${team.id}`}
                    className="group flex flex-col justify-between rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft transition hover:border-coral-400/80 dark:border-navy-800 dark:bg-navy-900 dark:hover:border-coral-500/70"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            team.looking && team.member_count < team.max_size
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-cream-200 text-navy-700 dark:bg-navy-800 dark:text-cream-300'
                          }`}
                        >
                          {team.member_count >= team.max_size
                            ? 'Team Full'
                            : team.looking
                              ? 'Looking for Members'
                              : 'Closed'}
                        </span>
                        <span className="text-xs font-bold text-navy-700 dark:text-cream-200">
                          {team.member_count} / {team.max_size} members
                        </span>
                      </div>

                      <h3 className="font-serif text-xl font-bold text-navy-900 group-hover:text-coral-600 dark:text-cream-100 dark:group-hover:text-coral-300">
                        {team.name}
                      </h3>

                      {team.description && (
                        <p className="text-xs leading-relaxed text-navy-600/80 dark:text-cream-300/70 line-clamp-2">
                          {team.description}
                        </p>
                      )}

                      {team.needed_skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {team.needed_skills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-lg bg-coral-100/80 px-2 py-0.5 text-[11px] font-semibold text-coral-700 dark:bg-coral-500/20 dark:text-coral-300"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-cream-200/80 flex items-center justify-between text-xs dark:border-navy-800">
                      <span className="text-navy-600/80 dark:text-cream-300/60 truncate">
                        Lead: <strong className="text-navy-800 dark:text-cream-200">{team.owner_name || 'RVCE Student'}</strong>
                        {team.owner_department ? ` • ${team.owner_department}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-coral-600 dark:text-coral-400 shrink-0">
                        <span>View</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>

              {teamsTotalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs">
                  <span className="text-navy-600/80 dark:text-cream-300/60">
                    Page {teamsPage + 1} of {teamsTotalPages} ({teamsQuery.data?.totalCount} teams)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={teamsPage === 0}
                      onClick={() => setTeamsPage((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 font-bold text-navy-800 disabled:opacity-50 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={teamsPage + 1 >= teamsTotalPages}
                      onClick={() => setTeamsPage((p) => p + 1)}
                      className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 font-bold text-navy-800 disabled:opacity-50 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: STUDENTS */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="relative sm:col-span-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => {
                  setStudentSearch(e.target.value);
                  setStudentsPage(0);
                }}
                placeholder="Search name, USN, or bio..."
                className="w-full rounded-2xl border border-cream-300 bg-cream-50 pl-10 pr-4 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-cream-100"
              />
            </div>

            <div className="sm:col-span-4">
              <input
                type="text"
                value={studentSkill}
                onChange={(e) => {
                  setStudentSkill(e.target.value);
                  setStudentsPage(0);
                }}
                placeholder="Filter by skill (e.g. Python, Figma)"
                className="w-full rounded-2xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-cream-100"
              />
            </div>

            <div className="sm:col-span-2">
              <select
                value={studentDept}
                onChange={(e) => {
                  setStudentDept(e.target.value);
                  setStudentsPage(0);
                }}
                aria-label="Filter by department"
                className="w-full rounded-2xl border border-cream-300 bg-cream-50 px-3 py-2.5 text-xs font-bold text-navy-800 focus:border-coral-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200"
              >
                <option value="all">All Depts</option>
                {RVCE_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <select
                value={studentYear}
                onChange={(e) => {
                  setStudentYear(e.target.value);
                  setStudentsPage(0);
                }}
                aria-label="Filter by year"
                className="w-full rounded-2xl border border-cream-300 bg-cream-50 px-3 py-2.5 text-xs font-bold text-navy-800 focus:border-coral-500 focus:outline-none dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200"
              >
                <option value="all">All Years</option>
                <option value="1">Year 1</option>
                <option value="2">Year 2</option>
                <option value="3">Year 3</option>
                <option value="4">Year 4</option>
              </select>
            </div>
          </div>

          <p className="text-[11px] text-navy-600/80 dark:text-cream-300/60">
            Showing RVCE students who opted into &ldquo;Looking for a team&rdquo; on their{' '}
            <Link to="/profile" className="font-semibold text-coral-500 hover:underline">
              Profile
            </Link>
            . Contact details remain private.
          </p>

          {studentsQuery.isLoading ? (
            <div className="flex items-center gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-8 dark:border-navy-800 dark:bg-navy-900">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
              <span className="text-sm text-navy-700 dark:text-cream-300">Loading students...</span>
            </div>
          ) : studentsQuery.error ? (
            <div className="rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
              <p className="text-sm font-bold text-red-600 dark:text-red-400">
                {studentsQuery.error.message}
              </p>
              <button
                type="button"
                onClick={() => void studentsQuery.refetch()}
                className="mt-3 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
              >
                Retry
              </button>
            </div>
          ) : (studentsQuery.data?.items.length ?? 0) === 0 ? (
            <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-10 text-center dark:border-navy-700 dark:bg-navy-900/50">
              <UserPlus className="mx-auto h-10 w-10 text-navy-400 dark:text-cream-400/50" />
              <p className="mt-3 text-sm font-medium text-navy-800 dark:text-cream-200">
                No opted-in students match those filters yet.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {studentsQuery.data?.items.map((student) => {
                  const isSelf = student.id === user?.id;
                  return (
                    <div
                      key={student.id}
                      className="flex flex-col justify-between rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft dark:border-navy-800 dark:bg-navy-900 space-y-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {student.avatar_url ? (
                              <img
                                src={student.avatar_url}
                                alt={student.full_name || 'Student'}
                                className="h-11 w-11 rounded-2xl object-cover border border-cream-300 dark:border-navy-700 shrink-0"
                              />
                            ) : (
                              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-900 text-cream-100 font-serif font-bold shrink-0">
                                {(student.full_name || 'R')[0]}
                              </div>
                            )}
                            <div className="min-w-0">
                              <h3 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100 truncate">
                                {student.full_name || 'RVCE Student'}
                                {isSelf && (
                                  <span className="ml-2 text-xs font-sans font-semibold text-coral-500">
                                    (You)
                                  </span>
                                )}
                              </h3>
                              <p className="text-xs text-navy-600/80 dark:text-cream-300/60">
                                {[student.usn, student.department, student.year ? `Year ${student.year}` : null]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </p>
                            </div>
                          </div>
                        </div>

                        {student.bio && (
                          <p className="text-xs leading-relaxed text-navy-700/85 dark:text-cream-300/75 line-clamp-2">
                            {student.bio}
                          </p>
                        )}

                        {student.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {student.skills.map((skill) => (
                              <span
                                key={skill}
                                className="rounded-lg bg-cream-200/80 px-2 py-0.5 text-[11px] font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}

                        {student.projects.length > 0 && (
                          <div className="pt-1 space-y-1.5 border-t border-cream-200/80 dark:border-navy-800">
                            <p className="inline-flex items-center gap-1 text-[11px] font-bold text-navy-700 dark:text-cream-300">
                              <FolderGit2 className="h-3 w-3 text-coral-500" />
                              <span>Projects ({student.projects.length})</span>
                            </p>
                            {student.projects.slice(0, 2).map((proj) => (
                              <div
                                key={proj.id}
                                className="rounded-xl bg-cream-100/70 px-3 py-2 text-[11px] dark:bg-navy-850/70"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-navy-900 dark:text-cream-100 truncate">
                                    {proj.title}
                                  </span>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {proj.repo_url && (
                                      <a
                                        href={proj.repo_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`${proj.title} repo`}
                                        className="text-coral-500 hover:text-coral-600"
                                      >
                                        <Github className="h-3.5 w-3.5" />
                                      </a>
                                    )}
                                    {proj.live_url && (
                                      <a
                                        href={proj.live_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`${proj.title} live demo`}
                                        className="text-coral-500 hover:text-coral-600"
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {!isSelf && (
                        <div className="pt-2 flex justify-end">
                          {myOwnedOpenTeams.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => openInviteModal(student)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-cream-100 hover:bg-navy-800 dark:bg-coral-500 dark:text-navy-950"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>Invite to Team</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setActionFeedback(null);
                                setPendingInviteStudent(student);
                                setIsCreateModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-navy-900/20 bg-cream-100 px-3.5 py-2 text-xs font-bold text-navy-900 transition hover:bg-navy-900 hover:text-cream-100 dark:border-coral-400/30 dark:bg-navy-850 dark:text-coral-300 dark:hover:bg-coral-500 dark:hover:text-navy-950"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Create Team &amp; Invite</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {studentsTotalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs">
                  <span className="text-navy-600/80 dark:text-cream-300/60">
                    Page {studentsPage + 1} of {studentsTotalPages} ({studentsQuery.data?.totalCount} students)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={studentsPage === 0}
                      onClick={() => setStudentsPage((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 font-bold text-navy-800 disabled:opacity-50 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={studentsPage + 1 >= studentsTotalPages}
                      onClick={() => setStudentsPage((p) => p + 1)}
                      className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 font-bold text-navy-800 disabled:opacity-50 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-200"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: INBOX */}
      {activeTab === 'inbox' && (
        <div className="space-y-6">
          {inboxQuery.isLoading ? (
            <div className="flex items-center gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-8 dark:border-navy-800 dark:bg-navy-900">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
              <span className="text-sm text-navy-700 dark:text-cream-300">Loading inbox...</span>
            </div>
          ) : inboxQuery.error ? (
            <div className="rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
              <p className="text-sm font-bold text-red-600 dark:text-red-400">
                {inboxQuery.error.message}
              </p>
              <button
                type="button"
                onClick={() => void inboxQuery.refetch()}
                className="mt-3 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* Incoming */}
              <section className="space-y-3">
                <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
                  Incoming ({inboxQuery.data?.incoming.length ?? 0})
                </h2>

                {(inboxQuery.data?.incoming.length ?? 0) === 0 ? (
                  <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-8 text-center text-xs text-navy-700 dark:border-navy-700 dark:bg-navy-900/50 dark:text-cream-300/80">
                    No incoming join requests or team invites yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {inboxQuery.data?.incoming.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft dark:border-navy-800 dark:bg-navy-900"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-coral-100 px-2.5 py-0.5 text-[11px] font-bold text-coral-700 dark:bg-coral-500/20 dark:text-coral-300">
                              {req.kind === 'request' ? 'Join Request' : 'Team Invite'}
                            </span>
                            <StatusBadge status={req.status} />
                          </div>

                          <p className="text-sm font-bold text-navy-900 dark:text-cream-100">
                            {req.kind === 'request' ? (
                              <>
                                {req.student.full_name || 'Student'} ({req.student.usn || req.student.department}) requested to join{' '}
                                <Link
                                  to={`/teammates/${req.team.id}`}
                                  className="text-coral-600 hover:underline dark:text-coral-300"
                                >
                                  {req.team.name}
                                </Link>
                              </>
                            ) : (
                              <>
                                You were invited to join{' '}
                                <Link
                                  to={`/teammates/${req.team.id}`}
                                  className="text-coral-600 hover:underline dark:text-coral-300"
                                >
                                  {req.team.name}
                                </Link>
                              </>
                            )}
                          </p>

                          {req.kind === 'request' && req.student.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {req.student.skills.slice(0, 6).map((s) => (
                                <span
                                  key={s}
                                  className="rounded-md bg-cream-200/80 px-2 py-0.5 text-[10px] font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}

                          {req.message && (
                            <p className="text-xs italic text-navy-700/80 dark:text-cream-300/75">
                              &ldquo;{req.message}&rdquo;
                            </p>
                          )}
                        </div>

                        {req.status === 'pending' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={respondToRequest.isPending}
                              onClick={() => void handleRespond(req.id, 'accept')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              disabled={respondToRequest.isPending}
                              onClick={() => void handleRespond(req.id, 'decline')}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-60 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Decline</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Outgoing */}
              <section className="space-y-3">
                <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
                  Outgoing ({inboxQuery.data?.outgoing.length ?? 0})
                </h2>

                {(inboxQuery.data?.outgoing.length ?? 0) === 0 ? (
                  <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-8 text-center text-xs text-navy-700 dark:border-navy-700 dark:bg-navy-900/50 dark:text-cream-300/80">
                    No outgoing requests or invites yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {inboxQuery.data?.outgoing.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft dark:border-navy-800 dark:bg-navy-900"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-cream-200 px-2.5 py-0.5 text-[11px] font-bold text-navy-800 dark:bg-navy-800 dark:text-cream-200">
                              {req.kind === 'request' ? 'Sent Join Request' : 'Sent Invite'}
                            </span>
                            <StatusBadge status={req.status} />
                          </div>

                          <p className="text-sm font-bold text-navy-900 dark:text-cream-100">
                            {req.kind === 'request' ? (
                              <>
                                Requested to join{' '}
                                <Link
                                  to={`/teammates/${req.team.id}`}
                                  className="text-coral-600 hover:underline dark:text-coral-300"
                                >
                                  {req.team.name}
                                </Link>
                              </>
                            ) : (
                              <>
                                Invited {req.student.full_name || 'student'} to{' '}
                                <Link
                                  to={`/teammates/${req.team.id}`}
                                  className="text-coral-600 hover:underline dark:text-coral-300"
                                >
                                  {req.team.name}
                                </Link>
                              </>
                            )}
                          </p>

                          {req.message && (
                            <p className="text-xs italic text-navy-700/80 dark:text-cream-300/75">
                              &ldquo;{req.message}&rdquo;
                            </p>
                          )}
                        </div>

                        {req.status === 'pending' && (
                          <button
                            type="button"
                            disabled={cancelRequest.isPending}
                            onClick={() => void handleCancel(req.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100 px-3.5 py-2 text-xs font-bold text-navy-800 hover:border-red-400 hover:text-red-600 disabled:opacity-60 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200 shrink-0"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* TAB 4: MY TEAMS */}
      {activeTab === 'my-teams' && (
        <div className="space-y-4">
          {myTeamsQuery.isLoading ? (
            <div className="flex items-center gap-3 rounded-3xl border border-cream-300/80 bg-cream-50 p-8 dark:border-navy-800 dark:bg-navy-900">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
              <span className="text-sm text-navy-700 dark:text-cream-300">
                Loading your teams...
              </span>
            </div>
          ) : myTeamsQuery.error ? (
            <div className="rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
              <p className="text-sm font-bold text-red-600 dark:text-red-400">
                {myTeamsQuery.error.message}
              </p>
              <button
                type="button"
                onClick={() => void myTeamsQuery.refetch()}
                className="mt-3 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
              >
                Retry
              </button>
            </div>
          ) : (myTeamsQuery.data?.length ?? 0) === 0 ? (
            <div className="rounded-3xl border border-dashed border-cream-300 bg-cream-50/70 p-10 text-center dark:border-navy-700 dark:bg-navy-900/50 space-y-3">
              <UserCheck className="mx-auto h-10 w-10 text-navy-400 dark:text-cream-400/50" />
              <p className="text-sm font-medium text-navy-800 dark:text-cream-200">
                You aren&apos;t in any teams yet. Create a team or browse open teams to join.
              </p>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-600"
              >
                <Plus className="h-4 w-4" />
                <span>Create Your First Team</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myTeamsQuery.data?.map((team) => {
                const isOwner = team.owner_id === user?.id;
                return (
                  <Link
                    key={team.id}
                    to={`/teammates/${team.id}`}
                    className="group flex flex-col justify-between rounded-3xl border border-cream-300/80 bg-cream-50 p-5 shadow-soft transition hover:border-coral-400 dark:border-navy-800 dark:bg-navy-900 dark:hover:border-coral-500"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isOwner
                              ? 'bg-coral-100 text-coral-700 dark:bg-coral-500/20 dark:text-coral-300'
                              : 'bg-cream-200 text-navy-800 dark:bg-navy-800 dark:text-cream-200'
                          }`}
                        >
                          {isOwner ? 'Owner' : 'Member'}
                        </span>
                        <span className="text-xs font-bold text-navy-700 dark:text-cream-200">
                          {team.member_count} / {team.max_size} members
                        </span>
                      </div>

                      <h3 className="font-serif text-xl font-bold text-navy-900 group-hover:text-coral-600 dark:text-cream-100 dark:group-hover:text-coral-300">
                        {team.name}
                      </h3>
                      {team.description && (
                        <p className="text-xs text-navy-600/80 dark:text-cream-300/70 line-clamp-2">
                          {team.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-end text-xs font-bold text-coral-600 dark:text-coral-400">
                      <span>Manage / View Team</span>
                      <ChevronRight className="h-4 w-4" />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create Team Modal */}
      <CreateTeamModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setPendingInviteStudent(null);
          setIsCreateModalOpen(false);
        }}
        onCreated={async (newId) => {
          const targetStudent = pendingInviteStudent;
          setPendingInviteStudent(null);
          if (targetStudent) {
            try {
              await sendInvite.mutateAsync({
                teamId: newId,
                studentId: targetStudent.id,
                message: '',
              });
            } catch (err: unknown) {
              setActionFeedback({
                type: 'error',
                text:
                  err instanceof Error
                    ? `Team created, but failed to invite ${targetStudent.full_name || 'student'}: ${err.message}`
                    : 'Team created, but failed to send invite.',
              });
            }
          }
          navigate(`/teammates/${newId}`);
        }}
      />

      {/* Invite Student Modal */}
      {inviteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setInviteTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900">
            <div className="flex items-center justify-between pb-3 border-b border-cream-200 dark:border-navy-800">
              <h3 className="font-serif text-lg font-bold text-navy-900 dark:text-cream-100">
                Invite {inviteTarget.full_name || 'Student'}
              </h3>
              <button
                type="button"
                onClick={() => setInviteTarget(null)}
                className="rounded-xl p-1.5 text-navy-500 hover:bg-cream-200 dark:text-cream-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSendInvite(e)} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                  Select Your Team
                </label>
                <select
                  value={inviteTeamId}
                  onChange={(e) => setInviteTeamId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                >
                  {myOwnedOpenTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.member_count}/{t.max_size})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                  Message (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={inviteMessage}
                  onChange={(e) => setInviteMessage(e.target.value)}
                  placeholder="Share why you'd like them on your team..."
                  className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3 py-2 text-xs text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInviteTarget(null)}
                  className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-semibold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendInvite.isPending || !inviteTeamId}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{sendInvite.isPending ? 'Sending...' : 'Send Invite'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
