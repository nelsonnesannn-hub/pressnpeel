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
// Kiss-cut stickers are ordered BY SHEET, not by a fit calculation:
//   order total = the picked sheet size's fee (one fee per sheet)
//                 + $0.20 per sticker on the sheet, flat for every vinyl.
// The vinyl type, sticker size and shape are still chosen — they decide what
// gets printed and how Nelson lays the sheet out — but they do not change
// the price. There is NO fit restriction: whatever count the customer types
// is accepted, and Nelson sorts out the layout with them if it cannot be
// done on the picked size.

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

/** Flat per-sticker charge for kiss cut, in cents — same for every vinyl. */
export const KISS_CUT_PER_STICKER_CENTS = 20;

const KISS_CUT_BASE_SIZE_CM = 5;

/** Parse a size string ("5", "5.5") into cm; falls back to the 5cm floor. */
export function kissCutSizeCm(size: string): number {
  const value = Number.parseFloat(size);
  return Number.isFinite(value) && value > 0 ? value : KISS_CUT_BASE_SIZE_CM;
}

/**
 * Kiss-cut order total in whole cents: the picked sheet size's fee + $0.20
 * per sticker. Null without a sticker count or a picked sheet size. There is
 * no fit check — any count is accepted and Nelson sorts out the layout.
 */
export function kissCutTotalCents(
  stickerCount: number,
  sheetSize: string
): number | null {
  const count = Math.floor(Number(stickerCount));
  if (!Number.isFinite(count) || count < 1) return null;
  if (!isSheetSize(sheetSize)) return null;
  return count * KISS_CUT_PER_STICKER_CENTS + sheetFeeCentsFor(sheetSize);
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
