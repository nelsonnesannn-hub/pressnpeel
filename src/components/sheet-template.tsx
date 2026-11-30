// Sheet template — the live preview of a kiss-cut sheet on the order page.
//
// Shows the picked sheet size as a portrait sheet outline with one square
// slot per sticker that fits on it (plain grid, edge to edge, the way the
// real cut sheet lays out). Filled slots show the customer's design when one
// is uploaded; the rest stay as dashed outlines. When the sticker count is
// over the sheet's capacity the sheet renders full and the overflow is
// flagged — the form blocks the order in that case.
import {
  SHEET_SIZES,
  sheetCapacity,
  sheetFeeCentsFor,
  type SheetSize,
} from "@/lib/pricing";
import { formatCents } from "@/lib/cart";

export default function SheetTemplate({
  sheetSize,
  stickerCm,
  count,
  designUrl,
}: {
  sheetSize: SheetSize;
  stickerCm: number;
  count: number;
  designUrl?: string | null;
}) {
  const sheet = SHEET_SIZES.find((s) => s.size === sheetSize) ?? SHEET_SIZES[0];
  const capacity = sheetCapacity(sheet.size, stickerCm);
  const mm = Math.max(1, stickerCm * 10);
  const cols = Math.max(1, Math.floor(sheet.widthMm / mm));
  const filled = Math.min(count, capacity);
  const over = count > capacity;

  return (
    <div>
      <div
        className={`relative mx-auto w-full max-w-[280px] overflow-hidden rounded-lg border bg-white p-2 ${
          over ? "border-red-500/70" : "border-slate-300"
        }`}
        style={{ aspectRatio: `${sheet.widthMm} / ${sheet.heightMm}` }}
      >
        <div className="flex h-full w-full flex-wrap content-start gap-[2px]">
          {Array.from({ length: capacity }, (_, i) => (
            <div
              key={i}
              className={`aspect-square overflow-hidden rounded-[2px] ${
                i < filled
                  ? "border border-slate-300 bg-slate-100"
                  : "border border-dashed border-slate-300 bg-slate-50"
              }`}
              style={{ width: `calc(${100 / cols}% - 2px)` }}
            >
              {i < filled && designUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={designUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : i < filled ? (
                <span className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-slate-400">
                  {i + 1}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 text-center text-sm text-slate-300">
        <span className="font-semibold text-white">{sheet.size} sheet</span> ·{" "}
        {sheet.widthMm} × {sheet.heightMm}mm · holds up to {capacity} sticker
        {capacity === 1 ? "" : "s"} at {stickerCm}cm
      </p>
      <p className="mt-1 text-center text-xs text-slate-500">
        Sheet fee {formatCents(sheetFeeCentsFor(sheet.size))} ·{" "}
        {filled} of {capacity} slots filled
        {over ? ` · ${count - capacity} over — pick a bigger sheet` : ""}
      </p>
    </div>
  );
}
