import React, { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  Github,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Save,
  Trash2,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useSession } from '../auth/AuthContext';
import {
  normalizeDepartment,
  onboardingSchema,
  OnboardingFormValues,
  RVCE_DEPARTMENTS,
} from '../auth/schemas';
import { SkillsInput } from '../../components/SkillsInput';
import {
  useCreateProject,
  useDeleteProject,
  useUpdateProject,
  useUserProjects,
} from '../teammates/api';
import { projectFormSchema, type ProjectFormValues } from '../teammates/schemas';
import type { ProjectRow } from '../teammates/types';

export const ProfilePage: React.FC = () => {
  const {
    user,
    profile,
    privateProfile,
    isProfileLoading,
    profileError,
    refetchProfile,
    signOut,
  } = useSession();
  const queryClient = useQueryClient();
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Portfolio Projects state
  const projectsQuery = useUserProjects(user?.id);
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectRow | null>(null);
  const [projectError, setProjectError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      full_name: profile?.full_name || '',
      usn: profile?.usn || '',
      department: normalizeDepartment(profile?.department),
      year: profile?.year || 2,
      phone: privateProfile?.phone || '',
      bio: profile?.bio || '',
      skills: profile?.skills || [],
      looking_for_team: profile?.looking_for_team ?? false,
    },
  });

  const projectForm = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      title: '',
      description: '',
      tech: [],
      repo_url: '',
      live_url: '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name || '',
        usn: profile.usn || '',
        department: normalizeDepartment(profile.department),
        year: profile.year || 2,
        phone: privateProfile?.phone || '',
        bio: profile.bio || '',
        skills: profile.skills || [],
        looking_for_team: profile.looking_for_team ?? false,
      });
    }
  }, [profile, privateProfile, reset]);

  if (isProfileLoading) {
    return (
      <div className="max-w-3xl mx-auto py-12 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-coral-200 border-t-coral-500" />
        <p className="mt-3 text-sm text-navy-600/80 dark:text-cream-300/60">
          Loading student profile...
        </p>
      </div>
    );
  }

  if (profileError) {
    return (
      <div className="max-w-3xl mx-auto rounded-3xl border border-red-200 bg-cream-50 p-6 dark:border-red-900/60 dark:bg-navy-900">
        <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-bold">
          <AlertTriangle className="h-5 w-5" />
          <span>Failed to load profile: {profileError.message}</span>
        </div>
        <button
          onClick={() => void refetchProfile()}
          className="mt-4 rounded-xl bg-coral-500 px-4 py-2 text-xs font-bold text-white hover:bg-coral-600"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto rounded-3xl border border-cream-300 bg-cream-50 p-6 text-center dark:border-navy-800 dark:bg-navy-900">
        <p className="text-sm text-navy-700 dark:text-cream-300">No profile record found.</p>
      </div>
    );
  }

  const onSubmit = async (values: OnboardingFormValues) => {
    if (!supabase || !user) return;
    setStatusMessage(null);

    const [profileRes, privateRes] = await Promise.all([
      supabase
        .from('profiles')
        .update({
          full_name: values.full_name,
          usn: values.usn.toUpperCase(),
          department: values.department,
          year: values.year,
          bio: values.bio || null,
          skills: values.skills,
          looking_for_team: values.looking_for_team,
          onboarded: true,
        })
        .eq('id', user.id)
        .select()
        .single(),
      supabase
        .from('profile_private')
        .upsert(
          {
            user_id: user.id,
            email: privateProfile?.email || user.email || '',
            phone: values.phone,
          },
          { onConflict: 'user_id' }
        )
        .select()
        .single(),
    ]);

    if (profileRes.error) {
      setStatusMessage({
        type: 'error',
        text:
          profileRes.error.code === '23505'
            ? 'That USN is already registered to another student.'
            : profileRes.error.message,
      });
      return;
    }

    if (privateRes.error) {
      setStatusMessage({
        type: 'error',
        text: privateRes.error.message,
      });
      return;
    }

    queryClient.setQueryData(['profile', user.id], profileRes.data);
    queryClient.setQueryData(['profile_private', user.id], privateRes.data);
    void queryClient.invalidateQueries({ queryKey: ['teammates'] });
    setStatusMessage({ type: 'success', text: 'Profile updated successfully.' });
  };

  const openAddProject = () => {
    setEditingProject(null);
    setProjectError(null);
    projectForm.reset({
      title: '',
      description: '',
      tech: [],
      repo_url: '',
      live_url: '',
    });
    setIsProjectModalOpen(true);
  };

  const openEditProject = (proj: ProjectRow) => {
    setEditingProject(proj);
    setProjectError(null);
    projectForm.reset({
      title: proj.title,
      description: proj.description ?? '',
      tech: proj.tech,
      repo_url: proj.repo_url ?? '',
      live_url: proj.live_url ?? '',
    });
    setIsProjectModalOpen(true);
  };

  const handleProjectSubmit = async (values: ProjectFormValues) => {
    if (!user) return;
    setProjectError(null);
    try {
      if (editingProject) {
        await updateProject.mutateAsync({ projectId: editingProject.id, values });
      } else {
        await createProject.mutateAsync({ userId: user.id, values });
      }
      setIsProjectModalOpen(false);
    } catch (err: unknown) {
      setProjectError(err instanceof Error ? err.message : 'Failed to save project.');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    setProjectError(null);
    try {
      await deleteProject.mutateAsync({ projectId });
    } catch (err: unknown) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete project.',
      });
    }
  };

  const displayEmail = privateProfile?.email || user?.email || '';

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft dark:border-navy-800 dark:bg-navy-900">
        <div className="flex items-center gap-4">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.full_name || 'Student avatar'}
              className="h-14 w-14 rounded-2xl object-cover border border-cream-300 dark:border-navy-700"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-cream-100 dark:bg-coral-500/20 dark:text-coral-300">
              <UserIcon className="h-6 w-6" />
            </div>
          )}
          <div>
            <h1 className="font-serif text-2xl font-bold text-navy-900 dark:text-cream-100">
              {profile.full_name || 'RVCE Student'}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-navy-600/80 dark:text-cream-300/70">
              {displayEmail && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-coral-500" />
                  {displayEmail}
                </span>
              )}
              {profile.usn && (
                <span className="rounded-full bg-cream-200 px-2.5 py-0.5 font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200">
                  {profile.usn}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 px-4 py-2.5 text-xs font-bold text-navy-800 transition hover:bg-cream-200 dark:border-navy-700 dark:bg-navy-800 dark:text-cream-200 dark:hover:bg-navy-700"
        >
          <LogOut className="h-4 w-4 text-coral-500" />
          <span>Sign out</span>
        </button>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center gap-3 rounded-2xl p-4 text-xs font-medium ${
            statusMessage.type === 'success'
              ? 'border border-coral-200 bg-coral-50 text-coral-800 dark:border-coral-900 dark:bg-coral-950/40 dark:text-coral-200'
              : 'border border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-coral-500 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft space-y-5 dark:border-navy-800 dark:bg-navy-900"
      >
        <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
          Student Details & Skills
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              Full Name
            </label>
            <input
              type="text"
              {...register('full_name')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.full_name && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.full_name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              RVCE USN
            </label>
            <input
              type="text"
              {...register('usn')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm uppercase text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.usn && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.usn.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              Department
            </label>
            <select
              {...register('department')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            >
              {RVCE_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            {errors.department && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.department.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              Year
            </label>
            <select
              {...register('year', { valueAsNumber: true })}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            >
              <option value={1}>1st Year</option>
              <option value={2}>2nd Year</option>
              <option value={3}>3rd Year</option>
              <option value={4}>4th Year</option>
            </select>
            {errors.year && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.year.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              Phone Number (Private)
            </label>
            <input
              type="tel"
              {...register('phone')}
              className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.phone && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.phone.message}</p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-navy-800 dark:text-cream-200 mb-1.5">
            Skills
          </label>
          <Controller
            name="skills"
            control={control}
            render={({ field }) => (
              <SkillsInput
                value={field.value}
                onChange={field.onChange}
                error={errors.skills?.message}
              />
            )}
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
            Bio
          </label>
          <textarea
            rows={3}
            {...register('bio')}
            placeholder="Share your project interests or subjects..."
            className="mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2.5 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
          />
          {errors.bio && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.bio.message}</p>
          )}
        </div>

        <label className="flex items-start gap-3 rounded-2xl border border-cream-300/80 bg-cream-100/60 p-4 cursor-pointer dark:border-navy-800 dark:bg-navy-850/60">
          <input
            type="checkbox"
            {...register('looking_for_team')}
            className="mt-0.5 h-4 w-4 rounded border-cream-300 text-coral-500 focus:ring-coral-500"
          />
          <div className="text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-navy-900 dark:text-cream-100">
              <Users className="h-3.5 w-3.5 text-coral-500" />
              Looking for a team
            </span>
            <p className="mt-0.5 text-navy-600/80 dark:text-cream-300/60">
              When enabled, your public profile (skills, dept, year, projects — never your phone or email) appears in Teammate Finder.
            </p>
          </div>
        </label>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-2xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white shadow-soft transition hover:bg-coral-600 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{isSubmitting ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>

      {/* Portfolio Projects Section */}
      <section className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 shadow-soft space-y-5 dark:border-navy-800 dark:bg-navy-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FolderGit2 className="h-5 w-5 text-coral-500" />
            <div>
              <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
                My Projects
              </h2>
              <p className="text-xs text-navy-600/80 dark:text-cream-300/60">
                Showcase projects so teammates and team owners see what you&apos;ve built.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddProject}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-navy-900 px-4 py-2 text-xs font-bold text-cream-100 transition hover:bg-navy-800 dark:bg-coral-500 dark:text-navy-950"
          >
            <Plus className="h-4 w-4" />
            <span>Add Project</span>
          </button>
        </div>

        {projectsQuery.isLoading ? (
          <div className="flex items-center gap-2 py-6 text-xs text-navy-600 dark:text-cream-300">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-coral-200 border-t-coral-500" />
            <span>Loading your projects...</span>
          </div>
        ) : projectsQuery.error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            <p className="font-bold">{projectsQuery.error.message}</p>
            <button
              type="button"
              onClick={() => void projectsQuery.refetch()}
              className="mt-2 rounded-lg bg-coral-500 px-3 py-1 text-white font-bold"
            >
              Retry
            </button>
          </div>
        ) : (projectsQuery.data?.length ?? 0) === 0 ? (
          <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-100/50 p-6 text-center text-xs text-navy-700 dark:border-navy-700 dark:bg-navy-850/40 dark:text-cream-300/80">
            No portfolio projects yet. Add a project to stand out in Teammate Finder.
          </div>
        ) : (
          <div className="space-y-3">
            {projectsQuery.data?.map((proj) => (
              <div
                key={proj.id}
                className="rounded-2xl border border-cream-300/80 bg-cream-100/60 p-4 dark:border-navy-800 dark:bg-navy-850/70"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="font-serif text-base font-bold text-navy-900 dark:text-cream-100">
                      {proj.title}
                    </h3>
                    {proj.description && (
                      <p className="text-xs leading-relaxed text-navy-700/85 dark:text-cream-300/80">
                        {proj.description}
                      </p>
                    )}
                    {proj.tech.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {proj.tech.map((t) => (
                          <span
                            key={t}
                            className="rounded-lg bg-cream-200/80 px-2 py-0.5 text-[11px] font-semibold text-navy-800 dark:bg-navy-800 dark:text-cream-200"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    {(proj.repo_url || proj.live_url) && (
                      <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
                        {proj.repo_url && (
                          <a
                            href={proj.repo_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-coral-600 hover:underline dark:text-coral-300"
                          >
                            <Github className="h-3.5 w-3.5" />
                            <span>Repo</span>
                          </a>
                        )}
                        {proj.live_url && (
                          <a
                            href={proj.live_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-coral-600 hover:underline dark:text-coral-300"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Live Demo</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditProject(proj)}
                      aria-label={`Edit ${proj.title}`}
                      className="rounded-xl border border-cream-300 bg-cream-50 p-2 text-navy-700 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={deleteProject.isPending}
                      onClick={() => void handleDeleteProject(proj.id)}
                      aria-label={`Delete ${proj.title}`}
                      className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Project Modal */}
      {isProjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setIsProjectModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-cream-200 dark:border-navy-800">
              <h3 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
                {editingProject ? 'Edit Project' : 'Add Portfolio Project'}
              </h3>
              <button
                type="button"
                onClick={() => setIsProjectModalOpen(false)}
                className="rounded-xl p-1.5 text-navy-500 hover:bg-cream-200 dark:text-cream-300 dark:hover:bg-navy-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={projectForm.handleSubmit(handleProjectSubmit)}
              className="mt-4 space-y-4"
            >
              {projectError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {projectError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                  Project Title
                </label>
                <input
                  type="text"
                  {...projectForm.register('title')}
                  placeholder="e.g. CampusConnect Academic Hub"
                  className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
                {projectForm.formState.errors.title && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {projectForm.formState.errors.title.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                  Description (optional)
                </label>
                <textarea
                  rows={3}
                  {...projectForm.register('description')}
                  placeholder="What did you build and what role did you play?"
                  className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                />
                {projectForm.formState.errors.description && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {projectForm.formState.errors.description.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-navy-800 dark:text-cream-200 mb-1">
                  Tech Stack
                </label>
                <Controller
                  name="tech"
                  control={projectForm.control}
                  render={({ field }) => (
                    <SkillsInput
                      value={field.value}
                      onChange={field.onChange}
                      error={projectForm.formState.errors.tech?.message}
                    />
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                    GitHub / Repo URL (optional)
                  </label>
                  <input
                    type="url"
                    {...projectForm.register('repo_url')}
                    placeholder="https://github.com/..."
                    className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3 py-2 text-xs text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                  />
                  {projectForm.formState.errors.repo_url && (
                    <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                      {projectForm.formState.errors.repo_url.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                    Live Demo URL (optional)
                  </label>
                  <input
                    type="url"
                    {...projectForm.register('live_url')}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3 py-2 text-xs text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
                  />
                  {projectForm.formState.errors.live_url && (
                    <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                      {projectForm.formState.errors.live_url.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsProjectModalOpen(false)}
                  className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-semibold text-navy-700 dark:border-navy-700 dark:text-cream-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={projectForm.formState.isSubmitting}
                  className="rounded-xl bg-coral-500 px-5 py-2 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-60"
                >
                  {projectForm.formState.isSubmitting
                    ? 'Saving...'
                    : editingProject
                      ? 'Save Project'
                      : 'Add Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
