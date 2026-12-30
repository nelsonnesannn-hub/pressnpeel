// Unit probe for the shared cart pricing — run with npx tsx.
import {
  customItemFromInput,
  fixedItemFromCatalog,
  formatCents,
  formatUnitCents,
  lineCentsForQuantity,
  stickerUnitCents,
  sizeOptions,
  mergeItems,
  itemCount,
} from "../src/lib/cart";

let failures = 0;
function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`);
}

// --- fixed products ---
check("NFC x2", fixedItemFromCatalog("nfc-keychains", "4x4", 2)?.lineCents, 1020);
check("acrylic not buyable (hidden, NFC only)", Boolean(fixedItemFromCatalog("acrylic-keychains", "5x5", 3)), false);
check("vinyl matte x1", fixedItemFromCatalog("printable-vinyl", "matte-white", 1)?.lineCents, 1020);
check("vinyl confetti x2", fixedItemFromCatalog("printable-vinyl", "confetti-holographic", 2)?.lineCents, 2250);
check("min qty clamp (custom-stickers not buyable)", fixedItemFromCatalog("custom-stickers", "matte", 5), null);
check("unknown product", fixedItemFromCatalog("nope", "x", 1), null);

// --- kiss cut: sheets needed x sheet fee (0.5cm gap) ---
// Fit area: A3/A4 = Cricut cut area, A5/A6 = full sheet (Nelson, 30 Dec 2026).
// A6 full 10.5x14.8: 5x5cm -> 2x2 = 4/sheet. A3 cut 27x39.2: 5x5 -> 5x7 = 35/sheet.
const kissFile = [{ name: "a.png", size: 1, type: "image/png" }];
const kissA6 = customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 2, sheetSize: "A6",
  stickerWidthCm: 5, stickerHeightCm: 5, files: kissFile,
});
check("kiss A6 5x5 x2 unit = sheet fee", kissA6?.unitCents, 255);
check("kiss A6 5x5 x2 = 1 sheet", kissA6?.quantity, 1);
check("kiss A6 5x5 x2 line = sheet fee", kissA6?.lineCents, 255);
check("kiss A6 5x5 x4 = 1 sheet $2.55", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 4, sheetSize: "A6",
  stickerWidthCm: 5, stickerHeightCm: 5, files: kissFile,
})?.lineCents, 255);
check("kiss A6 5x5 x10 = 3 sheets $7.65", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 10, sheetSize: "A6",
  stickerWidthCm: 5, stickerHeightCm: 5, files: kissFile,
})?.lineCents, 765);
check("kiss A5 5x5 x6 = 1 sheet $3.45 (6/sheet)", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 6, sheetSize: "A5",
  stickerWidthCm: 5, stickerHeightCm: 5, files: kissFile,
})?.lineCents, 345);
check("kiss A3 5x5 x100 = 3 sheets $19.50", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 100, sheetSize: "A3",
  stickerWidthCm: 5, stickerHeightCm: 5, files: kissFile,
})?.lineCents, 1950);
check("kiss A6 9x9 fits full sheet = 1 sheet $2.55", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 1, sheetSize: "A6",
  stickerWidthCm: 9, stickerHeightCm: 9, files: kissFile,
})?.lineCents, 255);
check("kiss A6 11x11 too big -> blocked", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 1, sheetSize: "A6",
  stickerWidthCm: 11, stickerHeightCm: 11, files: kissFile,
}), null);
check("kiss rotated fit A6 12x7 = 1/sheet", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 2, sheetSize: "A6",
  stickerWidthCm: 12, stickerHeightCm: 7, files: kissFile,
})?.lineCents, 510);
check("kiss no sheet size -> blocked", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 10,
  stickerWidthCm: 5, stickerHeightCm: 5, files: kissFile,
}), null);
check("kiss no sticker size -> blocked (old carts drop)", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 10, sheetSize: "A6",
  files: kissFile,
}), null);
check("kiss no file -> still built, files empty", customItemFromInput({
  type: "kiss-cut", finish: "Matte vinyl white", size: "5", stickerCount: 2, sheetSize: "A6",
  stickerWidthCm: 5, stickerHeightCm: 5, files: [],
})?.custom?.files.length === 0, true);
// Die-cut unit prices (the per-sticker rates kiss-cut no longer uses).
check("die 5.5cm matte unit (half cent)", stickerUnitCents("Matte vinyl white", "5.5"), 72.5);
const die55 = customItemFromInput({
  type: "die-cut", finish: "Matte vinyl white", size: "5.5", stickerCount: 10,
  files: [{ name: "a.png", size: 1, type: "image/png" }],
});
check("die 5.5cm matte x10 line (rounds to whole cent)", die55?.lineCents, 725);
check("die 4cm pays the 5cm floor", stickerUnitCents("Glossy vinyl white", "4"), 90);
check("die 6cm glossy", stickerUnitCents("Glossy vinyl white", "6"), 95);
check("die 10cm holo", stickerUnitCents("Silver holographic vinyl", "10"), 160);
void lineCentsForQuantity;

// --- die cut ---
const die = customItemFromInput({
  type: "die-cut", finish: "Gold reflective vinyl", size: "5", stickerCount: 20,
  files: [{ name: "b.png", size: 1, type: "image/png" }],
});
check("die gold 5cm x20", die?.lineCents, 2200);

// --- sticker packs ---
const packs = customItemFromInput({
  type: "sticker-packs", finish: "Matte vinyl white", size: "5", stickerCount: 5, stickersPerPack: 10,
  files: [{ name: "c.png", size: 1, type: "image/png" }],
});
check("packs 5 x 10 matte (700+150 each)", packs?.lineCents, 4250);
const packs2 = customItemFromInput({
  type: "sticker-packs", finish: "Matte vinyl white", size: "5", stickerCount: 2, stickersPerPack: 4,
  files: [{ name: "c.png", size: 1, type: "image/png" }],
});
check("packs 2 x 4 matte", packs2?.lineCents, 2 * (280 + 150));

// --- sizes ---
check("size options 4-10", sizeOptions(10), ["4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10"]);

// --- recompute / merge ---
// Merging two identical kiss-cut A6 lines (2 stickers each) = 4 stickers
// = 1 sheet at the sheet fee (4 fit per full-size A6).
const merged = mergeItems([kissA6!], [kissA6!]);
check("merge same line", merged.length, 1);
check("merge quantity (sheets)", merged[0].quantity, 1);
check("item count", itemCount(merged), 1);
check("merge recomputes the line", merged[0].lineCents, 255);

// --- spot checks from the brief ---
check("SPOT 2 matte kiss-cut A6 5x5 = SGD $2.55", formatCents(kissA6!.lineCents), "SGD $2.55");
check("SPOT die 5.5cm matte x10 = SGD $7.25", formatCents(die55!.lineCents), "SGD $7.25");
check("SPOT 2 NFC = SGD $10.20", formatCents(fixedItemFromCatalog("nfc-keychains", "4x4", 2)!.lineCents), "SGD $10.20");
check("unit format whole cent", formatUnitCents(70), "SGD $0.70");
check("unit format half cent", formatUnitCents(72.5), "SGD $0.725");

// --- delivery ---
import {
  DELIVERY_FEE_CENTS,
  FREE_DELIVERY_PIECES,
  deliveryFor,
  pieceCountFor,
} from "../src/lib/delivery";

/** Die-cut stickers count in PIECES; 200 stickers is under the threshold. */
const dieSmall = customItemFromInput({
  type: "die-cut", finish: "Matte vinyl white", size: "5", stickerCount: 200,
  files: [{ name: "d.png", size: 1, type: "image/png" }],
});
/** Die-cut stickers at the threshold — free. */
const dieBig = customItemFromInput({
  type: "die-cut", finish: "Matte vinyl white", size: "5", stickerCount: FREE_DELIVERY_PIECES,
  files: [{ name: "d.png", size: 1, type: "image/png" }],
});
/** Vinyl sheets counted in PACKS (3 packs and 6 packs). */
const vinyl3 = [fixedItemFromCatalog("printable-vinyl", "matte-white", 3)!];
const vinyl6 = [fixedItemFromCatalog("printable-vinyl", "matte-white", 6)!];

check("delivery: small sticker order under 300 pcs ($2.25)",
  deliveryFor([dieSmall!]).feeCents, 225);
check("delivery: 300+ pcs free",
  deliveryFor([dieBig!]).feeCents, 0);
check("delivery: 300 pcs reason is pieces",
  deliveryFor([dieBig!]).reason, "pieces");
check("delivery: vinyl 3 packs ($2.25)",
  deliveryFor(vinyl3).feeCents, 225);
check("delivery: vinyl 6 packs free",
  deliveryFor(vinyl6).feeCents, 0);
check("delivery: vinyl 6 packs reason is packs",
  deliveryFor(vinyl6).reason, "packs");
check("delivery: vinyl 3 packs urgent ($4.50)",
  deliveryFor(vinyl3, true).feeCents, 450);
check("delivery: vinyl 6 packs urgent ($2.25)",
  deliveryFor(vinyl6, true).feeCents, 225);
check("delivery: mixed 200 stickers + 6 vinyl packs free (either threshold)",
  deliveryFor(mergeItems([dieSmall!], vinyl6)).feeCents, 0);
check("delivery: mixed 200 stickers + 3 vinyl packs ($2.25)",
  deliveryFor(mergeItems([dieSmall!], vinyl3)).feeCents, 225);

// Traps.
check("TRAP: vinyl packs never count as pieces",
  pieceCountFor(vinyl6), 0);
check("TRAP: 300 SHEETS (15 packs) does not trip the piece rule either",
  pieceCountFor([fixedItemFromCatalog("printable-vinyl", "matte-white", 15)!]), 0);
check("TRAP: urgent is not offered for stickers",
  deliveryFor([dieSmall!], true).urgentAllowed, false);
check("TRAP: urgent on a sticker-only cart charges no urgent fee",
  deliveryFor([dieSmall!], true).feeCents, 225);
check("TRAP: keychains do NOT count in pieces",
  pieceCountFor([fixedItemFromCatalog("nfc-keychains", "4x4", 5)!]), 0);
check("delivery: 300 keychains only still pays $2.25",
  deliveryFor([fixedItemFromCatalog("nfc-keychains", "4x4", FREE_DELIVERY_PIECES)!]).feeCents,
  DELIVERY_FEE_CENTS);
check("TRAP: urgent adds exactly one $2.25 on top of the flat fee",
  deliveryFor(vinyl3, true).urgentCents, DELIVERY_FEE_CENTS);
check("delivery: free basket reason is null",
  deliveryFor([]).reason, null);

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
