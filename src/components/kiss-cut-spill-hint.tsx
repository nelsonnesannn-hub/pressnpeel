"use client";

// Spill-over hint for kiss-cut forms (Nelson, 30 Dec 2026): when the
// quantity just spills past a full sheet, tell the customer the count
// that fills the sheets exactly and let them switch to it in one tap —
// e.g. 100 stickers at 95 per A3 sheet: "95 stickers fit on 1 × A3 sheet
// for SGD $6.50 — would you like 95 instead?" No hint when the quantity
// fills sheets exactly, fits one sheet, or the sticker is too big.
import { formatSGD, type SheetSize } from "@/lib/pricing";

export function KissCutSpillHint({
  count,
  perSheet,
  sheets,
  sheetSize,
  sheetFeeCents,
  onUse,
}: {
  count: number;
  perSheet: number;
  sheets: number | null;
  sheetSize: SheetSize;
  sheetFeeCents: number;
  onUse: (count: number) => void;
}) {
  if (sheets === null || sheets <= 1 || perSheet < 1) return null;
  if (count % perSheet === 0) return null;
  const fullSheets = sheets - 1;
  const exactCount = perSheet * fullSheets;
  return (
    <p className="mt-2 rounded-lg border border-[#FFD60A]/30 bg-[#FFD60A]/10 px-4 py-3 text-sm text-slate-200">
      {exactCount} stickers fit on {fullSheets} × {sheetSize} sheet
      {fullSheets === 1 ? "" : "s"} for{" "}
      {formatSGD((fullSheets * sheetFeeCents) / 100)} — would you like{" "}
      {exactCount} instead?{" "}
      <button
        type="button"
        onClick={() => onUse(exactCount)}
        className="ml-1 rounded-md border border-[#FFD60A]/60 bg-[#FFD60A]/15 px-2.5 py-1 text-sm font-semibold text-[#FFD60A] transition hover:bg-[#FFD60A]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD60A]/60"
      >
        Use {exactCount}
      </button>
    </p>
  );
}
