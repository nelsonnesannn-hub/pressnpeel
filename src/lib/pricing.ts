// Pricing helpers — PUBLIC, client-safe (imports only the catalog).
// The server recomputes every total from here; the client only displays it.
import { products, type ProductRow, type PriceOption } from "./catalog";

export function getProduct(slug: string): ProductRow | undefined {
  return products.find((p) => p.slug === slug);
}

export function getOption(product: ProductRow, optionId: string): PriceOption {
  return (
    product.options.find((o) => o.id === optionId) ?? product.options[0]
  );
}

export function computeTotal(unitPrice: number, quantity: number): number {
  return Math.round(unitPrice * quantity * 100) / 100;
}

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function formatSGD(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

// ---- Kiss-cut sticker pricing -------------------------------------------
// Kiss-cut stickers are ordered BY STICKER, not by sheet:
//   order total = per-sticker price x total number of stickers
//                 + the picked sheet size's fee (one fee per sheet).
// Per-sticker price = finish base at 5cm + 5c per cm over 5cm (5cm is the
// floor — smaller sizes still pay the base). Half-cent unit prices round on
// the line total to the nearest whole cent (Stripe takes whole cents only).
// The stickers must fit on ONE sheet of the picked size — otherwise the
// customer has to pick a bigger sheet.

/** Kiss-cut sheet sizes, in mm, with the fee charged for that sheet. */
export type SheetSize = "A6" | "A5" | "A4" | "A3";
export const SHEET_SIZES: {
  size: SheetSize;
  widthMm: number;
  heightMm: number;
  feeCents: number;
}[] = [
  { size: "A6", widthMm: 105, heightMm: 148, feeCents: 255 },
  { size: "A5", widthMm: 148, heightMm: 210, feeCents: 345 },
  { size: "A4", widthMm: 210, heightMm: 297, feeCents: 455 },
  { size: "A3", widthMm: 297, heightMm: 420, feeCents: 650 },
];

export function isSheetSize(value: string): value is SheetSize {
  return SHEET_SIZES.some((s) => s.size === value);
}

/** Fee in cents for one sheet of the given size. */
export function sheetFeeCentsFor(size: SheetSize): number {
  return SHEET_SIZES.find((s) => s.size === size)?.feeCents ?? 0;
}

/**
 * How many square stickers of `stickerCm` fit on one sheet of `size`,
 * laid out in a plain grid. No margin is reserved — stickers sit edge to
 * edge the way they do on a real cut sheet.
 */
export function sheetCapacity(size: SheetSize, stickerCm: number): number {
  const sheet = SHEET_SIZES.find((s) => s.size === size);
  if (!sheet) return 0;
  const mm = Math.max(1, stickerCm * 10);
  const cols = Math.floor(sheet.widthMm / mm);
  const rows = Math.floor(sheet.heightMm / mm);
  return Math.max(0, cols * rows);
}

/** Smallest sheet that holds `count` stickers of `stickerCm`, or null. */
export function smallestSheetFor(
  stickerCm: number,
  count: number
): SheetSize | null {
  for (const s of SHEET_SIZES) {
    if (sheetCapacity(s.size, stickerCm) >= count) return s.size;
  }
  return null;
}
const KISS_CUT_RATE_PER_CM_CENTS = 5;

/** Finish base price per sticker at 5cm, in cents. */
export const KISS_CUT_FINISH_BASE_CENTS: Record<string, number> = {
  "Matte vinyl white": 70,
  "Glossy vinyl white": 90,
  "Gold reflective vinyl": 110,
  "Silver reflective vinyl": 110,
  "Silver holographic vinyl": 135,
  "Broken glass silver holographic": 135,
  "Confetti/dotted silver holographic vinyl": 135,
};

const KISS_CUT_BASE_SIZE_CM = 5;

/** Parse a size string ("5", "5.5") into cm; falls back to the 5cm floor. */
export function kissCutSizeCm(size: string): number {
  const value = Number.parseFloat(size);
  return Number.isFinite(value) && value > 0 ? value : KISS_CUT_BASE_SIZE_CM;
}

/**
 * Per-sticker price in cents. Can be a half cent (e.g. 5.5cm matte = 72.5).
 * Returns null when the finish is not one of the 7 vinyl finishes.
 */
export function kissCutStickerCents(
  finish: string,
  sizeCm: number
): number | null {
  const base = KISS_CUT_FINISH_BASE_CENTS[finish];
  if (base === undefined) return null;
  const overCm = Math.max(0, sizeCm - KISS_CUT_BASE_SIZE_CM);
  return base + overCm * KISS_CUT_RATE_PER_CM_CENTS;
}

/**
 * Order total in whole cents: (per-sticker price x sticker count, rounded to
 * the nearest whole cent) + the picked sheet size's fee. Null without a
 * valid finish or sticker count, without a picked sheet size, or when the
 * stickers do not fit on one sheet of the picked size.
 */
export function kissCutTotalCents(
  finish: string,
  sizeCm: number,
  stickerCount: number,
  sheetSize: string
): number | null {
  const perSticker = kissCutStickerCents(finish, sizeCm);
  if (perSticker === null) return null;
  const count = Math.floor(Number(stickerCount));
  if (!Number.isFinite(count) || count < 1) return null;
  if (!isSheetSize(sheetSize)) return null;
  if (count > sheetCapacity(sheetSize, sizeCm)) return null;
  return Math.round(count * perSticker) + sheetFeeCentsFor(sheetSize);
}

/**
 * Per-sticker price for display: $0.70, or $0.725 when the unit price is a
 * half cent. The line total is what rounds, not the unit price.
 */
export function formatKissCutUnit(cents: number): string {
  return cents % 1 === 0
    ? formatSGD(cents / 100)
    : `$${(cents / 100).toFixed(3)}`;
}
