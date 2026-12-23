import Link from "next/link";
import { COASTER_PACKS } from "@/lib/catalog";
import { formatSGD } from "@/lib/pricing";
import { WHATSAPP_URL } from "@/components/nav";
import HeroCarousel from "@/components/hero-carousel";
import EnquireButton from "@/components/enquire-button";
import { ENQUIRE_LINKS } from "@/lib/enquire";
import { isHiddenCategory } from "@/lib/categories";

/* ------------------------------------------------------------------ */
/*  Press N Peel — home page                                          */
/*  Theme: deep-navy + yellow accent, comic halftone + speed lines     */
/* ------------------------------------------------------------------ */

// Landing-page B2B pull — hidden for now (Nelson will decide later).
// The JSX and the /b2b route are untouched; flip to true to bring it back.
const SHOW_B2B_PULL = false;

// Coaster packs (Laser) — hidden for now, same pattern as the B2B pull.
// The section JSX and the /products/laser route are untouched; flip to
// true to bring them back.
const SHOW_COASTER_PACKS = false;

const BRONZE = "#FFD60A";
const BRONZE_LIGHT = "#FACC15";

/* Radiating comic action/speed lines, generated once as an SVG data URI.
   The focal point sits behind the hero photo so the burst reads as
   coming from the product shot. */
function speedLinesURI(): string {
  const W = 1200;
  const H = 800;
  const cx = 980;
  const cy = 400;
  const COUNT = 34;
  const lines: string[] = [];
  for (let i = 0; i < COUNT; i++) {
    const angle = (i / COUNT) * Math.PI * 2 + ((i * 7) % 5) * 0.012;
    const r1 = 95 + ((i * 41) % 70);
    const r2 = 540 + ((i * 67) % 360);
    const x1 = (cx + Math.cos(angle) * r1).toFixed(1);
    const y1 = (cy + Math.sin(angle) * r1).toFixed(1);
    const x2 = (cx + Math.cos(angle) * r2).toFixed(1);
    const y2 = (cy + Math.sin(angle) * r2).toFixed(1);
    const w = i % 5 === 0 ? 6 : i % 2 === 0 ? 3.5 : 2;
    const color = i % 2 === 0 ? BRONZE : BRONZE_LIGHT;
    lines.push(
      `<line x1='${x1}' y1='${y1}' x2='${x2}' y2='${y2}' stroke='${color}' stroke-width='${w}' stroke-linecap='round'/>`
    );
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' width='${W}' height='${H}' preserveAspectRatio='none'>${lines.join("")}</svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

type Section = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  href: string;
  badge?: string;
  /** Prefilled WhatsApp enquiry link — on orderable AND coming-soon categories. */
  enquire?: string;
};

const SECTIONS: Section[] = [
  {
    id: "stickers-and-labels",
    title: "Stickers and labels",
    subtitle:
      "Finished die-cut stickers and printed labels — printed to order.",
    image: "/images/stickers-labels-lifestyle.jpg",
    href: "/products/stickers-and-labels",
    enquire: ENQUIRE_LINKS.dieCut,
  },
  {
    id: "printable-vinyl",
    title: "Printable Vinyl Sheets",
    subtitle:
      "Printable vinyl sheets in 7 finishes — sold as a pack of 20 A4 sheets.",
    image: "/images/vinyl-sheets-lifestyle.jpg",
    href: "/products/printable-vinyl",
    enquire: ENQUIRE_LINKS.printableVinyl,
  },
  {
    id: "vinyl-decals",
    title: "Vinyl Decals & HTV",
    subtitle:
      "Cut-only vinyl decals and heat transfer vinyl — not printed. Any size, any shape.",
    image: "/images/decal-lifestyle.jpg",
    href: "/products/vinyl-decals",
    badge: "Coming soon",
    enquire: ENQUIRE_LINKS.vinylDecals,
  },
  {
    id: "keychains",
    title: "Keychains",
    subtitle:
      "NFC keychains that tap to open a link — no app needed.",
    image: "/images/work/keychains/18.jpg",
    href: "/products/nfc-keychains",
    enquire: ENQUIRE_LINKS.nfcKeychains,
  },
  {
    id: "laser",
    title: "Laser — Coasters",
    subtitle:
      "Laser-engraved coasters in birch ply, pine, or acrylic. Sold as a pack of 5.",
    image: "/images/laser-lifestyle.jpg",
    href: "/products/laser",
    badge: "Coming soon",
    enquire: ENQUIRE_LINKS.laserCoasters,
  },
  {
    id: "signs",
    title: "Signs",
    subtitle:
      "Printed safety & compliance signs — A4 or A3 on durable vinyl.",
    image: "/images/signs-lifestyle.jpg",
    href: "/products/signs",
    badge: "Coming soon",
    enquire: ENQUIRE_LINKS.signs,
  },
];

// "Our Work" teaser — one photo per product line, linking to that
// category's order page. The full display (all work photos and videos)
// lives on /gallery; the landing page shows only these three.
const WORK_TEASER = [
  {
    src: "/images/work/eaispire/01.jpg",
    category: "Stickers and labels",
    title: "Eaispire mascot stickers",
    caption: "Brand & mascot die-cut stickers",
    href: "/products/stickers-and-labels#order-die-cut",
  },
  {
    src: "/images/v2-gold-reflective-listing.jpg",
    category: "Printable Vinyl Sheets",
    title: "Gold reflective vinyl",
    caption: "Printable vinyl sheets in 7 finishes",
    href: "/products/printable-vinyl",
  },
  {
    src: "/images/work/keychains/18.jpg",
    category: "Keychains",
    title: "NFC keychains",
    caption: "Tap to open a link — no app needed",
    href: "/products/nfc-keychains",
  },
];

export default function HomePage() {
  return (
    <>
      {/* =============================================================
          HERO
          ============================================================= */}
      <section className="relative overflow-hidden bg-slate-950 py-10 sm:py-18 lg:py-20">
        {/* Photo background — Nelson's own motivational sticker pile,
            under a dark overlay so the white headline stays readable. */}
        <div
          className="pointer-events-none absolute inset-0 scale-110"
          style={{
            backgroundImage: "url(/images/hero-stickers.jpg)",
            backgroundSize: "cover",
            backgroundPosition: "center 30%",
            filter: "blur(20px) brightness(0.55) saturate(1.8)",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[#020617]/40"
          aria-hidden
        />
        {/* Comic halftone dots — edge-weighted so the headline stays clear */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(255,214,10,0.7) 1.4px, transparent 1.5px)",
            backgroundSize: "20px 20px",
            WebkitMaskImage:
              "radial-gradient(ellipse 85% 75% at 50% 50%, transparent 30%, black 78%)",
            maskImage:
              "radial-gradient(ellipse 85% 75% at 50% 50%, transparent 30%, black 78%)",
          }}
          aria-hidden
        />

        {/* Larger halftone cluster, top-right corner */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(250,204,21,0.8) 2.2px, transparent 2.3px)",
            backgroundSize: "30px 30px",
            backgroundPosition: "6px 6px",
            WebkitMaskImage:
              "radial-gradient(circle 340px at 88% 6%, black 0%, transparent 72%)",
            maskImage:
              "radial-gradient(circle 340px at 88% 6%, black 0%, transparent 72%)",
          }}
          aria-hidden
        />

        {/* Radiating action/speed lines behind the hero photo */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage: speedLinesURI(),
            backgroundSize: "100% 100%",
            backgroundPosition: "center",
          }}
          aria-hidden
        />

        {/* Gradient glow */}
        <div
          className="pointer-events-none absolute -right-32 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full opacity-10 blur-3xl"
          style={{ backgroundColor: BRONZE }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-32 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full opacity-[0.08] blur-3xl"
          style={{ backgroundColor: "#38bdf8" }}
          aria-hidden
        />

        <div className="relative mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div className="text-center lg:text-left">
              {/* eyebrow — yellow on dark, readable at phone size */}
              <span
                className="comic-eyebrow mb-4"
              >
                Custom Die-Cut · Any Shape · Printed to Order
              </span>

              <h1 className="font-display text-5xl uppercase leading-[1.05] tracking-wide text-white sm:text-6xl lg:text-7xl">
                Your Design.{" "}
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, #FFD60A, #FACC15)",
                  }}
                >
                  Die-Cut Perfect.
                </span>
              </h1>

              {/* Mobile-only photo strip — real sticker shots in the
                  first screen on phones, where the carousel sits below
                  the fold. Hidden on desktop (the carousel is beside
                  the text there). */}
              <div className="mt-6 grid grid-cols-3 gap-3 lg:hidden">
                {[
                  { src: "/images/work/pnp-cards/07.jpg", alt: "Press N Peel logo stickers — holographic and gold finishes", tilt: "-rotate-2" },
                  { src: "/images/work/pnp-cards/08.jpg", alt: "Press N Peel logo stickers — gold and holographic finishes", tilt: "rotate-1" },
                  { src: "/images/work/pnp-cards/09.jpg", alt: "Press N Peel logo stickers — mixed finishes pile", tilt: "-rotate-1" },
                ].map((shot) => (
                  <span
                    key={shot.src}
                    className={`block overflow-hidden rounded-lg border-2 border-black bg-white shadow-[4px_4px_0_#FFD60A] ${shot.tilt}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={shot.src}
                      alt={shot.alt}
                      className="aspect-square h-full w-full object-cover"
                    />
                  </span>
                ))}
              </div>

              <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-slate-300 sm:text-xl lg:mx-0">
                Premium custom stickers and labels, printable vinyl sheets,
                and keychains — manufactured to your exact shape, material, and
                quantity. No templates, no limits.
              </p>

              {/* CTA row */}
              <div className="mt-8 flex flex-col flex-wrap items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <Link
                  href="/order"
                  className="comic-btn inline-flex w-full whitespace-nowrap items-center justify-center gap-2 px-7 py-3.5 text-base font-semibold text-slate-950 sm:w-auto"
                  style={{ backgroundColor: BRONZE }}
                >
                  Start Your Order
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </Link>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="comic-btn inline-flex w-full whitespace-nowrap items-center justify-center gap-2 bg-emerald-500/10 px-7 py-3.5 text-base font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 sm:w-auto"
                >
                  Chat on WhatsApp
                </a>
                <Link
                  href="/products"
                  className="comic-btn inline-flex w-full whitespace-nowrap items-center justify-center gap-2 bg-slate-900 px-7 py-3.5 text-base font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white sm:w-auto"
                >
                  View All Products
                </Link>
              </div>

              {/* Trust line */}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-500 lg:justify-start">
                {TRUST_ITEMS.map((item) => (
                  <span key={item.label} className="flex items-center gap-1.5">
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      style={{ color: BRONZE }}
                      aria-hidden
                    >
                      <path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7Z" />
                    </svg>
                    {item.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Hero product visual */}
            <div className="relative">
              <div
                className="pointer-events-none absolute -inset-6 rounded-[2rem] opacity-20 blur-2xl"
                style={{ backgroundColor: BRONZE }}
                aria-hidden
              />
              <HeroCarousel />
            </div>
          </div>
        </div>
      </section>

      {/* =============================================================
          CATEGORY STRIP
          ============================================================= */}
      <section className="relative overflow-hidden border-y-[3px] border-black paper-bg py-16 sm:py-20">
        {/* Comic edge shading — halftone dots fading down from the top
            edge of the paper, like ink shading on a comic page. */}
        <div
          className="dot-fade-strip pointer-events-none absolute inset-x-0 top-0 h-36"
          aria-hidden
        />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="mb-12 text-center">
            <span className="comic-eyebrow mb-3">
              Categories
            </span>
            <h2 className="font-display text-4xl uppercase tracking-wide text-slate-900 sm:text-5xl">
              Everything We Print
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">
              Three product lines, printed and cut to order — choose a category to
              see samples and start an order.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SECTIONS.filter((s) => !isHiddenCategory(s.id)).map((s) => (
              <div
                key={s.id}
                className="comic-panel comic-panel-interactive group relative flex flex-col p-5"
              >
                {/* Card body links to the category page. The Enquire button is a
                    sibling anchor, never nested inside this Link. */}
                <Link href={s.href} className="block">
                  {/* square thumb — no cropping */}
                  <span className="block overflow-hidden rounded-lg border-[3px] border-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={s.image}
                      alt={s.title}
                      className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  </span>

                  <h3
                    className="mt-4 font-display text-2xl uppercase tracking-wide text-slate-900"
                  >
                    {s.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {s.subtitle}
                  </p>
                  {s.badge ? (
                    <span className="comic-eyebrow comic-eyebrow-sm mt-3">
                      {s.badge}
                    </span>
                  ) : null}
                </Link>
                {s.enquire ? (
                  <div className="mt-4">
                    <EnquireButton href={s.enquire} label="Enquire" />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =============================================================
          OUR WORK — teaser only. Three featured photos, one per
          product line; the full display (all work photos and videos)
          lives on /gallery. Keeps the landing page short.
          ============================================================= */}
      <section className="relative overflow-hidden border-t border-slate-800/60 dark-dots-bg py-16 sm:py-20">
        {/* Faint burst watermark peeking from the top-right corner —
            the page's star, barely there behind the heading. */}
        <div
          className="burst-watermark pointer-events-none absolute right-0 top-0 h-[540px] w-[540px]"
          aria-hidden
        />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="mb-12 text-center">
            <span className="comic-eyebrow mb-3">
              Our Work
            </span>
            <h2 className="font-display text-4xl uppercase tracking-wide text-white sm:text-5xl">
              Fresh Off the Press
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-400">
              Recent jobs from the shop — stickers, labels, vinyl sheets and
              NFC keychains, all printed and cut to order.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            {WORK_TEASER.map((item) => (
              <Link
                key={item.src}
                href={item.href}
                className="comic-panel comic-panel-interactive group flex flex-col overflow-hidden"
              >
                <span className="block overflow-hidden bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt={item.title}
                    className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                </span>
                <span className="block p-5">
                  <span className="comic-eyebrow comic-eyebrow-sm">
                    {item.category}
                  </span>
                  <span className="mt-2 block font-display text-xl uppercase tracking-wide text-slate-900">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-slate-600">
                    {item.caption}
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-10 text-center">
            <Link
              href="/gallery"
              className="comic-btn inline-flex items-center gap-2 px-7 py-3 text-sm font-semibold text-slate-950"
              style={{ backgroundColor: BRONZE }}
            >
              See all our work
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </section>

      {SHOW_COASTER_PACKS ? (
        <>
      {/* =============================================================
          COMING SOON — COASTER PACKS
          ============================================================= */}
      <section className="border-y-[3px] border-black bg-[#FFF8E8] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-12 text-center">
            <span
              className="mb-3 inline-block rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-slate-950"
              style={{ backgroundColor: BRONZE }}
            >
              Coming soon
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Coaster Packs
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-400">
              Packs of 5 — random motivational quotes, no custom designs.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {COASTER_PACKS.map((pack) => (
              <Link
                key={pack.id}
                href="/products/laser"
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/70 bg-slate-900/40 transition-all hover:border-[#FFD60A]/30 hover:bg-slate-900/70"
              >
                <span className="block overflow-hidden bg-slate-800/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pack.image}
                    alt={pack.label}
                    className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                </span>
                <div className="flex flex-1 flex-col p-6">
                  <span className="mb-3 inline-block w-fit rounded-full border border-[#FFD60A]/40 bg-[#FFD60A]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#FFD60A]">
                    Coming soon
                  </span>
                  <h3 className="text-lg font-semibold text-white">
                    {pack.label} coasters
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">
                    {pack.blurb}
                  </p>
                  <p
                    className="mt-4 text-xl font-bold"
                    style={{ color: BRONZE }}
                  >
                    {formatSGD(pack.price)}{" "}
                    <span className="text-sm font-medium text-slate-400">
                      per pack of 5
                    </span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
        </>
      ) : null}

      {/* =============================================================
          HOW IT WORKS
          ============================================================= */}
      <section id="how" className="relative overflow-hidden border-y-[3px] border-black paper-bg py-16 sm:py-20">
        {/* Comic edge shading — halftone dots fading down from the top
            edge of the paper, like ink shading on a comic page. */}
        <div
          className="dot-fade-strip pointer-events-none absolute inset-x-0 top-0 h-36"
          aria-hidden
        />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="mb-14 text-center">
            <span
              className="comic-eyebrow mb-3"
            >
              Process
            </span>
            <h2 className="font-display text-4xl uppercase tracking-wide text-slate-900 sm:text-5xl">
              From Idea to Order in 3 Steps
            </h2>
          </div>

          <div className="grid gap-10 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <div key={step.title} className="flex gap-4">
                <span
                  className="burst pointer-events-none flex h-12 w-12 flex-shrink-0 items-center justify-center font-display text-2xl text-slate-950"
                  aria-hidden
                >
                  {i + 1}
                </span>

                <div className="flex flex-col">
                  <h3 className="font-display text-2xl uppercase tracking-wide text-slate-900">{step.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {SHOW_B2B_PULL ? (
        <>
        {/* =============================================================
            B2B PULL
            ============================================================= */}
        <section
          id="b2b"
          className="relative overflow-hidden bg-gradient-to-b from-slate-900 to-slate-950 py-16 sm:py-20"
        >
          <div
            className="pointer-events-none absolute -right-20 top-0 h-72 w-72 rounded-full blur-3xl"
            style={{ backgroundColor: BRONZE, opacity: 0.08 }}
            aria-hidden
          />

          <div className="relative mx-auto max-w-4xl px-6 text-center sm:px-8">
            {/* product thumbnails */}
            <div className="mb-8 flex justify-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/work/b2b/01.jpg"
                alt="JGR Fit For Use inspection labels"
                className="h-24 w-24 rounded-2xl border border-slate-700 object-cover shadow-lg"
                loading="lazy"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/work/b2b/02.jpg"
                alt="Scaffold and safety tags"
                className="h-24 w-24 rounded-2xl border border-slate-700 object-cover shadow-lg"
                loading="lazy"
              />
            </div>

            <span
              className="mb-4 inline-block rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-widest"
              style={{
                backgroundColor: "#FFD60A",
                color: "#0f172a",
              }}
            >
              For Businesses
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Workplace Safety Signs &amp; Labels
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-slate-400">
              Printed hazard, danger, and caution signs plus equipment labels and
              sticker sheets — made to Singapore workplace safety requirements, in
              quantities that fit your operation.
            </p>

            <div className="mt-10 flex flex-wrap justify-center gap-4">
              <Link
                href="/b2b"
                className="comic-btn inline-flex items-center gap-2 px-7 py-3 text-sm font-semibold text-slate-950"
                style={{ backgroundColor: "#FFD60A" }}
              >
                View Signs &amp; Labels
              </Link>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-7 py-3 text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                Chat on WhatsApp
              </a>
            </div>
          </div>
        </section>
        </>
      ) : null}

      {/* =============================================================
          CTA BANNER
          ============================================================= */}
      <section className="border-t border-slate-800/60 dark-dots-bg py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-6">
          <div className="rounded-2xl border-[3px] border-black bg-[#FFD60A] px-6 py-12 text-center shadow-[8px_8px_0_#ffffff] sm:px-10">
          <h2 className="font-display text-4xl uppercase tracking-wide text-slate-950 sm:text-5xl">
            Ready to Order?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-slate-800">
            Tell us what you need — shape, material, quantity, and your design.
            We&apos;ll turn it around.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/order"
              className="comic-btn inline-flex w-full items-center justify-center gap-2 bg-slate-950 px-8 py-3.5 text-base font-semibold text-white sm:w-auto"
            >
              Upload Your Design
            </Link>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="comic-btn inline-flex w-full items-center justify-center gap-2 bg-emerald-500 px-8 py-3.5 text-base font-semibold text-slate-950 sm:w-auto"
            >
              Chat on WhatsApp
            </a>
            <Link
              href="/products"
              className="comic-btn inline-flex w-full items-center justify-center bg-white px-8 py-3.5 text-base font-semibold text-slate-950 sm:w-auto"
            >
              Browse Products
            </Link>
          </div>
        </div>
        </div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Data helpers                                                      */
/* ------------------------------------------------------------------ */


const TRUST_ITEMS = [
  { label: "Glossy & Matte Vinyl" },
  { label: "Die-Cut to Any Shape" },
  { label: "B2B & B2C Orders" },
];

const STEPS = [
  {
    title: "Submit Your Order",
    description:
      "Tell us the product, material, quantity, and upload your design. We'll confirm the details.",
  },
  {
    title: "We Print & Cut",
    description:
      "Your design is printed on premium vinyl or material and die-cut to your exact shape.",
  },
  {
    title: "Shipped to You",
    description:
      "Finished stickers, decals, or labels are packed and shipped — ready to peel and apply.",
  },
];
