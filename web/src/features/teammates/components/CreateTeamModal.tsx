import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, X } from 'lucide-react';
import { SkillsInput } from '../../../components/SkillsInput';
import { useCreateTeam, useUpdateTeam } from '../api';
import { teamFormSchema, type TeamFormValues } from '../schemas';
import type { TeamDirectoryItem } from '../types';

interface CreateTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTeam?: TeamDirectoryItem | null;
  onCreated?: (teamId: string) => void;
}

export const CreateTeamModal: React.FC<CreateTeamModalProps> = ({
  isOpen,
  onClose,
  initialTeam = null,
  onCreated,
}) => {
  const createTeam = useCreateTeam();
  const updateTeam = useUpdateTeam();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const isEdit = Boolean(initialTeam);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TeamFormValues>({
    resolver: zodResolver(teamFormSchema),
    defaultValues: {
      name: initialTeam?.name ?? '',
      description: initialTeam?.description ?? '',
      needed_skills: initialTeam?.needed_skills ?? [],
      looking: initialTeam?.looking ?? true,
      max_size: initialTeam?.max_size ?? 4,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
    reset({
      name: initialTeam?.name ?? '',
      description: initialTeam?.description ?? '',
      needed_skills: initialTeam?.needed_skills ?? [],
      looking: initialTeam?.looking ?? true,
      max_size: initialTeam?.max_size ?? 4,
    });
  }, [isOpen, initialTeam, reset]);

  if (!isOpen) return null;

  const onSubmit = async (values: TeamFormValues) => {
    setSubmitError(null);
    try {
      if (initialTeam) {
        await updateTeam.mutateAsync({ teamId: initialTeam.id, values });
        onClose();
      } else {
        const newId = await createTeam.mutateAsync(values);
        onClose();
        onCreated?.(newId);
      }
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save team.');
    }
  };

  const isBusy = isSubmitting || createTeam.isPending || updateTeam.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-2xl dark:border-navy-800 dark:bg-navy-900 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-cream-200 dark:border-navy-800">
          <h2 className="font-serif text-xl font-bold text-navy-900 dark:text-cream-100">
            {isEdit ? 'Edit Team Details' : 'Create a Project Team'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-1.5 text-navy-500 hover:bg-cream-200 dark:text-cream-300 dark:hover:bg-navy-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          {submitError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              Team Name
            </label>
            <input
              type="text"
              {...register('name')}
              placeholder="e.g. Smart Campus DTL Squad"
              className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
              Project Idea / Description (optional)
            </label>
            <textarea
              rows={3}
              {...register('description')}
              placeholder="Describe the hackathon, DTL problem statement, or target tech stack..."
              className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {errors.description.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-800 dark:text-cream-200 mb-1">
              Needed Skills
            </label>
            <Controller
              name="needed_skills"
              control={control}
              render={({ field }) => (
                <SkillsInput
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.needed_skills?.message}
                />
              )}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-bold text-navy-800 dark:text-cream-200">
                Max Team Size (2–8)
              </label>
              <select
                {...register('max_size', { valueAsNumber: true })}
                className="mt-1 w-full rounded-xl border border-cream-300 bg-cream-100/70 px-3.5 py-2 text-sm text-navy-900 focus:border-coral-500 focus:outline-none dark:border-navy-700 dark:bg-navy-850 dark:text-cream-100"
              >
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} members
                  </option>
                ))}
              </select>
              {errors.max_size && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.max_size.message}
                </p>
              )}
            </div>

            <label className="flex items-center gap-2.5 pt-4 cursor-pointer text-xs font-bold text-navy-800 dark:text-cream-200">
              <input
                type="checkbox"
                {...register('looking')}
                className="h-4 w-4 rounded border-cream-300 text-coral-500 focus:ring-coral-500"
              />
              <span>Looking for members</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-cream-300 px-4 py-2 text-xs font-semibold text-navy-700 dark:border-navy-700 dark:text-cream-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="rounded-xl bg-coral-500 px-5 py-2 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-60"
            >
              {isBusy ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Team'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
