import { z } from 'zod';

export const RVCE_DEPARTMENTS = [
  'CSE',
  'ISE',
  'CSE-AIML',
  'CSE-CY',
  'CSE-DS',
  'ECE',
  'EEE',
  'ETE',
  'ME',
  'AE',
  'CV',
  'BT',
  'CH',
  'IEM',
] as const;

const LEGACY_DEPARTMENT_MAP: Record<string, string> = {
  AIML: 'CSE-AIML',
  'CS-AIML': 'CSE-AIML',
  'CS-CY': 'CSE-CY',
  'CS-DS': 'CSE-DS',
};

export function normalizeDepartment(department?: string | null): string {
  const cleaned = (department || '').trim();
  if (!cleaned) return 'CSE';
  return LEGACY_DEPARTMENT_MAP[cleaned.toUpperCase()] ?? cleaned;
}

export const SUGGESTED_SKILLS = [
  'React',
  'TypeScript',
  'Python',
  'C++',
  'Java',
  'Node.js',
  'SQL',
  'Machine Learning',
  'UI/UX',
  'Figma',
  'Embedded / IoT',
  'CAD / SolidWorks',
] as const;

export function isRvceEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith('@rvce.edu.in');
}

export const onboardingSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must be 100 characters or fewer'),
  usn: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^1RV\d{2}[A-Z]{2,4}\d{3}$/,
      'Enter a valid RVCE USN (e.g. 1RV23CS001)'
    ),
  department: z
    .string()
    .trim()
    .min(2, 'Please select your department'),
  year: z
    .number({ message: 'Please select your year' })
    .int()
    .min(1, 'Year must be between 1 and 4')
    .max(4, 'Year must be between 1 and 4'),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  bio: z
    .string()
    .trim()
    .max(280, 'Bio must be 280 characters or fewer')
    .optional()
    .or(z.literal('')),
  skills: z
    .array(z.string().trim().min(1).max(32))
    .min(1, 'Add at least 1 skill')
    .max(15, 'Maximum 15 skills allowed'),
  looking_for_team: z.boolean(),
});

export type OnboardingFormValues = z.infer<typeof onboardingSchema>;
