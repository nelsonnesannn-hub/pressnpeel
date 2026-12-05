import Link from "next/link";

export const metadata = {
  title: "About | Press N Peel",
  description:
    "Press N Peel — custom die-cut stickers, vinyl decals, heat transfer vinyl, laser engraving, and B2B safety labels. Designed and printed in Singapore.",
};

const SERVICES = [
  {
    title: "Signs",
    body: "Printed safety and compliance signs — hazard, danger, caution, and no-smoking. A4 or A3 on durable vinyl.",
    image: "/images/no-smoking-label.jpg",
  },
  {
    title: "Vinyl Decals",
    body: "Flat-colour vinyl decals for bottles, vehicles, laptops, and walls. Any size, weatherproof, no white border.",
    image: "/images/decal-lifestyle.jpg",
  },
  {
    title: "Custom Stickers",
    body: "Die-cut stickers in any shape — characters, logos, names, events. Matte, glossy, reflective, or holographic.",
    image: "/images/card-stickers.jpg",
  },
  {
    title: "HTV Print",
    body: "Heat transfer vinyl prints on shirts and jerseys — names, numbers, graphics, pressed on demand.",
    image: "/images/jersey-name-11.jpg",
  },
  {
    title: "Laser Engraving",
    body: "Laser engraving on pine — tokens, blocks, and boards with your design or message.",
    image: "/images/name-laser-blocks.jpg",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-16">
      <div className="mx-auto mb-16 max-w-3xl text-center">
        <h1 className="font-display text-5xl uppercase tracking-wide text-white sm:text-6xl">
          About Press N Peel
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-slate-400">
          We&apos;re a Singapore-based print shop specialising in custom die-cut
          stickers, vinyl decals, heat transfer prints, laser engraving, and B2B
          safety labels. Every order is printed and cut to your exact shape,
          material, and quantity — no templates, no minimum fuss.
        </p>
      </div>

      <div className="mb-16 flex justify-center">
        <span className="inline-flex w-72 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-black bg-white p-6 shadow-[8px_8px_0_#FFD60A]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/press-n-peel-logo-light.jpg"
            alt="Press N Peel logo"
            className="w-full object-contain"
          />
        </span>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICES.map((s) => (
          <article
            key={s.title}
            className="comic-panel comic-panel-interactive group overflow-hidden"
          >
            <span className="block overflow-hidden bg-slate-800/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={s.image}
                alt={s.title}
                className="h-48 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                loading="lazy"
              />
            </span>
            <div className="p-6">
              <h2 className="font-display text-2xl uppercase tracking-wide text-slate-900">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.body}</p>
            </div>
          </article>
        ))}
        <article className="speech-bubble mb-4 flex flex-col justify-between overflow-hidden p-6">
          <div>
            <h2 className="font-display text-2xl uppercase tracking-wide text-slate-900">
              Have a design ready?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Upload your artwork and we&apos;ll turn it around. Or browse our
              standard products for ready-to-order options.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/order"
              className="comic-btn rounded-xl px-5 py-2.5 text-sm font-semibold text-slate-950"
              style={{ backgroundColor: "#FFD60A" }}
            >
              Upload Your Design
            </Link>
            <Link
              href="/products"
              className="comic-btn rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900"
            >
              View Products
            </Link>
          </div>
        </article>
      </div>
      <div className="comic-panel mx-auto mt-16 max-w-3xl p-8 text-center">
        <h2 className="font-display text-2xl uppercase tracking-wide text-slate-900">Business details</h2>
        <p className="mt-4 text-sm leading-relaxed text-slate-700">
          Press N Peel is a registered business in Singapore — UEN
          53510880W. We work to order, so there is no shop to visit and no
          address listed.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          Contact hours: 9 AM – 9 PM. Prices are in SGD. We are not
          GST-registered, so no GST is charged.
        </p>
      </div>
    </div>
  );
}
