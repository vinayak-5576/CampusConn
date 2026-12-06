import React, { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Mail,
  Save,
  User as UserIcon,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useSession } from '../auth/AuthContext';
import {
  onboardingSchema,
  OnboardingFormValues,
  RVCE_DEPARTMENTS,
} from '../auth/schemas';
import { SkillsInput } from '../../components/SkillsInput';

export const ProfilePage: React.FC = () => {
  const { user, profile, isProfileLoading, profileError, refetchProfile, signOut } =
    useSession();
  const queryClient = useQueryClient();
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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
      department: profile?.department || 'CSE',
      year: profile?.year || 2,
      phone: profile?.phone || '',
      bio: profile?.bio || '',
      skills: profile?.skills || [],
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name || '',
        usn: profile.usn || '',
        department: profile.department || 'CSE',
        year: profile.year || 2,
        phone: profile.phone || '',
        bio: profile.bio || '',
        skills: profile.skills || [],
      });
    }
  }, [profile, reset]);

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

    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: values.full_name,
        usn: values.usn.toUpperCase(),
        department: values.department,
        year: values.year,
        phone: values.phone,
        bio: values.bio || null,
        skills: values.skills,
        onboarded: true,
      })
      .eq('id', user.id)
      .select()
      .single();

    if (error) {
      setStatusMessage({
        type: 'error',
        text:
          error.code === '23505'
            ? 'That USN is already registered to another student.'
            : error.message,
      });
      return;
    }

    queryClient.setQueryData(['profile', user.id], data);
    setStatusMessage({ type: 'success', text: 'Profile updated successfully.' });
  };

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
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-coral-500" />
                {profile.email}
              </span>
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
              Phone Number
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
    </div>
  );
};
