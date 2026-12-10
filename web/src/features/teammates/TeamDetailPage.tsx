import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  Copy,
  Crown,
  LogOut,
  Mail,
  Pencil,
  RefreshCw,
  Send,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useSession } from '../auth/AuthContext';
import {
  useCancelRequest,
  useDeleteTeam,
  useLeaveTeam,
  useRemoveMember,
  useRespondToRequest,
  useSendTeamRequest,
  useTeamDetail,
  useTeamMemberContacts,
  useTransferOwnership,
} from './api';
import { CreateTeamModal } from './components/CreateTeamModal';

export const TeamDetailPage: React.FC = () => {
  const { teamId } = useParams<{ teamId: string }>();
  const navigate = useNavigate();
  const { user } = useSession();

  const detailQuery = useTeamDetail(teamId);
  const sendRequest = useSendTeamRequest();
  const respondToRequest = useRespondToRequest();
  const cancelRequest = useCancelRequest();
  const leaveTeam = useLeaveTeam();
  const removeMember = useRemoveMember();
  const transferOwnership = useTransferOwnership();
  const deleteTeam = useDeleteTeam();

  const [requestMessage, setRequestMessage] = useState('');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedMemberId, setCopiedMemberId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isTeamMember =
    detailQuery.data?.members.some((m) => m.user_id === user?.id) ?? false;
  const contactsQuery = useTeamMemberContacts(teamId, isTeamMember);
  const memberEmails = contactsQuery.data ?? {};

  const handleCopyEmail = async (memberId: string, email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedMemberId(memberId);
      setTimeout(() => {
        setCopiedMemberId((prev) => (prev === memberId ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable; mailto link still works directly.
    }
  };

  if (detailQuery.isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-12 flex items-center justify-center gap-3">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
        <span className="text-sm text-navy-700 dark:text-cream-300">Loading team...</span>
      </div>
    );
  }

  if (detailQuery.error || !detailQuery.data) {
    return (
      <div className="max-w-4xl mx-auto rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
        <div className="flex items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400">
          <AlertTriangle className="h-4 w-4" />
          <span>{detailQuery.error?.message || 'Team not found.'}</span>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
          <Link
            to="/teammates"
            className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100 px-4 py-2 text-xs font-bold text-navy-800 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Back to Teammates</span>
          </Link>
        </div>
      </div>
    );
  }

  const { team, members, myRequests } = detailQuery.data;
  const isOwner = user?.id === team.owner_id;
  const isMember = members.some((m) => m.user_id === user?.id);
  const isFull = members.length >= team.max_size;

  const myPendingRequest = myRequests.find(
    (r) => r.user_id === user?.id && r.status === 'pending'
  );
  const pendingTeamRequests = myRequests.filter((r) => r.status === 'pending');

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMessage(null);
    try {
      await sendRequest.mutateAsync({ teamId: team.id, message: requestMessage });
      setRequestMessage('');
      setActionMessage({ type: 'success', text: 'Join request sent to team owner!' });
    } catch (err: unknown) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send join request.',
      });
    }
  };

  const handleLeave = async () => {
    setActionMessage(null);
    try {
      await leaveTeam.mutateAsync({ teamId: team.id });
      if (isOwner && members.length === 1) {
        navigate('/teammates', { replace: true });
      } else {
        setActionMessage({ type: 'success', text: 'You left the team.' });
      }
    } catch (err: unknown) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not leave team.',
      });
    }
  };

  const handleDeleteTeam = async () => {
    setActionMessage(null);
    try {
      await deleteTeam.mutateAsync({ teamId: team.id });
      navigate('/teammates', { replace: true });
    } catch (err: unknown) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not delete team.',
      });
    }
  };

  const handleTransfer = async (newOwnerId: string) => {
    setActionMessage(null);
    try {
      await transferOwnership.mutateAsync({ teamId: team.id, newOwnerId });
      setActionMessage({ type: 'success', text: 'Team ownership transferred.' });
    } catch (err: unknown) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not transfer ownership.',
      });
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    setActionMessage(null);
    try {
      await removeMember.mutateAsync({ teamId: team.id, memberId });
      setActionMessage({ type: 'success', text: 'Member removed from team.' });
    } catch (err: unknown) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not remove member.',
      });
    }
  };

  const handleRespond = async (requestId: string, action: 'accept' | 'decline') => {
    setActionMessage(null);
    try {
      await respondToRequest.mutateAsync({ requestId, action });
      setActionMessage({
        type: 'success',
        text: action === 'accept' ? 'Member added to team!' : 'Request declined.',
      });
    } catch (err: unknown) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to respond.',
      });
    }
  };

  const handleCancel = async (requestId: string) => {
    setActionMessage(null);
    try {
      await cancelRequest.mutateAsync({ requestId });
      setActionMessage({ type: 'success', text: 'Request cancelled.' });
    } catch (err: unknown) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to cancel.',
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
      <Link
        to="/teammates"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-600 hover:text-coral-500 dark:text-cream-300/70"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        <span>Back to Teammates</span>
      </Link>

      {actionMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl p-4 text-xs font-medium ${
            actionMessage.type === 'success'
              ? 'border border-coral-200 bg-coral-50 text-coral-800 dark:border-coral-900 dark:bg-coral-950/40 dark:text-coral-200'
              : 'border border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          <span>{actionMessage.text}</span>
          <button type="button" onClick={() => setActionMessage(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Team Overview Card */}
      <div className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 sm:p-8 shadow-soft space-y-5 dark:border-navy-800 dark:bg-navy-900">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                  team.looking && !isFull
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-cream-200 text-navy-800 dark:bg-navy-800 dark:text-cream-200'
                }`}
              >
                {isFull ? 'Team Full' : team.looking ? 'Looking for Members' : 'Not Looking'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-cream-200 px-3 py-0.5 text-xs font-bold text-navy-800 dark:bg-navy-800 dark:text-cream-200">
                <Users className="h-3.5 w-3.5 text-coral-500" />
                {members.length} / {team.max_size} members
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 dark:text-cream-100">
              {team.name}
            </h1>
          </div>

          {isOwner ? (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsEditOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100 px-3.5 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
              >
                <Pencil className="h-3.5 w-3.5 text-coral-500" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                disabled={leaveTeam.isPending}
                onClick={() => void handleLeave()}
                title={
                  members.length > 1
                    ? 'Transfer ownership to a member before leaving'
                    : 'Leave & delete solo team'
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-100 px-3.5 py-2 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-850 dark:text-cream-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Leave</span>
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deleteTeam.isPending}
                    onClick={() => void handleDeleteTeam()}
                    className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-xl border border-cream-300 px-3 py-2 text-xs font-semibold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ) : isMember ? (
            <button
              type="button"
              disabled={leaveTeam.isPending}
              onClick={() => void handleLeave()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{leaveTeam.isPending ? 'Leaving...' : 'Leave Team'}</span>
            </button>
          ) : null}
        </div>

        {team.description && (
          <p className="whitespace-pre-line text-sm leading-relaxed text-navy-700 dark:text-cream-200/90">
            {team.description}
          </p>
        )}

        {team.needed_skills.length > 0 && (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-navy-600/80 dark:text-cream-300/60 mb-2">
              Needed Skills
            </p>
            <div className="flex flex-wrap gap-1.5">
              {team.needed_skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-xl bg-coral-100 px-3 py-1 text-xs font-semibold text-coral-700 dark:bg-coral-500/20 dark:text-coral-300"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Join Request Box for Non-Members */}
        {!isMember && (
          <div className="border-t border-cream-200 pt-4 dark:border-navy-800">
            {myPendingRequest ? (
              myPendingRequest.kind === 'request' ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs dark:border-amber-900/60 dark:bg-amber-950/30">
                  <span className="font-bold text-amber-900 dark:text-amber-200">
                    Your join request is pending review by the team owner.
                  </span>
                  <button
                    type="button"
                    disabled={cancelRequest.isPending}
                    onClick={() => void handleCancel(myPendingRequest.id)}
                    className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-navy-900 dark:text-amber-200"
                  >
                    Cancel Request
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <span className="font-bold text-emerald-900 dark:text-emerald-200">
                    You have a pending invite to join this team!
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={respondToRequest.isPending}
                      onClick={() => void handleRespond(myPendingRequest.id, 'accept')}
                      className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={respondToRequest.isPending}
                      onClick={() => void handleRespond(myPendingRequest.id, 'decline')}
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 font-bold text-red-700"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )
            ) : team.looking && !isFull ? (
              <form onSubmit={(e) => void handleSendRequest(e)} className="space-y-3">
                <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                  Request to Join This Team
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={500}
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                    placeholder="Optional note: your relevant skills or availability..."
                    className="flex-1 rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-xs text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                  />
                  <button
                    type="submit"
                    disabled={sendRequest.isPending}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-60 shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{sendRequest.isPending ? 'Sending...' : 'Request to Join'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-xs font-medium text-navy-600/80 dark:text-cream-300/60">
                {isFull
                  ? 'This team has reached its maximum size.'
                  : 'This team is not currently accepting join requests.'}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Team Members Roster */}
      <section className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft space-y-4 dark:border-navy-800 dark:bg-navy-900">
        <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
          Team Members ({members.length} / {team.max_size})
        </h2>

        <div className="space-y-3">
          {members.map((member) => {
            const memberIsOwner = member.user_id === team.owner_id;
            return (
              <div
                key={member.user_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-cream-300/70 bg-cream-100/60 p-4 dark:border-navy-800 dark:bg-navy-850/70"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-base font-bold text-navy-900 dark:text-cream-100">
                      {member.profile.full_name || 'RVCE Student'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        memberIsOwner
                          ? 'bg-coral-100 text-coral-700 dark:bg-coral-500/20 dark:text-coral-300'
                          : 'bg-cream-200 text-navy-700 dark:bg-navy-800 dark:text-cream-300'
                      }`}
                    >
                      {memberIsOwner && <Crown className="h-3 w-3" />}
                      {memberIsOwner ? 'Owner' : 'Member'}
                    </span>
                  </div>
                  <p className="text-xs text-navy-600/80 dark:text-cream-300/60">
                    {[
                      member.profile.usn,
                      member.profile.department,
                      member.profile.year ? `Year ${member.profile.year}` : null,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                  {isMember && memberEmails[member.user_id] && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                      <a
                        href={`mailto:${memberEmails[member.user_id]}`}
                        className="inline-flex items-center gap-1.5 font-medium text-coral-600 hover:underline dark:text-coral-400 break-all"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span>{memberEmails[member.user_id]}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyEmail(member.user_id, memberEmails[member.user_id])
                        }
                        title="Copy email"
                        className="inline-flex items-center gap-1 rounded-lg border border-cream-300 bg-cream-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700 hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-300 dark:hover:bg-navy-800"
                      >
                        {copiedMemberId === member.user_id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                  {member.profile.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {member.profile.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-cream-200/80 px-2 py-0.5 text-[10px] font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {isOwner && !memberIsOwner && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={transferOwnership.isPending}
                      onClick={() => void handleTransfer(member.user_id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 text-xs font-bold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5 text-coral-500" />
                      <span>Make Owner</span>
                    </button>
                    <button
                      type="button"
                      disabled={removeMember.isPending}
                      onClick={() => void handleRemoveMember(member.user_id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Owner Pending Queue */}
      {isOwner && pendingTeamRequests.length > 0 && (
        <section className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft space-y-4 dark:border-navy-800 dark:bg-navy-900">
          <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
            Pending Requests & Invites ({pendingTeamRequests.length})
          </h2>
          <div className="space-y-3">
            {pendingTeamRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-cream-300/70 bg-cream-100/60 p-4 dark:border-navy-800 dark:bg-navy-850/70"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-coral-100 px-2.5 py-0.5 text-[10px] font-bold text-coral-700 dark:bg-coral-500/20 dark:text-coral-300">
                      {req.kind === 'request' ? 'Incoming Request' : 'Sent Invite'}
                    </span>
                    <span className="text-sm font-bold text-navy-900 dark:text-cream-100">
                      {req.student.full_name || 'Student'}
                    </span>
                    <span className="text-xs text-navy-600/80 dark:text-cream-300/60">
                      {req.student.usn || req.student.department}
                    </span>
                  </div>
                  {req.message && (
                    <p className="text-xs italic text-navy-700/80 dark:text-cream-300/75">
                      &ldquo;{req.message}&rdquo;
                    </p>
                  )}
                </div>

                {req.kind === 'request' ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={respondToRequest.isPending}
                      onClick={() => void handleRespond(req.id, 'accept')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={respondToRequest.isPending}
                      onClick={() => void handleRespond(req.id, 'decline')}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={cancelRequest.isPending}
                    onClick={() => void handleCancel(req.id)}
                    className="rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 text-xs font-bold text-navy-800 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
                  >
                    Cancel Invite
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <CreateTeamModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        initialTeam={team}
      />
    </div>
  );
};
