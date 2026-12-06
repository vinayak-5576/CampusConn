import { z } from 'zod';

const optionalHttpsUrl = z
  .string()
  .trim()
  .refine((val) => val === '' || /^https?:\/\/.+/i.test(val), {
    message: 'URL must start with http:// or https://',
  })
  .max(500, 'URL must be 500 characters or fewer');

export const projectFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Project title must be at least 2 characters')
    .max(120, 'Project title must be 120 characters or fewer'),
  description: z
    .string()
    .trim()
    .max(1500, 'Description must be 1500 characters or fewer')
    .optional()
    .or(z.literal('')),
  tech: z
    .array(z.string().trim().min(1).max(32))
    .min(1, 'Add at least 1 technology or skill')
    .max(15, 'Maximum 15 tech tags allowed'),
  repo_url: optionalHttpsUrl,
  live_url: optionalHttpsUrl,
});

export type ProjectFormValues = z.infer<typeof projectFormSchema>;

export const teamFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Team name must be at least 2 characters')
    .max(100, 'Team name must be 100 characters or fewer'),
  description: z
    .string()
    .trim()
    .max(1500, 'Description must be 1500 characters or fewer')
    .optional()
    .or(z.literal('')),
  needed_skills: z
    .array(z.string().trim().min(1).max(32))
    .min(1, 'Add at least 1 needed skill')
    .max(15, 'Maximum 15 skills allowed'),
  looking: z.boolean(),
  max_size: z
    .number({ message: 'Please choose a team size' })
    .int()
    .min(2, 'Team size must be at least 2')
    .max(8, 'Team size cannot exceed 8'),
});

export type TeamFormValues = z.infer<typeof teamFormSchema>;

export const requestMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .max(500, 'Message must be 500 characters or fewer')
    .optional()
    .or(z.literal('')),
});

export type RequestMessageValues = z.infer<typeof requestMessageSchema>;
