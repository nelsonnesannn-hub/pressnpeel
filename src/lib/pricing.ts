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
  return `SGD $${amount.toFixed(2)}`;
}

// ---- Kiss-cut sticker pricing -------------------------------------------
// Kiss-cut stickers are ordered BY SHEET: a flat fee per sheet (A6 $2.55 /
// A5 $3.45 / A4 $4.55 / A3 $6.50 — Nelson, 5 Dec 2026). Since 30 Dec 2026
// the customer also gives the sticker size (width x height, cm) and the
// quantity, and the site works out how many stickers fit on one sheet.
// Fit area (Nelson, 30 Dec 2026 evening): A3/A4 use the Cricut Print Then
// Cut cut area (inside the sensor marks — smaller than the sheet); A5/A6
// use the FULL sheet size. Sheets needed =
// ceil(quantity / stickers-per-sheet); charge = sheets x sheet fee. A
// sticker too big for the fit area in both orientations cannot be ordered
// on that sheet size.

/** Kiss-cut sheet sizes, in mm, with the fee charged for that sheet and
    the fit area in cm stickers are laid out in. A4/A3 fit areas are
    Cricut's official Print Then Cut cut areas; A6/A5 use the full sheet
    size (Nelson, 30 Dec 2026 evening). */
export type SheetSize = "A6" | "A5" | "A4" | "A3";
export const SHEET_SIZES: {
  size: SheetSize;
  widthMm: number;
  heightMm: number;
  feeCents: number;
  cutWidthCm: number;
  cutHeightCm: number;
}[] = [
  { size: "A6", widthMm: 105, heightMm: 148, feeCents: 255, cutWidthCm: 10.5, cutHeightCm: 14.8 },
  { size: "A5", widthMm: 148, heightMm: 210, feeCents: 345, cutWidthCm: 14.8, cutHeightCm: 21 },
  { size: "A4", widthMm: 210, heightMm: 297, feeCents: 455, cutWidthCm: 18.3, cutHeightCm: 26.98 },
  { size: "A3", widthMm: 297, heightMm: 420, feeCents: 650, cutWidthCm: 27, cutHeightCm: 39.2 },
];

export function isSheetSize(value: string): value is SheetSize {
  return SHEET_SIZES.some((s) => s.size === value);
}

/** Fee in cents for one sheet of the given size. */
export function sheetFeeCentsFor(size: SheetSize): number {
  return SHEET_SIZES.find((s) => s.size === size)?.feeCents ?? 0;
}

/** Gap left between stickers when laying out a sheet, in cm. */
export const KISS_CUT_GAP_CM = 0.5;

const KISS_CUT_BASE_SIZE_CM = 5;

/** Parse a size string ("5", "5.5") into cm; falls back to the 5cm floor. */
export function kissCutSizeCm(size: string): number {
  const value = Number.parseFloat(size);
  return Number.isFinite(value) && value > 0 ? value : KISS_CUT_BASE_SIZE_CM;
}

/**
 * How many stickers of widthCm x heightCm fit on one sheet of the given
 * size, laid out in a grid with KISS_CUT_GAP_CM between stickers. Tries
 * the sticker rotated 90 degrees too and takes the better fit. 0 when the
 * sticker is bigger than the fit area in both orientations (or the size
 * is not a positive number).
 */
export function stickersPerSheet(
  sheetSize: string,
  widthCm: number,
  heightCm: number
): number {
  const sheet = SHEET_SIZES.find((s) => s.size === sheetSize);
  if (!sheet) return 0;
  const w = Number(widthCm);
  const h = Number(heightCm);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return 0;
  const fit = (sw: number, sh: number) =>
    Math.floor((sheet.cutWidthCm + KISS_CUT_GAP_CM) / (sw + KISS_CUT_GAP_CM)) *
    Math.floor((sheet.cutHeightCm + KISS_CUT_GAP_CM) / (sh + KISS_CUT_GAP_CM));
  return Math.max(fit(w, h), fit(h, w));
}

/**
 * Sheets needed for stickerCount stickers of widthCm x heightCm on the
 * given sheet size. Null when the count is missing or the sticker does
 * not fit the sheet at all.
 */
export function sheetsNeeded(
  stickerCount: number,
  sheetSize: string,
  widthCm: number,
  heightCm: number
): number | null {
  const count = Math.floor(Number(stickerCount));
  if (!Number.isFinite(count) || count < 1) return null;
  const perSheet = stickersPerSheet(sheetSize, widthCm, heightCm);
  if (perSheet < 1) return null;
  return Math.ceil(count / perSheet);
}

/**
 * Kiss-cut order total in whole cents: sheets needed x the sheet fee.
 * Null without a sticker count, a picked sheet size, a sticker size, or
 * when the sticker is too big for the sheet.
 */
export function kissCutTotalCents(
  stickerCount: number,
  sheetSize: string,
  widthCm: number,
  heightCm: number
): number | null {
  if (!isSheetSize(sheetSize)) return null;
  const sheets = sheetsNeeded(stickerCount, sheetSize, widthCm, heightCm);
  if (sheets === null) return null;
  return sheets * sheetFeeCentsFor(sheetSize);
}

// ---- NFC keychain pricing ----------------------------------------------
// NFC keychains start at $5.10 for 4cm, then +$0.50 per 0.5cm size step
// (Nelson, 4 Dec 2026): 4cm $5.10, 4.5cm $5.60, 5cm $6.10, 5.5cm $6.60,
// 6cm $7.10. Sizes below 4cm pay the 4cm price.
export const NFC_KEYCHAIN_BASE_CENTS = 510;
export const NFC_KEYCHAIN_STEP_CENTS = 50;
export function nfcKeychainUnitCents(sizeCm: number): number {
  const steps = Math.max(0, Math.round((sizeCm - 4) / 0.5));
  return NFC_KEYCHAIN_BASE_CENTS + steps * NFC_KEYCHAIN_STEP_CENTS;
}
