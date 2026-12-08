import { z } from 'zod';

export const MARKET_CATEGORIES = [
  'books',
  'electronics',
  'lab-equipment',
  'stationery',
  'sports',
  'clothing',
  'other',
] as const;
export type MarketCategory = (typeof MARKET_CATEGORIES)[number];

export const MARKET_CATEGORY_LABELS: Record<MarketCategory, string> = {
  books: 'Books & Notes',
  electronics: 'Electronics',
  'lab-equipment': 'Lab Equipment',
  stationery: 'Stationery',
  sports: 'Sports Gear',
  clothing: 'Clothing & Coats',
  other: 'Other',
};

export const LISTING_KINDS = ['sell', 'rent', 'free'] as const;
export type ListingKind = (typeof LISTING_KINDS)[number];

export const LISTING_KIND_LABELS: Record<ListingKind, string> = {
  sell: 'For Sale',
  rent: 'For Rent',
  free: 'Free / Giveaway',
};

export const LISTING_CONDITIONS = ['new', 'good', 'fair', 'worn'] as const;
export type ListingCondition = (typeof LISTING_CONDITIONS)[number];

export const LISTING_CONDITION_LABELS: Record<ListingCondition, string> = {
  new: 'New / Unused',
  good: 'Good',
  fair: 'Fair',
  worn: 'Worn',
};

export const CONTACT_METHODS = ['phone', 'email'] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number];

export const CONTACT_METHOD_LABELS: Record<ContactMethod, string> = {
  phone: 'Phone / WhatsApp',
  email: 'RVCE Email',
};

export const WANTED_ACCEPTS = ['buy', 'rent', 'free'] as const;
export type WantedAccept = (typeof WANTED_ACCEPTS)[number];

export const WANTED_ACCEPT_LABELS: Record<WantedAccept, string> = {
  buy: 'Buy',
  rent: 'Rent',
  free: 'Borrow / Free',
};

export const OFFER_TYPES = ['sell', 'rent', 'free'] as const;
export type OfferType = (typeof OFFER_TYPES)[number];

export const OFFER_TYPE_LABELS: Record<OfferType, string> = {
  sell: 'Sell',
  rent: 'Rent out',
  free: 'Give / Lend free',
};

export const MAX_MARKET_IMAGES = 3;
export const MAX_MARKET_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_MARKET_PRICE = 1_000_000;

export const MARKET_SAFETY_NOTICE =
  "Meet on campus. Inspect before paying. Never pay in advance. CampusConnect doesn't handle money.";

function parseOptionalPrice(val: string | undefined): number | null {
  if (!val || val.trim() === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : NaN;
}

export const listingFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(120, 'Title must be 120 characters or fewer'),
    description: z
      .string()
      .trim()
      .min(1, 'Description / specifications are required')
      .max(2000, 'Description must be 2000 characters or fewer'),
    category: z.enum(MARKET_CATEGORIES, { message: 'Please select a category' }),
    kind: z.enum(LISTING_KINDS, { message: 'Please select listing type' }),
    selling_price: z.string().trim().optional(),
    cost_price: z.string().trim().optional(),
    rent_price: z.string().trim().optional(),
    reason: z
      .string()
      .trim()
      .max(300, 'Reason must be 300 characters or fewer')
      .optional(),
    condition: z.enum(LISTING_CONDITIONS, { message: 'Please select condition' }),
    pickup_location: z
      .string()
      .trim()
      .min(2, 'Pickup location is required (e.g. Hostel Block / Library)')
      .max(150, 'Pickup location must be 150 characters or fewer'),
    contact_methods: z
      .array(z.enum(CONTACT_METHODS))
      .min(1, 'Select at least one contact method'),
  })
  .superRefine((val, ctx) => {
    const sell = parseOptionalPrice(val.selling_price);
    const cost = parseOptionalPrice(val.cost_price);
    const rent = parseOptionalPrice(val.rent_price);

    if (cost !== null && (Number.isNaN(cost) || cost < 0 || cost > MAX_MARKET_PRICE)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cost_price'],
        message: 'Original price must be between ₹0 and ₹10,00,000',
      });
    }

    if (val.kind === 'sell') {
      if (sell === null || Number.isNaN(sell) || sell < 0 || sell > MAX_MARKET_PRICE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['selling_price'],
          message: 'Selling price is required (₹0 to ₹10,00,000)',
        });
      }
    } else if (
      sell !== null &&
      (Number.isNaN(sell) || sell < 0 || sell > MAX_MARKET_PRICE)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['selling_price'],
        message: 'Price must be between ₹0 and ₹10,00,000',
      });
    }

    if (rent !== null && (Number.isNaN(rent) || rent < 0 || rent > MAX_MARKET_PRICE)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rent_price'],
        message: 'Rent price/day must be between ₹0 and ₹10,00,000',
      });
    }
  });

export type ListingFormValues = z.infer<typeof listingFormSchema>;

export const wantedFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(120, 'Title must be 120 characters or fewer'),
    description: z
      .string()
      .trim()
      .min(1, 'Please describe what you are looking for')
      .max(1000, 'Description must be 1000 characters or fewer'),
    reason: z
      .string()
      .trim()
      .max(300, 'Reason must be 300 characters or fewer')
      .optional(),
    category: z.enum(MARKET_CATEGORIES, { message: 'Please select a category' }),
    needed_by: z.string().trim().min(1, 'Please choose a needed-by date'),
    urgent: z.boolean(),
    accepts: z
      .array(z.enum(WANTED_ACCEPTS))
      .min(1, 'Select at least one option (Buy, Rent, or Borrow/Free)'),
    budget: z.string().trim().optional(),
    contact_methods: z
      .array(z.enum(CONTACT_METHODS))
      .min(1, 'Select at least one contact method'),
  })
  .superRefine((val, ctx) => {
    const budget = parseOptionalPrice(val.budget);
    if (
      budget !== null &&
      (Number.isNaN(budget) || budget < 0 || budget > MAX_MARKET_PRICE)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['budget'],
        message: 'Budget must be between ₹0 and ₹10,00,000',
      });
    }

    const parsedDate = new Date(`${val.needed_by}T00:00:00`);
    if (Number.isNaN(parsedDate.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['needed_by'],
        message: 'Invalid date',
      });
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const maxDate = new Date(today);
    maxDate.setDate(maxDate.getDate() + 30);

    if (parsedDate < today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['needed_by'],
        message: 'Needed-by date cannot be in the past',
      });
    } else if (parsedDate > maxDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['needed_by'],
        message: 'Needed-by date must be within the next 30 days',
      });
    }
  });

export type WantedFormValues = z.infer<typeof wantedFormSchema>;

export const offerFormSchema = z
  .object({
    offer_type: z.enum(OFFER_TYPES, { message: 'Select how you want to offer this' }),
    price: z.string().trim().optional(),
    message: z
      .string()
      .trim()
      .max(500, 'Message must be 500 characters or fewer')
      .optional(),
    contact_methods: z
      .array(z.enum(CONTACT_METHODS))
      .min(1, 'Select at least one contact method'),
  })
  .superRefine((val, ctx) => {
    if (val.offer_type === 'free') return;
    const price = parseOptionalPrice(val.price);
    if (price !== null && (Number.isNaN(price) || price < 0 || price > MAX_MARKET_PRICE)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['price'],
        message: 'Price must be between ₹0 and ₹10,00,000',
      });
    }
  });

export type OfferFormValues = z.infer<typeof offerFormSchema>;

export const reportMarketSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Please explain the issue (at least 5 characters)')
    .max(500, 'Reason must be 500 characters or fewer'),
});

export type ReportMarketValues = z.infer<typeof reportMarketSchema>;

export interface ValidatedMarketImage {
  file: File;
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
}

/**
 * Verifies extension, MIME, <= 5 MB size, and magic header bytes for PNG/JPEG/WebP.
 */
export async function validateMarketImageFile(
  file: File
): Promise<{ valid: ValidatedMarketImage } | { error: string }> {
  if (file.size <= 0) {
    return { error: `"${file.name}" is empty.` };
  }
  if (file.size > MAX_MARKET_IMAGE_BYTES) {
    return { error: `"${file.name}" exceeds the 5 MB image limit.` };
  }

  const lower = file.name.toLowerCase();
  let expectedExt: 'png' | 'jpg' | 'webp' | null = null;
  let expectedMime: 'image/png' | 'image/jpeg' | 'image/webp' | null = null;

  if (lower.endsWith('.png')) {
    expectedExt = 'png';
    expectedMime = 'image/png';
  } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    expectedExt = 'jpg';
    expectedMime = 'image/jpeg';
  } else if (lower.endsWith('.webp')) {
    expectedExt = 'webp';
    expectedMime = 'image/webp';
  }

  if (!expectedExt || !expectedMime) {
    return { error: `"${file.name}" must be a PNG, JPEG, or WebP image.` };
  }

  if (file.type && file.type.toLowerCase() !== expectedMime) {
    return { error: `"${file.name}" has mismatched MIME type (${file.type}).` };
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  } catch {
    return { error: `Could not verify "${file.name}".` };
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
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  const ok =
    (expectedMime === 'image/png' && isPng) ||
    (expectedMime === 'image/jpeg' && isJpeg) ||
    (expectedMime === 'image/webp' && isWebp);

  if (!ok) {
    return {
      error: `"${file.name}" failed image signature check for ${expectedMime}.`,
    };
  }

  return { valid: { file, mime: expectedMime, ext: expectedExt } };
}
