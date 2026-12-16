"use client";

// Add-to-cart for fixed-price products: product line + option + quantity.
// The price comes from the catalog via fixedItemFromCatalog — nothing is
// invented here.
import { useState } from "react";
import { products } from "@/lib/catalog";
import { formatSGD, getOption } from "@/lib/pricing";
import { fixedItemFromCatalog } from "@/lib/cart";
import { stageFilesWithMeta } from "@/lib/upload-client";
import { stockKeyForFixed } from "@/lib/stock-keys";
import { useCart } from "./cart-store";
import { flagsFor, useStock } from "./use-stock";

const BUYABLE = products.filter((p) => p.buyable);

export default function AddToCartButton({
  slug,
  optionId,
  image,
}: {
  slug: string;
  optionId?: string;
  image?: string;
}) {
  const product = BUYABLE.find((p) => p.slug === slug) ?? BUYABLE[0];
  const [selected, setSelected] = useState(
    optionId ?? product.options[0]?.id ?? ""
  );
  const [quantity, setQuantity] = useState(String(product.min_qty));
  const [added, setAdded] = useState(false);
  // Logo products (NFC keychains) are made with the customer's own logo:
  // upload required, plus the link the keychain should open.
  const needsDesign = Boolean(product.requires_design);
  const [logoFiles, setLogoFiles] = useState<File[]>([]);
  const [nfcLink, setNfcLink] = useState("");
  const [uploading, setUploading] = useState(false);
  const [designError, setDesignError] = useState<string | null>(null);
  const { addItem, setOpen } = useCart();
  const stock = useStock();

  const option = getOption(product, selected);
  const stockKey = stockKeyForFixed(product.slug, selected);
  const flags = flagsFor(stock, stockKey);
  const soldOut = flags.soldOut;
  const unavailable = !flags.available;
  const blocked = soldOut || unavailable;
  const qty = Math.max(
    product.min_qty,
    Math.min(100000, parseInt(quantity) || product.min_qty)
  );

  async function handleAdd(): Promise<boolean> {
    if (needsDesign) {
      if (logoFiles.length === 0) {
        setDesignError(
          "Please upload your logo — we print it on the keychain."
        );
        return false;
      }
      if (!nfcLink.trim()) {
        setDesignError("Please add the link the keychain should open.");
        return false;
      }
      setUploading(true);
      setDesignError(null);
      try {
        const staged = await stageFilesWithMeta(logoFiles);
        const item = fixedItemFromCatalog(product.slug, selected, qty, {
          files: staged.map((meta) => ({
            name: meta.name,
            size: meta.size,
            type: meta.mimeType,
          })),
          notes: `NFC link to program: ${nfcLink.trim()}`,
        });
        if (!item) return false;
        addItem(item);
        // The cart item now owns the upload tokens.
        for (const { token } of staged) {
          window.sessionStorage.setItem(`pnp:upload:${token}`, item.id);
        }
      } catch (err) {
        setDesignError(
          err instanceof Error ? err.message : "Upload failed — try again."
        );
        return false;
      } finally {
        setUploading(false);
      }
    } else {
      const item = fixedItemFromCatalog(product.slug, selected, qty);
      if (!item) return false;
      addItem(item);
    }
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
    return true;
  }

  return (
    <div className="mt-4 space-y-3">
      {product.options.length > 1 ? (
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-400">
            Finish
          </span>
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
          >
            {product.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label} — {formatSGD(o.price)}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {needsDesign ? (
        <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/40 p-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              Your logo (required) — we print it on the keychain
            </span>
            <input
              type="file"
              accept="image/*,.pdf,.ai,.eps,.svg"
              onChange={(e) =>
                setLogoFiles(Array.from(e.target.files ?? []))
              }
              className="w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#FFD60A] file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-950"
            />
            {logoFiles.length > 0 ? (
              <span className="mt-1 block text-xs text-emerald-400">
                {logoFiles.map((f) => f.name).join(", ")}
              </span>
            ) : null}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              Link the keychain should open (required)
            </span>
            <input
              type="url"
              value={nfcLink}
              onChange={(e) => setNfcLink(e.target.value)}
              placeholder="https://instagram.com/yourpage"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-[#FFD60A] focus:outline-none"
            />
          </label>
          <p className="text-xs text-slate-500">
            Payment is held, not taken — we only charge after we review your
            logo and you approve the design.
          </p>
          {designError ? (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {designError}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-slate-400">
          Qty
          <input
            type="number"
            min={product.min_qty}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
          />
        </label>
        <button
          type="button"
          onClick={() => void handleAdd()}
          disabled={blocked || uploading}
          className="comic-btn inline-flex flex-1 items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
          style={{ backgroundColor: "#FFD60A" }}
        >
          {soldOut ? "Sold out" : unavailable ? "Unavailable" : uploading ? "Uploading…" : added ? "Added ✓" : "Add to Cart"}
        </button>
      </div>

      <p className="text-xs text-slate-500">
        {formatSGD(option.price)} {product.price_unit} · min {product.min_qty}
      </p>
      {blocked ? (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {soldOut
            ? "This line is sold out — order via WhatsApp and we will help you."
            : "This line is not available right now — please order via WhatsApp."}
        </p>
      ) : null}
      <button
        type="button"
        disabled={blocked || uploading}
        onClick={async () => {
          if (await handleAdd()) setOpen(true);
        }}
        className="disabled:opacity-50 text-xs font-medium text-[#FACC15] underline-offset-2 hover:underline"
      >
        Add &amp; view cart
      </button>
    </div>
  );
}
