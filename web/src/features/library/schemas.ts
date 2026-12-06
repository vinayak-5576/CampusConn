import { z } from 'zod';

export const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const RESOURCE_TYPES = [
  'notes',
  'pyq',
  'ppt',
  'book',
  'placement',
  'link',
] as const;

export type ResourceTypeValue = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_TYPE_LABELS: Record<ResourceTypeValue, string> = {
  notes: 'Notes',
  pyq: 'PYQ',
  ppt: 'PPT / Slides',
  book: 'Book / Reference',
  placement: 'Placement',
  link: 'External Link',
};

export const linkItemSchema = z.object({
  id: z.string().optional(),
  label: z
    .string()
    .trim()
    .min(1, 'Link label is required')
    .max(160, 'Label must be 160 characters or fewer'),
  url: z
    .string()
    .trim()
    .regex(/^https?:\/\/.+/i, 'URL must start with http:// or https://')
    .max(1000, 'URL is too long'),
});

export const resourceFormSchema = z.object({
  subject_id: z
    .string()
    .trim()
    .regex(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      'Please select a subject folder'
    ),
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(160, 'Title must be 160 characters or fewer'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be 2000 characters or fewer')
    .optional()
    .or(z.literal('')),
  type: z.enum(RESOURCE_TYPES, { message: 'Please select a resource type' }),
  tags: z.array(z.string().trim().min(1).max(32)).max(10, 'Maximum 10 tags allowed'),
  links: z.array(linkItemSchema).max(20, 'Maximum 20 links allowed'),
});

export type ResourceFormValues = z.infer<typeof resourceFormSchema>;

export const reportFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Please explain the issue (at least 5 characters)')
    .max(500, 'Reason must be 500 characters or fewer'),
});

export type ReportFormValues = z.infer<typeof reportFormSchema>;

/**
 * Validates that a selected file is a genuine PDF (type/extension, <= 10 MB,
 * and starts with the `%PDF-` magic byte header).
 */
export async function validatePdfFile(file: File): Promise<string | null> {
  const lowerName = file.name.toLowerCase();
  const hasPdfExt = lowerName.endsWith('.pdf');
  const hasPdfMime = file.type === 'application/pdf' || file.type === '';

  if (!hasPdfExt || !hasPdfMime) {
    return `"${file.name}" is not a PDF file. Only .pdf files are allowed.`;
  }

  if (file.size <= 0) {
    return `"${file.name}" is empty.`;
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    return `"${file.name}" exceeds the 10 MB limit.`;
  }

  try {
    const header = await file.slice(0, 5).text();
    if (header !== '%PDF-') {
      return `"${file.name}" does not have a valid %PDF- file signature.`;
    }
  } catch {
    return `Could not read "${file.name}" to verify PDF header.`;
  }

  return null;
}
