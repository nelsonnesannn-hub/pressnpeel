"use client";

import Link from "next/link";
import { useState } from "react";
import type { Category, OrderFormConfig, QuoteUploadField } from "@/lib/categories";
import { VINYL_FINISHES } from "@/lib/categories";
import {
  SHEET_SIZES,
  formatSGD,
  kissCutSizeCm,
  kissCutTotalCents,
  nfcKeychainUnitCents,
  sheetFeeCentsFor,
  sheetsNeeded,
  stickersPerSheet,
  type SheetSize,
} from "@/lib/pricing";
import { WHATSAPP_URL } from "./nav";
import { KissCutSpillHint } from "./kiss-cut-spill-hint";

// 4cm in 0.5cm steps, capped at `max` cm (10cm by default; keychains use 6cm).
function sizeOptions(max: number): string[] {
  const steps = Math.floor((max - 4) / 0.5) + 1;
  return Array.from({ length: steps }, (_, i) =>
    (4 + i * 0.5).toFixed(1).replace(/\.0$/, "")
  );
}

const DEFAULT_SIZE_OPTIONS = sizeOptions(10);

function UploadField({
  label,
  hint,
  multiple,
  required,
  files,
  onChange,
}: {
  label: React.ReactNode;
  hint?: string;
  multiple?: boolean;
  required?: boolean;
  files: File[];
  onChange: (files: File[]) => void;
}) {
  return (
    <label className="mb-6 block">
      <span className="mb-2 block text-sm font-medium text-slate-300">
        {label}
        {required ? (
          <span className="ml-1 text-[#FFD60A]" title="Required">
            *
          </span>
        ) : null}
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
            Click to upload or drag &amp; drop
          </span>
        )}
        {hint ? (
          <span className="mt-1 text-xs text-slate-600">{hint}</span>
        ) : null}
      </span>
      <input
        type="file"
        accept="image/*,.pdf,.svg"
        multiple={multiple}
        required={required}
        aria-required={required || undefined}
        className="sr-only"
        onChange={(e) =>
          onChange(
            e.target.files ? Array.from(e.target.files).slice(0, multiple ? 12 : 1) : []
          )
        }
      />
    </label>
  );
}

export default function CategoryOrderForm({
  category,
  sectionTitle,
  form,
}: {
  category: Category;
  sectionTitle?: string;
  form?: OrderFormConfig;
}) {
  const config = form ?? {};
  const [item, setItem] = useState(category.orderItems[0]?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [sheetSize, setSheetSize] = useState<SheetSize>("A6");
  const [stickerWidth, setStickerWidth] = useState("5");
  const [stickerHeight, setStickerHeight] = useState("5");
  const [vinyl, setVinyl] = useState("");
  const [size, setSize] = useState("4");
  const [shape, setShape] = useState("");
  const [whiteOffset, setWhiteOffset] = useState(false);
  const [uploads, setUploads] = useState<Record<string, File[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [orderRef, setOrderRef] = useState("");

  const showSizeShape =
    Boolean(config.sizeShape) &&
    (!config.sizeShapeItems || config.sizeShapeItems.includes(item));

  // Kiss-cut is priced per sheet: sticker width + height and the count
  // decide how many sheets are needed (Cricut cut area, pricing.ts);
  // total = sheets x sheet fee. Too big for the sheet blocks submitting.
  const kissCut = Boolean(config.kissCutPricing);
  const sizeCm = kissCutSizeCm(size);
  const stickerCount = Math.max(1, Math.floor(Number(quantity)) || 1);
  const sheetFee = sheetFeeCentsFor(sheetSize);
  const widthCm = Number.parseFloat(stickerWidth);
  const heightCm = Number.parseFloat(stickerHeight);
  const perSheet = kissCut
    ? stickersPerSheet(sheetSize, widthCm, heightCm)
    : 0;
  const sheets = kissCut
    ? sheetsNeeded(stickerCount, sheetSize, widthCm, heightCm)
    : null;
  const tooBig = kissCut && perSheet < 1;
  const totalCents = kissCut
    ? kissCutTotalCents(stickerCount, sheetSize, widthCm, heightCm)
    : null;

  // NFC keychains are priced by size: $5.10 at 4cm, +$0.50 per 0.5cm step
  // (Nelson, 4 Dec 2026). The total is quantity x the size's unit price.
  const isKeychain = category.slug === "keychains";
  const keychainUnitCents = isKeychain ? nfcKeychainUnitCents(sizeCm) : null;
  const keychainTotalCents =
    keychainUnitCents != null
      ? Math.round(keychainUnitCents * stickerCount)
      : null;

  const itemLabel =
    category.orderItems.find((i) => i.id === item)?.label ??
    category.orderItems[0]?.label ??
    "";

  const allFiles = [
    ...files,
    ...(config.uploads ?? []).flatMap((u) => uploads[u.id] ?? []),
  ];

  const designRequired = Boolean(config.requireDesign);
  const requiredUploads = (config.uploads ?? []).filter((u) => u.required);

  /** Labels of every required image field that is still empty. */
  function missingDesignImages(): string[] {
    const missing: string[] = [];
    if (designRequired && allFiles.length === 0) missing.push("a design image");
    for (const u of requiredUploads) {
      if ((uploads[u.id] ?? []).length === 0) missing.push(u.label);
    }
    return missing;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (kissCut && !vinyl) {
      setError("Please select a vinyl finish.");
      return;
    }
    if (tooBig) {
      setError(
        "That sticker is too big for this sheet size — pick a bigger sheet."
      );
      return;
    }
    const missing = missingDesignImages();
    if (missing.length > 0) {
      setError(
        `Please attach ${missing.join(", ")} — a design image is required. Orders without an accurate design image will be cancelled.`
      );
      return;
    }

    setSubmitting(true);

    const ref = "PNP-" + Date.now().toString(36).toUpperCase().slice(-6);
    const fd = new FormData();
    fd.append(
      "source",
      sectionTitle
        ? `${category.title} — ${sectionTitle}`
        : `${category.title} — Custom Order`
    );
    fd.append("ref", ref);
    fd.append("type", category.title);
    fd.append("item", itemLabel);
    fd.append("quantity", quantity);
    if (config.vinylSelector) {
      fd.append(kissCut ? "finish" : "vinyl", vinyl);
    }
    if (showSizeShape) {
      if (!kissCut) fd.append("size", size);
      fd.append("shape", shape);
    }
    if (kissCut) {
      fd.append("kissCut", "1");
      fd.append("stickerCount", String(stickerCount));
      fd.append("sheetSize", sheetSize);
      fd.append("stickerWidthCm", String(widthCm));
      fd.append("stickerHeightCm", String(heightCm));
      if (totalCents != null) {
        fd.append("priceTotal", formatSGD(totalCents / 100));
      }
    }
    if (isKeychain && keychainTotalCents != null && keychainUnitCents != null) {
      fd.append("pricePerUnit", formatSGD(keychainUnitCents / 100));
      fd.append("priceTotal", formatSGD(keychainTotalCents / 100));
    }
    if (config.whiteOffset) fd.append("whiteOffset", whiteOffset ? "Yes" : "No");
    fd.append("notes", notes);
    fd.append("name", name);
    fd.append("email", email);
    fd.append("phone", phone);
    fd.append("fileName", files.map((f) => f.name).join(", "));
    fd.append("upload_label:design", "Design file");
    for (const f of files) fd.append("file:design", f);
    if (designRequired) fd.append("requireDesign", "1");
    if (requiredUploads.length > 0) {
      fd.append("requiredUploads", requiredUploads.map((u) => u.id).join(","));
    }
    for (const u of config.uploads ?? []) {
      fd.append(`upload_label:${u.id}`, u.label);
      for (const f of uploads[u.id] ?? []) fd.append(`file:${u.id}`, f);
    }

    try {
      const res = await fetch("/api/order", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok !== true) {
        throw new Error(
          data?.telegram?.error ||
            data?.error ||
            "Could not send your request right now."
        );
      }
      setOrderRef(ref);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-2xl">
          ✓
        </div>
        <h3 className="text-2xl font-bold text-white">Request received</h3>
        {orderRef ? (
          <p className="mt-2 text-sm font-semibold text-[#FFD60A]">
            Reference: {orderRef}
          </p>
        ) : null}
        <p className="mt-3 text-slate-300">
          Thanks — we&apos;ve logged your{" "}
          <strong className="text-white">{itemLabel}</strong> request
          {allFiles.length > 0 ? (
            <>
              {" "}
              with{" "}
              <strong className="text-white">
                {allFiles.map((f) => f.name).join(", ")}
              </strong>
            </>
          ) : null}
          . We&apos;ll reply on WhatsApp or email with a proof before
          anything is printed.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-slate-950"
            style={{ backgroundColor: "#FFD60A" }}
          >
            Chat on WhatsApp
          </a>
          <Link
            href="/products"
            className="rounded-xl border border-slate-700 px-6 py-3 text-sm font-medium text-slate-300 hover:bg-slate-900/60"
          >
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto max-w-3xl rounded-2xl border border-slate-800/70 bg-slate-900/40 p-8"
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        {category.orderItems.length > 1 ? (
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-300">
              What are you ordering?
            </span>
            <select
              value={item}
              onChange={(e) => setItem(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
            >
              {category.orderItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="block self-end pb-2 text-sm text-slate-300">
            <span className="mb-2 block text-sm font-medium text-slate-300">
              What are you ordering?
            </span>
            <span className="font-semibold text-white">{itemLabel}</span>
          </p>
        )}
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            {kissCut ? "Number of stickers" : "Quantity"}
          </span>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
          />
        </label>
      </div>

      {showSizeShape ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          {!kissCut ? (
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-300">
                Size
              </span>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
              >
                {(config.sizeMaxCm
                  ? sizeOptions(config.sizeMaxCm)
                  : DEFAULT_SIZE_OPTIONS
                ).map((s) => (
                  <option key={s} value={s}>
                    {isKeychain
                      ? `${s}cm — ${formatSGD(
                          nfcKeychainUnitCents(Number.parseFloat(s)) / 100
                        )}`
                      : `${s}cm`}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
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
          <p className="text-xs leading-relaxed text-slate-400 sm:col-span-2">
            Shape is subject to Nelson&apos;s approval — if it cannot be made as
            requested, he will suggest other shapes or cancel the order.
          </p>
        </div>
      ) : null}

      {config.vinylSelector ? (
        <label className="mb-6 block">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Vinyl printed on
          </span>
          <select
            value={vinyl}
            onChange={(e) => setVinyl(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
          >
            <option value="">— Select vinyl —</option>
            {VINYL_FINISHES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {kissCut ? (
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
                  {formatSGD(s.feeCents / 100)} sheet fee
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
              {sheetSize} sheet · {stickerCount} sticker
              {stickerCount === 1 ? "" : "s"} = {sheets} sheet
              {sheets === 1 ? "" : "s"}
            </p>
          )}
          {!tooBig ? (
            <KissCutSpillHint
              count={stickerCount}
              perSheet={perSheet}
              sheets={sheets}
              sheetSize={sheetSize}
              sheetFeeCents={sheetFee}
              onUse={(n) => setQuantity(String(n))}
            />
          ) : null}
        </div>
      ) : null}

      {kissCut ? (
        <div className="mb-6 rounded-xl border border-[#FFD60A]/30 bg-[#FFD60A]/10 p-5">
          <p className="text-sm text-slate-300">
            {stickerCount} sticker{stickerCount === 1 ? "" : "s"} ·{" "}
            {widthCm}×{heightCm}cm
            {vinyl ? ` · ${vinyl}` : ""} · {sheets} × {sheetSize} sheet
            {sheets === 1 ? "" : "s"}
          </p>
          <p className="mt-3 text-sm text-slate-300">
            <span className="text-lg font-semibold text-white">
              {formatSGD(sheetFee / 100)}
            </span>{" "}
            per sheet
          </p>
          <p className="mt-2 text-2xl font-bold text-[#FFD60A]">
            Total {totalCents != null ? formatSGD(totalCents / 100) : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {perSheet} stickers fit per {sheetSize} sheet · {stickerCount}{" "}
            stickers = {sheets} sheet{sheets === 1 ? "" : "s"} ×{" "}
            {formatSGD(sheetFee / 100)}. Same price for every vinyl.
          </p>
        </div>
      ) : null}

      {isKeychain && keychainTotalCents != null && keychainUnitCents != null ? (
        <div className="mb-6 rounded-xl border border-[#FFD60A]/30 bg-[#FFD60A]/10 p-5">
          <p className="text-sm text-slate-300">
            {stickerCount} keychain{stickerCount === 1 ? "" : "s"} · {size}cm
          </p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
            <p className="text-sm text-slate-300">
              <span className="text-lg font-semibold text-white">
                {formatSGD(keychainUnitCents / 100)}
              </span>{" "}
              per keychain
            </p>
            <p className="text-sm text-slate-300">
              {stickerCount} keychain{stickerCount === 1 ? "" : "s"}
            </p>
          </div>
          <p className="mt-2 text-2xl font-bold text-[#FFD60A]">
            Total {formatSGD(keychainTotalCents / 100)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            SGD $5.10 at 4cm, +SGD $0.50 per size up — 4.5cm SGD $5.60, 5cm
            SGD $6.10, 5.5cm SGD $6.60, 6cm SGD $7.10.
          </p>
        </div>
      ) : null}

      {config.whiteOffset ? (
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

      <UploadField
        label={
          <>
            Design file{files.length > 1 ? "s" : ""}{" "}
            <span className="text-slate-400">(PNG, JPG, SVG, PDF, AI)</span>
          </>
        }
        hint={
          kissCut
            ? "Upload one design, or a different file for each sticker"
            : "Transparent PNG works best for die-cut"
        }
        multiple={kissCut}
        files={files}
        onChange={setFiles}
        required={designRequired}
      />
      {designRequired ? (
        <p className="mb-6 rounded-lg border border-[#FFD60A]/30 bg-[#FFD60A]/10 px-4 py-2.5 text-xs font-medium text-[#FFD60A]">
          A design image is required — orders without an accurate design image
          will be cancelled.
        </p>
      ) : null}

      {(config.uploads ?? []).map((u: QuoteUploadField) => (
        <UploadField
          key={u.id}
          label={u.label}
          hint={u.hint}
          multiple={u.multiple}
          required={u.required}
          files={uploads[u.id] ?? []}
          onChange={(fs) =>
            setUploads((prev) => ({ ...prev, [u.id]: fs }))
          }
        />
      ))}

      <label className="mb-6 block">
        <span className="mb-2 block text-sm font-medium text-slate-300">
          Notes{" "}
          <span className="text-slate-400">
            {kissCut
              ? "(shape, layout, anything else about your stickers)"
              : "(size, colours, deadline)"}
          </span>
        </span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          placeholder={
            kissCut
              ? "e.g. round stickers, mixed designs on each sheet. Upload a reference image if you have one."
              : "e.g. 5cm round stickers, 2 colours, need by Friday"
          }
          className="w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#FFD60A] focus:outline-none"
        />
      </label>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Name <span className="text-slate-400">(required)</span>
          </span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">
            Email <span className="text-slate-400">(required)</span>
          </span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
          />
        </label>
      </div>

      <label className="mb-8 block">
        <span className="mb-2 block text-sm font-medium text-slate-300">
          Phone / WhatsApp
        </span>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+65 ..."
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#FFD60A] focus:outline-none"
        />
      </label>

      {error ? (
        <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error} Please try again.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting || tooBig}
        className="w-full rounded-xl py-3.5 text-base font-semibold text-slate-950 shadow-lg transition-transform hover:scale-[1.01] disabled:opacity-60"
        style={{ backgroundColor: "#FFD60A" }}
      >
        {submitting ? "Sending…" : "Send Custom Order Request"}
      </button>
      <p className="mt-3 text-center text-xs text-slate-400">
        We&apos;ll confirm your order before anything is printed.
      </p>
    </form>
  );
}
