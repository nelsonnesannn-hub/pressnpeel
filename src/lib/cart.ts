// Cart — PUBLIC, client-safe. Shared by the cart store, the checkout page,
// the product/category pages and the Stripe checkout route (the server
// recomputes every total from the item fields; the posted totals are never
// trusted).
//
// Two kinds of line:
//   fixed — a catalog product at a fixed price (NFC keychains, acrylic
//           keychains, printable vinyl sheets by finish).
//   custom — made-to-order work (kiss cut, die cut, sticker packs).
//           Kiss cut is a flat rate — one sheet fee, whatever the sticker
//           count; die cut and sticker packs are priced from finish + size
//           + count. A design file is REQUIRED.
//
// Prices are in CENTS internally so half-cent unit prices round on the line
// total to the nearest whole cent.

import {
  getProduct,
  getOption,
  isSheetSize,
  sheetFeeCentsFor,
  type SheetSize,
} from "./pricing";

export type CartKind = "fixed" | "custom";

/** The seven vinyl finishes, in the order the shop lists them. */
export const VINYL_FINISHES = [
  "Matte vinyl white",
  "Glossy vinyl white",
  "Gold reflective vinyl",
  "Silver reflective vinyl",
  "Silver holographic vinyl",
  "Broken glass silver holographic",
  "Confetti/dotted silver holographic vinyl",
] as const;

/** Per-sticker base price at 5cm, in cents (owner's price list). */
export const FINISH_BASE_CENTS: Record<string, number> = {
  "Matte vinyl white": 70,
  "Glossy vinyl white": 90,
  "Gold reflective vinyl": 110,
  "Silver reflective vinyl": 110,
  "Silver holographic vinyl": 135,
  "Broken glass silver holographic": 135,
  "Confetti/dotted silver holographic vinyl": 135,
};

/** Sticker-pack backing fee: $1.50 per pack. */
export const PACK_FEE_CENTS = 150;

const BASE_SIZE_CM = 5;
const RATE_PER_CM_CENTS = 5;
const MIN_SIZE_CM = 4;
const MAX_SIZE_CM = 10;

/** Size options in 0.5cm steps, 4–10cm (stickers) — 5cm is the price floor. */
export function sizeOptions(maxCm: number): string[] {
  const steps = Math.floor((maxCm - MIN_SIZE_CM) / 0.5) + 1;
  return Array.from({ length: steps }, (_, i) =>
    (MIN_SIZE_CM + i * 0.5).toFixed(1).replace(/\.0$/, "")
  );
}

export const STICKER_SIZE_OPTIONS = sizeOptions(MAX_SIZE_CM);

export function isFinish(value: string): boolean {
  return Object.prototype.hasOwnProperty.call(FINISH_BASE_CENTS, value);
}

/** Parse a size string ("5", "5.5") into cm; falls back to the 5cm floor. */
export function sizeCmOf(size: string): number {
  const value = Number.parseFloat(size);
  return Number.isFinite(value) && value > 0 ? value : BASE_SIZE_CM;
}

/**
 * Per-sticker price in cents. Can be a half cent (5.5cm matte = 72.5c).
 * 5cm is the floor — a smaller size still pays the base. Null for an
 * unknown finish.
 */
export function stickerUnitCents(
  finish: string,
  size: string | number
): number | null {
  const base = FINISH_BASE_CENTS[finish];
  if (base === undefined) return null;
  const cm = typeof size === "number" ? size : sizeCmOf(size);
  const overCm = Math.max(0, cm - BASE_SIZE_CM);
  return base + overCm * RATE_PER_CM_CENTS;
}

export function formatUnitCents(cents: number): string {
  return cents % 1 === 0 ? `SGD $${(cents / 100).toFixed(2)}` : `SGD $${(cents / 100).toFixed(3)}`;
}

export function formatCents(cents: number): string {
  return `SGD $${(cents / 100).toFixed(2)}`;
}

/** Round to the nearest whole cent (Stripe takes whole cents only). */
export function roundCents(value: number): number {
  return Math.round(value);
}

export type CustomKind = "kiss-cut" | "die-cut" | "sticker-packs";

/** One item inside a sticker pack: a die-cut set or a kiss-cut sheet. */
export type PackItemKind = "die-cut" | "kiss-cut";

export type PackItem = {
  kind: PackItemKind;
  finish: string;
  sizeCm: number;
  stickerCount: number;
  /** Kiss-cut only — the sheet size (sets that sheet's fee). */
  sheetSize?: SheetSize;
  shape?: string;
  notes?: string;
  files: { name: string; size: number; type: string }[];
};

export type CartItem = {
  /** Stable per-line key (same product/options re-merge into one line). */
  id: string;
  kind: CartKind;
  name: string;
  /** Shown under the name (finish, size, counts). */
  detail: string;
  /** Unit price in cents — fixed products: price per unit; custom: per sticker. */
  unitCents: number;
  quantity: number;
  /** Whole cents. The server recomputes this from the fields below. */
  lineCents: number;
  image?: string;
  productSlug?: string;
  /** Fixed-price products only. */
  optionId?: string;
  priceUnit?: string;
  minQty?: number;
  /** Fixed products made with the customer's logo (NFC keychains):
      uploaded design files (required) + the link/notes for the design. */
  files?: { name: string; size: number; type: string }[];
  designNotes?: string;
  /** Custom items only. */
  custom?: {
    type: CustomKind;
    finish: string;
    sizeCm: number;
    stickerCount: number;
    /** Kiss cut only — the sheet size the customer picked. */
    sheetSize?: SheetSize;
    /** Sticker packs only — the items inside the pack. */
    packItems?: PackItem[];
    /** Sticker packs saved before packs became boxes — stickers per pack. */
    stickersPerPack?: number;
    shape?: string;
    whiteOffset?: boolean;
    notes?: string;
    /** Uploaded design files (required). */
    files: { name: string; size: number; type: string }[];
  };
};

// ---- line keys -----------------------------------------------------------

function fixedKey(slug: string, optionId: string, fileName?: string): string {
  // A design file makes the line unique — two logos never merge into one.
  return fileName
    ? `fixed:${slug}:${optionId}:${fileName.toLowerCase()}`
    : `fixed:${slug}:${optionId}`;
}

function customKey(fields: {
  type: CustomKind;
  finish: string;
  sizeCm: number;
  stickerCount: number;
  sheetSize?: string;
  stickersPerPack?: number;
  shape?: string;
  whiteOffset?: boolean;
  fileName?: string;
  /** Sticker packs only — the pack's contents, so different packs don't merge. */
  packKey?: string;
}): string {
  return [
    "custom",
    fields.type,
    fields.finish,
    fields.sizeCm.toFixed(1),
    fields.stickerCount,
    fields.sheetSize ?? "",
    fields.stickersPerPack ?? "",
    (fields.shape ?? "").trim().toLowerCase(),
    fields.whiteOffset ? "white" : "",
    (fields.fileName ?? "").toLowerCase(),
    fields.packKey ?? "",
  ].join("|");
}

/** Stable key for a pack's contents (kind, finish, size, count, sheet, shape). */
export function packItemsKey(items: PackItem[]): string {
  return JSON.stringify(
    items.map((item) => [
      item.kind,
      item.finish,
      item.sizeCm,
      item.stickerCount,
      item.sheetSize ?? "",
      (item.shape ?? "").trim().toLowerCase(),
    ])
  );
}

// ---- builders ------------------------------------------------------------

/** Build a fixed-price cart line from the catalog. Never trusts a posted price. */
export function fixedItemFromCatalog(
  slug: string,
  optionId: string,
  quantity: number,
  design?: {
    files: { name: string; size: number; type: string }[];
    notes?: string;
  }
): CartItem | null {
  const product = getProduct(slug);
  if (!product || !product.buyable) return null;
  const option = getOption(product, optionId);
  const qty = Math.max(
    product.min_qty,
    Math.min(100000, Math.floor(Number(quantity)) || product.min_qty)
  );
  return {
    id: fixedKey(product.slug, option.id, design?.files[0]?.name),
    kind: "fixed",
    name: product.name,
    detail: `${option.label} · ${product.material} · ${product.cut_type}`,
    unitCents: roundCents(option.price * 100),
    quantity: qty,
    lineCents: roundCents(option.price * 100) * qty,
    image: option.image ?? product.image,
    productSlug: product.slug,
    optionId: option.id,
    priceUnit: product.price_unit,
    minQty: product.min_qty,
    files: design?.files,
    designNotes: design?.notes?.trim() || undefined,
  };
}

export type CustomItemInput = {
  type: CustomKind;
  finish: string;
  size: string | number;
  stickerCount: number;
  /** Kiss cut only — the sheet size the customer picked. */
  sheetSize?: string;
  /** Sticker packs only — the items inside the pack. */
  packItems?: PackItem[];
  /** Sticker packs saved before packs became boxes — stickers per pack. */
  stickersPerPack?: number;
  shape?: string;
  whiteOffset?: boolean;
  notes?: string;
  files: { name: string; size: number; type: string }[];
};

/** Price of one pack item, in cents — for a kiss-cut sheet that is its
    sheet's flat fee, included in the pack total. Null for an unknown
    finish. */
export function packItemCents(item: PackItem): number | null {
  if (item.kind === "kiss-cut") {
    return sheetFeeCentsFor(item.sheetSize ?? "A6");
  }
  const unit = stickerUnitCents(item.finish, item.sizeCm);
  if (unit === null) return null;
  return roundCents(item.stickerCount * unit);
}

/** One pack's total in cents: its items at their own rates + the $1.50 pack
    fee once. A kiss-cut sheet inside costs its sheet's flat fee. Null when
    any item cannot be priced. */
export function packCents(items: PackItem[]): number | null {
  let sum = 0;
  for (const item of items) {
    const cents = packItemCents(item);
    if (cents === null) return null;
    sum += cents;
  }
  return sum + PACK_FEE_CENTS;
}

/** Total stickers inside one pack (its items' counts). */
export function packStickerCount(items: PackItem[]): number {
  return items.reduce((sum, item) => sum + item.stickerCount, 0);
}

/**
 * The pack items for a stored custom line: its own list, or — for lines
 * saved before packs became boxes — one die-cut item built from the old
 * finish/size/stickers-per-pack fields, priced exactly as before.
 */
export function packItemsOf(c: NonNullable<CartItem["custom"]>): PackItem[] {
  if (c.packItems && c.packItems.length > 0) return c.packItems;
  if (c.type === "sticker-packs" && c.stickersPerPack) {
    return [
      {
        kind: "die-cut",
        finish: c.finish,
        sizeCm: c.sizeCm,
        stickerCount: c.stickersPerPack,
        shape: c.shape,
        files: c.files,
      },
    ];
  }
  return [];
}

/** One pack item's summary, for the cart line, order record and Telegram. */
export function packItemSummary(item: PackItem): string {
  const count = `${item.stickerCount} sticker${item.stickerCount === 1 ? "" : "s"}`;
  const shape = item.shape ? ` (${item.shape})` : "";
  const notes = item.notes ? ` — ${item.notes}` : "";
  if (item.kind === "kiss-cut") {
    // No size shown: kiss-cut size comes from the customer's notes, not a
    // picked size (Nelson, 5 Dec 2026).
    return `${item.sheetSize} kiss-cut sheet · ${count}${shape}${notes}`;
  }
  return `${item.finish} · ${item.sizeCm}cm · ${count} die-cut${shape}${notes}`;
}

/**
 * Build a sticker-pack cart line: a box the customer fills with die-cut sets
 * and kiss-cut sheets. One line is one pack; quantity is the number of
 * identical packs. Total = packs x (items at their own rates + $1.50 pack
 * fee once). Each kiss-cut sheet inside costs its sheet's flat fee, included
 * in the pack total.
 */
function packItemFromInput(input: CustomItemInput): CartItem | null {
  const packs = Math.floor(Number(input.stickerCount));
  if (!Number.isFinite(packs) || packs < 1) return null;

  // The pack's own item list, or — for lines saved before packs became
  // boxes — one die-cut item from the old fields.
  let items = input.packItems ?? [];
  if (items.length === 0) {
    const perPack = Math.floor(Number(input.stickersPerPack));
    if (!Number.isFinite(perPack) || perPack < 1) return null;
    const sizeCm = sizeCmOf(
      typeof input.size === "number" ? String(input.size) : input.size
    );
    items = [
      {
        kind: "die-cut",
        finish: input.finish,
        sizeCm,
        stickerCount: perPack,
        shape: input.shape,
        files: input.files,
      },
    ];
  }

  for (const item of items) {
    if (!isFinish(item.finish)) return null;
    if (!Number.isFinite(item.stickerCount) || item.stickerCount < 1) return null;
    if (
      item.kind === "kiss-cut" &&
      (!item.sheetSize || !isSheetSize(item.sheetSize))
    ) {
      return null;
    }
    if (!item.files || item.files.length === 0) return null;
  }
  const one = packCents(items);
  if (one === null) return null;

  const files = items.flatMap((item) => item.files);
  const detail = items.map(packItemSummary).join(" + ");
  const parts = [detail];
  if (input.notes && input.notes.trim()) parts.push(input.notes.trim());
  if (files.length > 0) {
    parts.push(`design: ${files.map((f) => f.name).join(", ")}`);
  }

  return {
    id: customKey({
      type: "sticker-packs",
      finish: "",
      sizeCm: 0,
      stickerCount: packs,
      shape: "",
      fileName: files.map((f) => f.name).join(", ").toLowerCase(),
      packKey: packItemsKey(items),
    }),
    kind: "custom",
    name: "Sticker pack",
    detail: parts.join(" · "),
    unitCents: one,
    quantity: packs,
    // The $1.50 pack fee is inside the unit price (once per pack). Each
    // kiss-cut sheet's flat fee is inside the unit price too.
    lineCents: one * packs,
    custom: {
      type: "sticker-packs",
      finish: "",
      sizeCm: 0,
      stickerCount: packs,
      packItems: items,
      shape: undefined,
      whiteOffset: false,
      notes: (input.notes ?? "").trim(),
      files,
    },
  };
}

/**
 * Build a custom cart line. Returns null when the finish is unknown, a count
 * is missing, (for sticker packs) the pack is empty, or (for kiss cut) the
 * sheet size is missing.
 *
 * Totals:
 *   kiss cut      = the picked sheet's flat fee (A6 $2.55 / A5 $3.45 /
 *                   A4 $4.55 / A3 $6.50) — one fee per line, since one line
 *                   is one sheet, whatever the sticker count. No fit
 *                   restriction: any count is accepted.
 *   die cut       = per-sticker x sticker count
 *   sticker packs = one pack's items at their own rates + the $1.50 pack
 *                   fee once, for every pack in the order
 */
export function customItemFromInput(
  input: CustomItemInput
): CartItem | null {
  if (input.type === "sticker-packs") return packItemFromInput(input);

  const finish = input.finish;
  if (!isFinish(finish)) return null;

  const sizeCm = sizeCmOf(typeof input.size === "number" ? String(input.size) : input.size);
  // Kiss cut is a flat rate: one sheet fee, whatever the sticker count.
  // Die cut keeps the finish + size per-sticker price. The sheet size is
  // resolved below; the fee comes from it.
  const unit =
    input.type === "kiss-cut"
      ? null
      : stickerUnitCents(finish, sizeCm);
  if (input.type !== "kiss-cut" && unit === null) return null;

  const count = Math.floor(Number(input.stickerCount));
  if (!Number.isFinite(count) || count < 1) return null;

  // Kiss cut needs a picked sheet size (it sets the flat rate). There is no
  // fit check — any count is accepted and Nelson sorts out the layout.
  let sheetSize: SheetSize | undefined;
  let sheetFee = 0;
  if (input.type === "kiss-cut") {
    if (!input.sheetSize || !isSheetSize(input.sheetSize)) return null;
    sheetSize = input.sheetSize;
    sheetFee = sheetFeeCentsFor(sheetSize);
  }

  let lineCents = 0;
  let name = "";
  let detail = "";
  let quantity = 1;
  // One kiss-cut line is one sheet: its unit price is the sheet's flat fee
  // and its quantity is the number of identical sheets.
  let unitCents = unit ?? 0;

  if (input.type === "kiss-cut") {
    name = "Kiss cut stickers";
    unitCents = sheetFee;
    lineCents = sheetFee;
    // No size shown: kiss-cut size comes from the customer's notes, not a
    // picked size (Nelson, 5 Dec 2026). sizeCm is still stored for the
    // cart key and rebuilds.
    detail = `${finish} · ${count} sticker${count === 1 ? "" : "s"} · ${sheetSize} sheet`;
    quantity = 1;
  } else {
    name = "Die cut stickers";
    lineCents = roundCents(count * (unit ?? 0));
    detail = `${finish} · ${sizeCm}cm · ${count} sticker${count === 1 ? "" : "s"}`;
    quantity = count;
  }

  const shape = (input.shape ?? "").trim();
  const parts = [detail];
  if (shape) parts.push(`shape: ${shape}`);
  if (input.whiteOffset) parts.push("white offset");
  if (input.notes && input.notes.trim()) parts.push(input.notes.trim());
  if (input.files.length > 0) {
    parts.push(`design: ${input.files.map((f) => f.name).join(", ")}`);
  }

  return {
    id: customKey({
      type: input.type,
      finish,
      sizeCm,
      stickerCount: count,
      sheetSize,
      shape,
      whiteOffset: input.whiteOffset,
      fileName: input.files.map((f) => f.name).join(", ").toLowerCase(),
    }),
    kind: "custom",
    name,
    detail: parts.join(" · "),
    unitCents,
    quantity,
    // Kiss cut: the line total is the sheet's flat fee (one sheet per line).
    // Die cut: the line total is the per-sticker price x the sticker count.
    lineCents,
    custom: {
      type: input.type,
      finish,
      sizeCm,
      stickerCount: count,
      sheetSize,
      shape,
      whiteOffset: input.whiteOffset ?? false,
      notes: (input.notes ?? "").trim(),
      files: input.files,
    },
  };
}

/**
 * Stickers in one custom line, for the delivery piece threshold. A pack
 * counts every sticker inside it, per pack ordered. A kiss-cut line counts
 * its stickers per sheet x the number of sheets.
 */
export function customPieceCount(item: CartItem): number {
  const c = item.custom;
  if (!c) return 0;
  if (c.type === "sticker-packs") {
    return packStickerCount(packItemsOf(c)) * item.quantity;
  }
  if (c.type === "kiss-cut") {
    return c.stickerCount * item.quantity;
  }
  return item.quantity;
}
export function discountCentsFor(subtotalCents: number, percentOff: number): number {
  if (!percentOff || percentOff <= 0) return 0;
  return Math.round((subtotalCents * percentOff) / 100);
}

/** Recompute every line total from the item fields — the server's rule. */
export function recomputeLineCents(item: CartItem): number {
  if (item.kind === "fixed") return item.unitCents * item.quantity;
  const c = item.custom;
  if (!c) return item.lineCents;
  if (c.type === "kiss-cut") {
    // Flat rate: one sheet fee per sheet, whatever the sticker count.
    return roundCents(item.quantity * sheetFeeCentsFor(c.sheetSize ?? "A6"));
  }
  if (c.type === "sticker-packs") {
    const one = packCents(packItemsOf(c));
    if (one === null) return item.lineCents;
    return one * c.stickerCount;
  }
  const unit = stickerUnitCents(c.finish, c.sizeCm);
  if (unit === null) return item.lineCents;
  if (c.type === "die-cut") return roundCents(c.stickerCount * unit);
  return item.lineCents;
}

/**
 * Recompute a line total for a NEW quantity. Fixed lines and sticker packs
 * are priced per unit; die-cut lines are priced by sticker count, so their
 * quantity is the sticker count; a kiss-cut line's quantity is the number
 * of identical sheets, each at the sheet's flat fee.
 */
export function lineCentsForQuantity(item: CartItem, quantity: number): number {
  if (item.kind === "fixed") return item.unitCents * quantity;
  const c = item.custom;
  if (!c) return item.lineCents;
  if (c.type === "kiss-cut") {
    return roundCents(quantity * sheetFeeCentsFor(c.sheetSize ?? "A6"));
  }
  if (c.type === "sticker-packs") {
    const one = packCents(packItemsOf(c));
    if (one === null) return item.lineCents;
    return one * quantity;
  }
  const unit = stickerUnitCents(c.finish, c.sizeCm);
  if (unit === null) return item.lineCents;
  if (c.type === "die-cut") return roundCents(quantity * unit);
  return item.lineCents;
}

export function sanitizeItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<CartItem>;
    if (item.kind === "fixed") {
      if (!item.productSlug || !item.optionId) continue;
      const rebuilt = fixedItemFromCatalog(
        item.productSlug,
        item.optionId,
        item.quantity ?? 1
      );
      if (!rebuilt) continue;
      out.push(rebuilt);
    } else if (item.kind === "custom" && item.custom) {
      const c = item.custom;
      // A pack has no single finish — its items carry their own — so the
      // finish check applies to kiss-cut / die-cut only.
      const finishOk =
        c.type === "sticker-packs"
          ? Boolean(c.packItems?.length || c.stickersPerPack)
          : isFinish(c.finish);
      if (
        (c.type === "kiss-cut" || c.type === "die-cut" || c.type === "sticker-packs") &&
        finishOk &&
        Number.isFinite(c.sizeCm) &&
        Number.isFinite(c.stickerCount)
      ) {
        const rebuilt = customItemFromInput({
          type: c.type,
          finish: c.finish,
          size: c.sizeCm,
          stickerCount: c.stickerCount,
          sheetSize: c.sheetSize,
          packItems: c.packItems,
          stickersPerPack: c.stickersPerPack,
          shape: c.shape,
          whiteOffset: c.whiteOffset,
          notes: c.notes,
          files: Array.isArray(c.files) ? c.files : [],
        });
        if (rebuilt) out.push(rebuilt);
      }
    }
  }
  return out;
}

/** Merge two carts, adding quantities for matching line keys. */
export function mergeItems(base: CartItem[], extra: CartItem[]): CartItem[] {
  const map = new Map<string, CartItem>();
  for (const item of base) map.set(item.id, { ...item });
  for (const item of extra) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, { ...item });
      continue;
    }
    const quantity = existing.quantity + item.quantity;
    map.set(item.id, {
      ...existing,
      quantity,
      lineCents: lineCentsForQuantity(existing, quantity),
    });
  }
  return [...map.values()];
}

/** Total item count for the header badge. */
export function itemCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

// ---- localStorage persistence -------------------------------------------

const STORAGE_KEY = "pnp:cart:v1";

export function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return sanitizeItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // storage full / unavailable — the in-memory cart still works
  }
}

export function clearCartStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
