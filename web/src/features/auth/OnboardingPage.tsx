import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Compass, LogOut, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useSession } from './AuthContext';
import {
  normalizeDepartment,
  onboardingSchema,
  OnboardingFormValues,
  RVCE_DEPARTMENTS,
} from './schemas';
import { SkillsInput } from '../../components/SkillsInput';

export const OnboardingPage: React.FC = () => {
  const { user, profile, privateProfile, signOut } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const defaultName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '') ||
    '';

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      full_name: defaultName,
      usn: profile?.usn || '',
      department: normalizeDepartment(profile?.department),
      year: profile?.year || 2,
      phone: privateProfile?.phone || '',
      bio: profile?.bio || '',
      skills: profile?.skills && profile.skills.length > 0 ? profile.skills : [],
      looking_for_team: profile?.looking_for_team ?? false,
    },
  });

  const onSubmit = async (values: OnboardingFormValues) => {
    if (!supabase || !user) return;
    setSubmitError(null);

    const [profileResult, privateResult] = await Promise.all([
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

    if (profileResult.error) {
      if (profileResult.error.code === '23505') {
        setSubmitError('That USN is already registered to another CampusConnect account.');
      } else {
        setSubmitError(profileResult.error.message);
      }
      return;
    }

    if (privateResult.error) {
      setSubmitError(privateResult.error.message);
      return;
    }

    queryClient.setQueryData(['profile', user.id], profileResult.data);
    queryClient.setQueryData(['profile_private', user.id], privateResult.data);
    navigate('/library', { replace: true });
  };

  return (
    <div className="min-h-screen bg-cream-100 px-4 py-10 text-navy-900 dark:bg-navy-950 dark:text-cream-100">
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-cream-100 dark:bg-coral-500 dark:text-navy-950">
              <Compass className="h-5 w-5 text-coral-500 dark:text-navy-950" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Complete Your Student Profile
              </h1>
              <p className="text-xs text-navy-600/80 dark:text-cream-300/60">
                Signed in as <span className="font-semibold">{user?.email}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-xs font-semibold text-navy-700 hover:bg-cream-200 dark:border-navy-800 dark:bg-navy-900 dark:text-cream-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="rounded-3xl border border-cream-300/80 bg-cream-50 p-6 sm:p-8 shadow-soft space-y-5 dark:border-navy-800 dark:bg-navy-900"
        >
          {submitError && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                Full Name
              </label>
              <input
                type="text"
                {...register('full_name')}
                placeholder="e.g. Ananya Rao"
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
                placeholder="e.g. 1RV23CS001"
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
                placeholder="9876543210"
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
              Short Bio (optional)
            </label>
            <textarea
              rows={2}
              {...register('bio')}
              placeholder="Interests, clubs, hackathon goals, or subjects you can help peers with..."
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
                Looking for a project / hackathon team
              </span>
              <p className="mt-0.5 text-navy-600/80 dark:text-cream-300/60">
                Opt in to appear in the Teammate Finder student directory so teams can invite you.
              </p>
            </div>
          </label>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-2xl bg-coral-500 px-6 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-coral-600 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isSubmitting ? 'Saving Profile...' : 'Save & Enter CampusConnect'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
