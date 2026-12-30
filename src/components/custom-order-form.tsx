"use client";

// Custom-work order form (kiss cut, die cut).
//
// The customer picks finish, size and sticker count, uploads the REQUIRED
// design files, and the live total is computed by the shared pricing
// helpers. Adding builds a cart line — it no longer sends a quote enquiry.
// The uploaded files travel with the cart item (their bytes are posted to
// /api/checkout when the cart is paid).
// Kiss cut: priced per sheet. The customer gives sticker width + height
// and quantity; sheets needed comes from the Cricut cut area (pricing.ts)
// and the total is sheets x sheet fee. A sticker too big for the sheet
// blocks adding.
// Sticker packs live in their own builder (./sticker-pack-builder.tsx):
// a box the customer fills with die-cut sets and kiss-cut sheets.
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  FINISH_BASE_CENTS,
  STICKER_SIZE_OPTIONS,
  customItemFromInput,
  formatCents,
  formatUnitCents,
  isFinish,
  sizeOptions,
  stickerUnitCents,
  type CartItem,
  type CustomKind,
} from "@/lib/cart";
import {
  SHEET_SIZES,
  isSheetSize,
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
import StickerPackBuilder from "./sticker-pack-builder";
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
    <label className="mb-6 block">
      <span className="mb-2 block text-sm font-medium text-slate-300">
        Design file{files.length > 1 ? "s" : ""}{" "}
        <span className="text-[#FFD60A]" title="Required">
          *
        </span>
      </span>
      <span className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/50 px-6 py-8 text-center transition-colors hover:border-[#FFD60A]/50">
        <svg
          className="mb-3 h-8 w-8 text-slate-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M17 8l-5-5-5 5" />
          <path d="M12 3v12" />
        </svg>
        {files.length > 0 ? (
          <span className="text-sm font-medium text-emerald-400">
            {files.map((f) => f.name).join(", ")}
          </span>
        ) : (
          <span className="text-sm text-slate-300">
            Click to upload your design (PNG, JPG, SVG, PDF) — one file, or
            one per sticker
          </span>
        )}
      </span>
      <input
        type="file"
        accept="image/*,.pdf,.svg"
        multiple
        required
        className="sr-only"
        onChange={(e) =>
          onChange(e.target.files ? Array.from(e.target.files) : [])
        }
      />
    </label>
  );
}

export default function CustomOrderForm({
  type,
  sectionId,
}: {
  type: CustomKind;
  sectionId: string;
}) {
  // A sticker pack is a box the customer fills with die-cut sets and
  // kiss-cut sheets — a different flow from a single custom line, so it has
  // its own builder.
  if (type === "sticker-packs") {
    return <StickerPackBuilder sectionId={sectionId} />;
  }
  const [finish, setFinish] = useState("");
  const [size, setSize] = useState("5");
  const [stickerCount, setStickerCount] = useState("10");
  const [sheetSize, setSheetSize] = useState<SheetSize>("A6");
  const [stickerWidth, setStickerWidth] = useState("5");
  const [stickerHeight, setStickerHeight] = useState("5");
  const [shape, setShape] = useState("");
  const [whiteOffset, setWhiteOffset] = useState(false);
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [addedItem, setAddedItem] = useState<CartItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const { addItem, setOpen } = useCart();
  const stock = useStock();
  const stockFlags = flagsFor(stock, stockKeyForCustom(type));
  const stockBlocked = stockFlags.soldOut || !stockFlags.available;

  const sizes = useMemo(() => sizeOptions(10), []);
  // Kiss cut is priced per sheet; die cut keeps the finish + size
  // per-sticker price. The kiss-cut unit shown is one sheet's fee.
  const unit =
    type === "kiss-cut"
      ? sheetFeeCentsFor(sheetSize)
      : isFinish(finish)
      ? stickerUnitCents(finish, size)
      : null;
  const count = Math.max(1, Math.floor(Number(stickerCount)) || 1);
  const sizeCm = Number.parseFloat(size) || 5;
  const sheetFee = sheetFeeCentsFor(sheetSize);
  const widthCm = Number.parseFloat(stickerWidth);
  const heightCm = Number.parseFloat(stickerHeight);
  const perSheet =
    type === "kiss-cut" ? stickersPerSheet(sheetSize, widthCm, heightCm) : 0;
  const sheets =
    type === "kiss-cut"
      ? sheetsNeeded(count, sheetSize, widthCm, heightCm)
      : null;
  const tooBig = type === "kiss-cut" && perSheet < 1;

  const totalCents = useMemo(() => {
    if (unit === null) return null;
    if (type === "kiss-cut")
      return kissCutTotalCents(count, sheetSize, widthCm, heightCm);
    return Math.round(count * unit);
  }, [unit, count, type, sheetSize, widthCm, heightCm]);

  async function handleAdd() {
    setError(null);
    if (stockBlocked) {
      setError(
        stockFlags.soldOut
          ? "This line is sold out — please order via WhatsApp and we will help you."
          : "This line is not available right now — please order via WhatsApp."
      );
      return;
    }
    if (!isFinish(finish)) {
      setError("Please select a vinyl finish.");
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
        "Please attach a design image — a design image is required. Orders without an accurate design image will be cancelled."
      );
      return;
    }
    setUploading(true);
    setError(null);
    try {
      // Stage the design files with the upload service so their bytes
      // survive the browser session and travel with the order.
      const staged = await stageFilesWithMeta(files);
      const item = customItemFromInput({
        type,
        finish,
        size,
        stickerCount: count,
        sheetSize: type === "kiss-cut" ? sheetSize : undefined,
        stickerWidthCm: type === "kiss-cut" ? widthCm : undefined,
        stickerHeightCm: type === "kiss-cut" ? heightCm : undefined,
        shape,
        whiteOffset,
        notes,
        files: staged.map((meta) => ({
          name: meta.name,
          size: meta.size,
          type: meta.mimeType,
        })),
      });
      if (!item) {
        throw new Error("Could not price this item — please check the finish and size.");
      }
      addItem(item);
      // The cart item now owns the upload tokens.
      for (const { token } of staged) {
        window.sessionStorage.setItem(`pnp:upload:${token}`, item.id);
      }
      setAddedItem(item);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add this item.");
    } finally {
      setUploading(false);
    }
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
            onClick={() => {
              setAddedItem(null);
              setFiles([]);
            }}
            className="rounded-xl border border-slate-700 px-6 py-3 text-sm font-medium text-slate-300 hover:bg-slate-900/60"
          >
            Add another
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
    <form
      id={sectionId}
      onSubmit={(e) => {
        e.preventDefault();
        handleAdd();
      }}
      noValidate
      className="mx-auto max-w-3xl rounded-2xl border border-slate-800/70 bg-slate-900/40 p-8"
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Vinyl printed on
          </span>
          <select
            value={finish}
            onChange={(e) => {
              setFinish(e.target.value);
              // Clear a lingering validation error once the customer fixes
              // the selection it complained about.
              if (e.target.value) setError(null);
            }}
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
        {type !== "kiss-cut" ? (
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

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Number of stickers
          </span>
          <input
            type="number"
            min={1}
            value={stickerCount}
            onChange={(e) => setStickerCount(e.target.value)}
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

      {type === "kiss-cut" ? (
        <div className="mb-6">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Sheet size
          </span>
          <div className="grid grid-cols-4 gap-2">
            {SHEET_SIZES.map((s) => (
              <button
                type="button"
                key={s.size}
                onClick={() => setSheetSize(s.size)}
                className={`rounded-xl border px-3 py-3 text-center transition-colors ${
                  sheetSize === s.size
                    ? "border-[#FFD60A] bg-[#FFD60A]/10"
                    : "border-slate-700 bg-slate-950/50 hover:border-slate-500"
                }`}
              >
                <span className="block text-sm font-semibold text-white">
                  {s.size}
                </span>
                <span className="mt-0.5 block text-xs text-slate-300">
                  {formatCents(s.feeCents)} sheet fee
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            Pick the sheet your stickers go on — the fee above is per sheet.
            Tell us your sticker size below and we work out how many sheets
            you need. Nelson will confirm the layout with you before
            printing.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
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
              {sheetSize} sheet · {count} sticker{count === 1 ? "" : "s"} ={" "}
              {sheets} sheet{sheets === 1 ? "" : "s"}
            </p>
          )}
          {!tooBig ? (
            <KissCutSpillHint
              count={count}
              perSheet={perSheet}
              sheets={sheets}
              sheetSize={sheetSize}
              sheetFeeCents={sheetFee}
              onUse={(n) => setStickerCount(String(n))}
            />
          ) : null}
        </div>
      ) : null}

      {type === "die-cut" ? (
        <label className="mb-6 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-700 bg-slate-950/50 px-4 py-3">
          <input
            type="checkbox"
            checked={whiteOffset}
            onChange={(e) => setWhiteOffset(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#FFD60A]"
          />
          <span>
            <span className="block text-sm font-medium text-slate-200">
              White offset
            </span>
            <span className="mt-0.5 block text-xs text-slate-400">
              Add a white border around each sticker.
            </span>
          </span>
        </label>
      ) : null}

      {unit !== null && totalCents !== null ? (
        <div className="mb-6 rounded-xl border border-[#FFD60A]/30 bg-[#FFD60A]/10 p-5">
          <p className="text-sm text-slate-300">
            {count} sticker{count === 1 ? "" : "s"}
            {type === "kiss-cut"
              ? ` · ${widthCm}×${heightCm}cm · ${sheets} × ${sheetSize} sheet${sheets === 1 ? "" : "s"}`
              : ` · ${size}cm`}
            {finish ? ` · ${finish}` : ""}
          </p>
          <p className="mt-2 text-sm text-slate-300">
            <span className="text-lg font-semibold text-white">
              {formatUnitCents(unit)}
            </span>{" "}
            {type === "kiss-cut" ? "per sheet" : "per sticker"}
          </p>
          <p className="mt-2 text-2xl font-bold text-[#FFD60A]">
            Total {formatCents(totalCents)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {type === "kiss-cut"
              ? `${perSheet} stickers fit per ${sheetSize} sheet · ${count} stickers = ${sheets} sheet${sheets === 1 ? "" : "s"} × ${formatCents(sheetFee)}. Same price for every vinyl.`
              : type === "die-cut"
              ? "Per-sticker price x sticker count."
              : "Includes SGD $1.50 per pack for the printed backing."}
          </p>
        </div>
      ) : type !== "kiss-cut" ? (
        <div className="mb-6 rounded-xl border border-slate-700 bg-slate-950/40 p-5 text-sm text-slate-300">
          Select a finish to see your per-sticker price.
        </div>
      ) : null}

      <UploadBox
        files={files}
        onChange={(next) => {
          setFiles(next);
          if (next.length > 0) setError(null);
        }}
      />
      <p className="mb-6 rounded-lg border border-[#FFD60A]/30 bg-[#FFD60A]/10 px-4 py-2.5 text-xs font-medium text-[#FFD60A]">
        A design image is required — orders without an accurate design image
        will be cancelled. Shape is subject to Nelson&apos;s approval.
      </p>

      <label className="mb-6 block">
        <span className="mb-2 block text-sm font-medium text-slate-300">
          Notes{" "}
          <span className="text-slate-400">
            {type === "kiss-cut"
              ? "(shape, layout, anything else about your stickers)"
              : "(size, colours, deadline)"}
          </span>
        </span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder={
            type === "kiss-cut"
              ? "e.g. round stickers, mixed designs on each sheet. Upload a reference image if you have one."
              : "e.g. 5cm round stickers, 2 colours, need by Friday"
          }
          className="w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#FFD60A] focus:outline-none"
        />
      </label>

      {error ? (
        <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={uploading || stockBlocked || tooBig}
        className="w-full rounded-xl py-3.5 text-base font-semibold text-slate-950 shadow-lg transition-transform hover:scale-[1.01] disabled:opacity-60"
        style={{ backgroundColor: "#FFD60A" }}
      >
        {stockFlags.soldOut
          ? "Sold out"
          : !stockFlags.available
          ? "Unavailable"
          : uploading
          ? "Uploading design…"
          : "Add to Cart"}
      </button>
      <p className="mt-3 text-center text-xs text-slate-400">
        The design file travels with your cart and is sent to Nelson when you
        check out.
      </p>
    </form>
  );
}
