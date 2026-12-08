import { z } from 'zod';

export const DOUBT_CATEGORIES = ['academic', 'research', 'project', 'placement'] as const;
export type DoubtCategory = (typeof DOUBT_CATEGORIES)[number];

export const DOUBT_CATEGORY_LABELS: Record<DoubtCategory, string> = {
  academic: 'Academic',
  research: 'Research',
  project: 'Project',
  placement: 'Placement',
};

export const DOUBT_SORTS = ['newest', 'active', 'votes'] as const;
export type DoubtSort = (typeof DOUBT_SORTS)[number];

export const DOUBT_SORT_LABELS: Record<DoubtSort, string> = {
  newest: 'Newest',
  active: 'Most Active',
  votes: 'Most Voted',
};

export const DOUBT_TABS = ['for_you', 'all', 'mine', 'my_answers', 'unanswered'] as const;
export type DoubtTab = (typeof DOUBT_TABS)[number];

export const MAX_DOUBT_ATTACHMENTS = 3;
export const MAX_DOUBT_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_ATTACHMENT_MIMES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;

export type AllowedAttachmentMime = (typeof ALLOWED_ATTACHMENT_MIMES)[number];

const HEX_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTP_URL_REGEX = /^https?:\/\/.+/i;

export const doubtFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, 'Title must be at least 5 characters')
      .max(200, 'Title must be 200 characters or fewer'),
    body: z
      .string()
      .trim()
      .min(1, 'Please describe your doubt')
      .max(5000, 'Body must be 5000 characters or fewer'),
    category: z.enum(DOUBT_CATEGORIES, { message: 'Please select a category' }),
    subject_id: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || HEX_UUID_REGEX.test(val),
        'Please select a valid curriculum subject'
      ),
    problem_url: z
      .string()
      .trim()
      .max(500, 'Problem link must be 500 characters or fewer'),
    my_approach: z
      .string()
      .trim()
      .max(3000, 'My approach must be 3000 characters or fewer'),
    tags: z
      .array(
        z
          .string()
          .trim()
          .min(1, 'Tags cannot be empty')
          .max(30, 'Each tag must be 30 characters or fewer')
      )
      .max(5, 'Maximum 5 tags allowed'),
  })
  .superRefine((val, ctx) => {
    if (val.category === 'placement') {
      if (!val.problem_url) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['problem_url'],
          message: 'Problem link is required for placement doubts',
        });
      } else if (!HTTP_URL_REGEX.test(val.problem_url)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['problem_url'],
          message: 'Problem link must start with http:// or https://',
        });
      }
    }
  });

export type DoubtFormValues = z.infer<typeof doubtFormSchema>;

/**
 * Validates untrusted query parameters coming from PrepTracker ("Ask about this problem").
 * Only used for safe form prefill; never auto-submits.
 */
export const prepTrackerPrefillSchema = z.object({
  category: z.literal('placement'),
  title: z.string().trim().min(1).max(200),
  problem_url: z
    .string()
    .trim()
    .max(500)
    .regex(HTTP_URL_REGEX)
    .optional(),
});

export interface ProblemPlatformInfo {
  label: 'LeetCode' | 'GeeksforGeeks' | 'Codeforces' | 'Problem Link';
  host: string;
}

export function getProblemPlatformInfo(url: string | null | undefined): ProblemPlatformInfo | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host.includes('leetcode.com')) {
      return { label: 'LeetCode', host };
    }
    if (host.includes('geeksforgeeks.org')) {
      return { label: 'GeeksforGeeks', host };
    }
    if (host.includes('codeforces.com')) {
      return { label: 'Codeforces', host };
    }
    return { label: 'Problem Link', host };
  } catch {
    return null;
  }
}

export const answerFormSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Answer cannot be empty')
    .max(5000, 'Answer must be 5000 characters or fewer'),
});

export type AnswerFormValues = z.infer<typeof answerFormSchema>;

export const reportContentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Please explain the issue (at least 5 characters)')
    .max(500, 'Reason must be 500 characters or fewer'),
});

export type ReportContentValues = z.infer<typeof reportContentSchema>;

export interface ValidatedAttachmentFile {
  file: File;
  mime: AllowedAttachmentMime;
  ext: 'png' | 'jpg' | 'webp' | 'pdf';
}

/**
 * Verifies extension, declared MIME (when present), <= 5 MB size, and
 * actual magic header bytes for PNG, JPEG, WebP, and PDF files.
 */
export async function validateDoubtAttachmentFile(
  file: File
): Promise<{ valid: ValidatedAttachmentFile } | { error: string }> {
  if (file.size <= 0) {
    return { error: `"${file.name}" is empty.` };
  }
  if (file.size > MAX_DOUBT_ATTACHMENT_BYTES) {
    return { error: `"${file.name}" exceeds the 5 MB limit.` };
  }

  const lower = file.name.toLowerCase();
  let expectedExt: 'png' | 'jpg' | 'webp' | 'pdf' | null = null;
  let expectedMime: AllowedAttachmentMime | null = null;

  if (lower.endsWith('.png')) {
    expectedExt = 'png';
    expectedMime = 'image/png';
  } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    expectedExt = 'jpg';
    expectedMime = 'image/jpeg';
  } else if (lower.endsWith('.webp')) {
    expectedExt = 'webp';
    expectedMime = 'image/webp';
  } else if (lower.endsWith('.pdf')) {
    expectedExt = 'pdf';
    expectedMime = 'application/pdf';
  }

  if (!expectedExt || !expectedMime) {
    return {
      error: `"${file.name}" is not a supported file type. Allowed: PNG, JPEG, WebP, or PDF.`,
    };
  }

  if (file.type && file.type.toLowerCase() !== expectedMime) {
    return {
      error: `"${file.name}" has mismatched MIME type (${file.type}). Expected ${expectedMime}.`,
    };
  }

  let bytes: Uint8Array;
  try {
    const buffer = await file.slice(0, 12).arrayBuffer();
    bytes = new Uint8Array(buffer);
  } catch {
    return { error: `Could not read "${file.name}" to verify its file signature.` };
  }

  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  const isJpeg =
    bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50; // P

  const isPdf =
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d; // -

  const matchesMagic =
    (expectedMime === 'image/png' && isPng) ||
    (expectedMime === 'image/jpeg' && isJpeg) ||
    (expectedMime === 'image/webp' && isWebp) ||
    (expectedMime === 'application/pdf' && isPdf);

  if (!matchesMagic) {
    return {
      error: `"${file.name}" failed magic-byte verification for ${expectedMime}.`,
    };
  }

  return {
    valid: {
      file,
      mime: expectedMime,
      ext: expectedExt,
    },
  };
}
