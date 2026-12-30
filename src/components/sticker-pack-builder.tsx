"use client";

// Sticker pack builder.
//
// A pack is a box the customer fills: they add items one by one, each item
// either a set of die-cut stickers (vinyl, size, count, shape) or a
// kiss-cut item (sheet size, vinyl, sticker width + height, count, shape,
// design files, layout notes — priced sheets-needed x sheet fee from the
// Cricut cut area; too big for the sheet blocks adding). A
// pack can be only die-cut, only kiss-cut, or a mix. They check out the
// whole pack as one order.
//
// Pricing: each item at its own rate, then the $1.50 pack fee once on top
// of the whole pack. Pack total = sum of items + $1.50. Each kiss-cut
// item's sheet fees are inside its price, so the total shown here is the
// all-in total the customer pays.
//
// Backing options are out of scope — there are no backing choices here.
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  FINISH_BASE_CENTS,
  PACK_FEE_CENTS,
  customItemFromInput,
  formatCents,
  isFinish,
  packItemSummary,
  sizeOptions,
  stickerUnitCents,
  type CartItem,
  type PackItem,
  type PackItemKind,
} from "@/lib/cart";
import {
  SHEET_SIZES,
  kissCutTotalCents,
  sheetFeeCentsFor,
  sheetsNeeded,
  stickersPerSheet,
  type SheetSize,
} from "@/lib/pricing";
import { stageFilesWithMeta } from "@/lib/upload-client";
import { stockKeyForCustom } from "@/lib/stock-keys";
import { useCart } from "./cart-store";
import { KissCutSpillHint } from "./kiss-cut-spill-hint";
import { flagsFor, useStock } from "./use-stock";

const FINISH_LABELS = Object.keys(FINISH_BASE_CENTS);

function UploadBox({
  files,
  onChange,
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/60 px-4 py-6 text-center transition-colors hover:border-[#FFD60A]/50">
        <span className="text-2xl">⬆️</span>
        <span className="mt-2 text-sm font-medium text-slate-300">
          {files.length > 0
            ? `${files.length} file${files.length === 1 ? "" : "s"} selected`
            : "Drop your design files here or click to browse"}
        </span>
        <span className="mt-1 text-xs text-slate-400">
          PNG, JPG, PDF or SVG — up to 8MB each. One file, or one per sticker.
        </span>
        <input
          type="file"
          accept="image/*,.pdf,.svg"
          multiple
          className="sr-only"
          onChange={(e) => {
            const selected = e.target.files
              ? Array.from(e.target.files)
              : [];
            if (selected.length > 0) onChange([...files, ...selected]);
            e.target.value = "";
          }}
        />
      </label>
      {files.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center justify-between rounded-lg bg-slate-950/70 px-3 py-1.5 text-xs text-slate-300"
            >
              <span className="truncate">{f.name}</span>
              <button
                type="button"
                onClick={() =>
                  onChange(files.filter((_, j) => j !== i))
                }
                className="ml-2 shrink-0 text-slate-400 hover:text-red-400"
                aria-label={`Remove ${f.name}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** One item in the pack, with the upload tokens staged for its files. */
type DraftItem = {
  localId: string;
  item: PackItem;
  tokens: string[];
};

/** All-in price of one pack item, sheet fee included for kiss-cut sheets. */
function itemPriceCents(item: PackItem): number | null {
  if (item.kind === "kiss-cut") {
    return kissCutTotalCents(
      item.stickerCount,
      item.sheetSize ?? "",
      item.stickerWidthCm ?? 0,
      item.stickerHeightCm ?? 0
    );
  }
  const unit = stickerUnitCents(item.finish, item.sizeCm);
  if (unit === null) return null;
  return Math.round(item.stickerCount * unit);
}

export default function StickerPackBuilder({
  sectionId,
}: {
  sectionId: string;
}) {
  const [items, setItems] = useState<DraftItem[]>([]);
  const [addKind, setAddKind] = useState<PackItemKind>("die-cut");
  const [finish, setFinish] = useState("");
  const [size, setSize] = useState("5");
  const [count, setCount] = useState("10");
  const [sheetSize, setSheetSize] = useState<SheetSize>("A6");
  const [stickerWidth, setStickerWidth] = useState("5");
  const [stickerHeight, setStickerHeight] = useState("5");
  const [shape, setShape] = useState("");
  const [layoutNotes, setLayoutNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [packs, setPacks] = useState("1");
  const [packNotes, setPackNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [addedItem, setAddedItem] = useState<CartItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [addingPack, setAddingPack] = useState(false);
  const { addItem, setOpen } = useCart();
  const stock = useStock();
  const stockFlags = flagsFor(stock, stockKeyForCustom("sticker-packs"));
  const stockBlocked = stockFlags.soldOut || !stockFlags.available;
  const nextId = useRef(0);

  const sizes = useMemo(() => sizeOptions(10), []);
  const countNum = Math.max(1, Math.floor(Number(count)) || 1);
  const sizeCm = Number.parseFloat(size) || 5;
  const packsNum = Math.max(1, Math.floor(Number(packs)) || 1);

  const widthCm = Number.parseFloat(stickerWidth);
  const heightCm = Number.parseFloat(stickerHeight);
  const perSheet =
    addKind === "kiss-cut"
      ? stickersPerSheet(sheetSize, widthCm, heightCm)
      : 0;
  const draftSheets =
    addKind === "kiss-cut"
      ? sheetsNeeded(countNum, sheetSize, widthCm, heightCm)
      : null;
  const tooBig = addKind === "kiss-cut" && perSheet < 1;

  // Price of the item being configured, sheet fees included for kiss-cut.
  const draftPriceCents = useMemo(() => {
    if (addKind === "kiss-cut") {
      return kissCutTotalCents(countNum, sheetSize, widthCm, heightCm);
    }
    if (!isFinish(finish)) return null;
    const unit = stickerUnitCents(finish, sizeCm);
    if (unit === null) return null;
    return Math.round(countNum * unit);
  }, [addKind, countNum, sheetSize, finish, sizeCm, widthCm, heightCm]);

  // All-in pack total: items (sheet fees included) + the $1.50 pack fee
  // once, times the number of packs. No total on an empty pack — the
  // $1.50 fee is added at the end, once the customer has picked their
  // items (Nelson, 4 Dec 2026).
  const itemsTotalCents = useMemo(() => {
    let sum = 0;
    for (const { item } of items) {
      const price = itemPriceCents(item);
      if (price === null) return null;
      sum += price;
    }
    return sum;
  }, [items]);
  const packTotalCents =
    items.length === 0 || itemsTotalCents === null
      ? null
      : packsNum * (itemsTotalCents + PACK_FEE_CENTS);

  function stockError(): boolean {
    if (!stockBlocked) return false;
    setError(
      stockFlags.soldOut
        ? "Sticker packs are sold out — please order via WhatsApp and we will help you."
        : "Sticker packs are not available right now — please order via WhatsApp."
    );
    return true;
  }

  async function handleAddItem() {
    setError(null);
    if (stockError()) return;
    if (!isFinish(finish)) {
      setError("Please select a vinyl finish for this item.");
      return;
    }
    if (tooBig) {
      setError(
        "That sticker is too big for this sheet size — pick a bigger sheet."
      );
      return;
    }
    if (files.length === 0) {
      setError(
        "Please attach a design image for this item — a design image is required. Orders without an accurate design image will be cancelled."
      );
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const staged = await stageFilesWithMeta(files);
      const item: PackItem = {
        kind: addKind,
        finish,
        sizeCm,
        stickerCount: countNum,
        sheetSize: addKind === "kiss-cut" ? sheetSize : undefined,
        stickerWidthCm: addKind === "kiss-cut" ? widthCm : undefined,
        stickerHeightCm: addKind === "kiss-cut" ? heightCm : undefined,
        sheets: addKind === "kiss-cut" ? draftSheets ?? undefined : undefined,
        shape: shape.trim() || undefined,
        notes:
          addKind === "kiss-cut" && layoutNotes.trim()
            ? layoutNotes.trim()
            : undefined,
        files: staged.map((meta) => ({
          name: meta.name,
          size: meta.size,
          type: meta.mimeType,
        })),
      };
      const localId = `pack-item-${nextId.current++}`;
      setItems((prev) => [
        ...prev,
        { localId, item, tokens: staged.map((s) => s.token) },
      ]);
      // Keep the vinyl, size and count for the next item — only the files
      // and layout notes are cleared.
      setFiles([]);
      setLayoutNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add this item.");
    } finally {
      setUploading(false);
    }
  }

  function handleRemoveItem(localId: string) {
    setItems((prev) => {
      const removed = prev.find((d) => d.localId === localId);
      if (removed) {
        for (const token of removed.tokens) {
          window.sessionStorage.removeItem(`pnp:upload:${token}`);
        }
      }
      return prev.filter((d) => d.localId !== localId);
    });
  }

  async function handleAddPack() {
    setError(null);
    if (stockError()) return;
    if (items.length === 0) {
      setError("Add at least one item to the pack first.");
      return;
    }
    setAddingPack(true);
    setError(null);
    try {
      const item = customItemFromInput({
        type: "sticker-packs",
        finish: "",
        size: 0,
        stickerCount: packsNum,
        packItems: items.map((d) => d.item),
        notes: packNotes,
        files: items.flatMap((d) => d.item.files),
      });
      if (!item) {
        throw new Error("Could not price this pack — please check the items.");
      }
      addItem(item);
      // The cart item now owns every staged upload token in the pack.
      for (const { tokens } of items) {
        for (const token of tokens) {
          window.sessionStorage.setItem(`pnp:upload:${token}`, item.id);
        }
      }
      setAddedItem(item);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add this pack.");
    } finally {
      setAddingPack(false);
    }
  }

  function resetBuilder() {
    setItems([]);
    setPacks("1");
    setPackNotes("");
    setAddedItem(null);
    setError(null);
  }

  if (addedItem) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-2xl">
          ✓
        </div>
        <h3 className="text-2xl font-bold text-white">Added to your cart</h3>
        <p className="mt-2 text-sm text-slate-300">
          <strong className="text-white">{addedItem.name}</strong> —{" "}
          {addedItem.detail}
        </p>
        <p className="mt-2 text-2xl font-bold text-[#FFD60A]">
          {formatCents(addedItem.lineCents)}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-xl px-6 py-3 text-sm font-semibold text-slate-950"
            style={{ backgroundColor: "#FFD60A" }}
          >
            View cart
          </button>
          <button
            type="button"
            onClick={resetBuilder}
            className="rounded-xl border border-slate-700 px-6 py-3 text-sm font-medium text-slate-300 hover:bg-slate-900/60"
          >
            Build another pack
          </button>
          <Link
            href="/checkout"
            className="rounded-xl border border-[#FFD60A]/40 bg-[#FFD60A]/10 px-6 py-3 text-sm font-semibold text-[#FFD60A] hover:bg-[#FFD60A]/20"
          >
            Checkout
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      id={sectionId}
      className="mx-auto max-w-3xl rounded-2xl border border-slate-800/70 bg-slate-900/40 p-8"
    >
      <p className="mb-6 text-sm leading-relaxed text-slate-300">
        Build your pack — add die-cut stickers and kiss-cut sheets, as many
        as you like. One pack, one price: every item at its own rate, plus a
        SGD $1.50 pack fee once.
      </p>

      {/* Items already in the pack */}
      {items.length > 0 ? (
        <div className="mb-6">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            In your pack ({items.length} item{items.length === 1 ? "" : "s"})
          </span>
          <ul className="space-y-2">
            {items.map(({ localId, item }) => {
              const price = itemPriceCents(item);
              return (
                <li
                  key={localId}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white">
                      {item.kind === "kiss-cut" ? "Kiss-cut stickers" : "Die-cut stickers"}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                      {packItemSummary(item)}
                    </p>
                    {item.kind === "kiss-cut" ? (
                      <p className="mt-0.5 text-xs text-slate-400">
                        {item.sheets} × {item.sheetSize} sheet
                        {item.sheets === 1 ? "" : "s"} at{" "}
                        {formatCents(sheetFeeCentsFor(item.sheetSize ?? "A6"))}{" "}
                        per sheet.
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-semibold text-[#FFD60A]">
                      {price === null ? "—" : formatCents(price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(localId)}
                      className="text-xs text-slate-400 hover:text-red-400"
                      aria-label="Remove this item from the pack"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="mb-6 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 px-4 py-5 text-center text-sm text-slate-300">
          Your pack is empty — add your first item below.
        </p>
      )}

      {/* Add an item */}
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-950/40 p-5">
        <span className="mb-3 block text-sm font-medium text-slate-300">
          Add an item
        </span>
        <div className="mb-4 grid grid-cols-2 gap-2">
          {(
            [
              { kind: "die-cut", label: "Die-cut stickers" },
              { kind: "kiss-cut", label: "Kiss-cut sheet" },
            ] as const
          ).map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              onClick={() => setAddKind(kind)}
              className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                addKind === kind
                  ? "border-[#FFD60A] bg-[#FFD60A]/15 text-[#FFD60A]"
                  : "border-slate-700 text-slate-300 hover:border-slate-500"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {addKind === "kiss-cut" ? (
          <div className="mb-4">
            <span className="mb-2 block text-sm font-medium text-slate-300">
              Sheet size
            </span>
            <div className="grid grid-cols-4 gap-2">
              {SHEET_SIZES.map((s) => (
                <button
                  key={s.size}
                  type="button"
                  onClick={() => setSheetSize(s.size)}
                  className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                    sheetSize === s.size
                      ? "border-[#FFD60A] bg-[#FFD60A]/15 text-[#FFD60A]"
                      : "border-slate-700 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  <span className="block text-sm font-semibold">{s.size}</span>
                  <span className="block text-xs opacity-80">
                    {formatCents(s.feeCents)}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Pick the sheet your stickers go on — the fee above is per sheet.
              Tell us your sticker size below and we work out how many sheets
              you need. Nelson will confirm the layout with you before
              printing.
            </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-300">
                Sticker width (cm)
              </span>
              <input
                type="number"
                min={0.1}
                step={0.1}
                value={stickerWidth}
                onChange={(e) => setStickerWidth(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-300">
                Sticker height (cm)
              </span>
              <input
                type="number"
                min={0.1}
                step={0.1}
                value={stickerHeight}
                onChange={(e) => setStickerHeight(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
              />
            </label>
          </div>
            {tooBig ? (
              <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                That sticker is too big for this sheet size — pick a bigger
                sheet.
              </p>
            ) : (
              <p className="mt-3 text-sm text-slate-300">
                {perSheet} sticker{perSheet === 1 ? "" : "s"} fit per{" "}
                {sheetSize} sheet · {countNum} sticker
                {countNum === 1 ? "" : "s"} = {draftSheets} sheet
                {draftSheets === 1 ? "" : "s"}
              </p>
            )}
            {!tooBig ? (
              <KissCutSpillHint
                count={countNum}
                perSheet={perSheet}
                sheets={draftSheets}
                sheetSize={sheetSize}
                sheetFeeCents={sheetFeeCentsFor(sheetSize)}
                onUse={(n) => setCount(String(n))}
              />
            ) : null}
          </div>
        ) : null}

        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-300">
              Vinyl printed on
            </span>
            <select
              value={finish}
              onChange={(e) => setFinish(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
            >
              <option value="">— Select vinyl —</option>
              {FINISH_LABELS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          {addKind !== "kiss-cut" ? (
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-300">
                Size
              </span>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
              >
                {sizes.map((s) => (
                  <option key={s} value={s}>
                    {s}cm
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-slate-400">
                5cm is the price floor — smaller sizes still pay the 5cm base.
              </span>
            </label>
          ) : null}
        </div>

        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-300">
              Number of stickers
            </span>
            <input
              type="number"
              min={1}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-300">
              Shape
            </span>
            <input
              value={shape}
              onChange={(e) => setShape(e.target.value)}
              placeholder="e.g. round, square, custom logo"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#FFD60A] focus:outline-none"
            />
          </label>
        </div>

        {addKind === "kiss-cut" ? (
          <label className="mb-4 block">
            <span className="mb-2 block text-sm font-medium text-slate-300">
              Layout{" "}
              <span className="text-slate-400">
                (shape, layout, anything else about your stickers)
              </span>
            </span>
            <textarea
              value={layoutNotes}
              onChange={(e) => setLayoutNotes(e.target.value)}
              placeholder="e.g. round stickers, mixed designs on each sheet. Upload a reference image if you have one."
              rows={2}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#FFD60A] focus:outline-none"
            />
          </label>
        ) : null}

        <div className="mb-4">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Design files
          </span>
          <UploadBox files={files} onChange={setFiles} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-300">
            {draftPriceCents === null ? (
              "Select a vinyl to see the price."
            ) : (
              <>
                This item:{" "}
                <strong className="text-white">
                  {formatCents(draftPriceCents)}
                </strong>
                {addKind === "kiss-cut" ? (
                  <span className="text-slate-400">
                    {" "}
                    — {draftSheets} × {sheetSize} sheet
                    {draftSheets === 1 ? "" : "s"} at{" "}
                    {formatCents(sheetFeeCentsFor(sheetSize))} per sheet
                  </span>
                ) : (
                  <span className="text-slate-400">
                    {" "}
                    — {countNum} ×{" "}
                    {formatCents(
                      Math.round(draftPriceCents / Math.max(1, countNum))
                    )}
                  </span>
                )}
              </>
            )}
          </p>
          <button
            type="button"
            onClick={handleAddItem}
            disabled={uploading || stockBlocked || tooBig}
            className="rounded-xl px-5 py-2.5 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ backgroundColor: "#FFD60A" }}
          >
            {uploading ? "Uploading…" : "Add to pack"}
          </button>
        </div>
      </div>

      {/* Pack notes + number of packs */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Number of packs
          </span>
          <input
            type="number"
            min={1}
            value={packs}
            onChange={(e) => setPacks(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
          />
          <span className="mt-1 block text-xs text-slate-400">
            Same pack, ordered more than once.
          </span>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Notes for the whole pack
          </span>
          <textarea
            value={packNotes}
            onChange={(e) => setPackNotes(e.target.value)}
            placeholder="Anything for the whole pack — e.g. a deadline, or how the items go together"
            rows={2}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#FFD60A] focus:outline-none"
          />
        </label>
      </div>

      {error ? (
        <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      ) : null}

      {/* Pack total */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-sm text-slate-300">
            {items.length === 0
              ? "Your pack total"
              : `${items.length} item${items.length === 1 ? "" : "s"} + SGD $1.50 pack fee${
                  packsNum > 1 ? ` × ${packsNum} packs` : ""
                }`}
          </span>
          <span className="text-2xl font-bold text-[#FFD60A]">
            {packTotalCents === null ? "—" : formatCents(packTotalCents)}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {items.length === 0
            ? "Pack fee is SGD $1.50 per pack, added at the end once you've added your items."
            : "Includes the SGD $1.50 pack fee once per pack. Kiss-cut sheet fees are already inside the item prices above."}
        </p>
        <button
          type="button"
          onClick={handleAddPack}
          disabled={addingPack || items.length === 0 || stockBlocked}
          className="mt-4 w-full rounded-xl px-6 py-3 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: "#FFD60A" }}
        >
          {addingPack
            ? "Adding…"
            : stockBlocked
            ? stockFlags.soldOut
              ? "Sold out"
              : "Not available right now"
            : "Add pack to cart"}
        </button>
      </div>
    </div>
  );
}
