import Link from "next/link";
import { EMAIL, WHATSAPP_URL } from "@/components/nav";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";

export const metadata = {
  title: "Contact | Press N Peel",
  description:
    "Chat with Press N Peel on WhatsApp, email us, or start an order. Based in Singapore.",
};

const CHANNELS = [
  {
    title: "WhatsApp",
    detail: "+65 8944 7338",
    hint: "Fastest — we usually reply within the hour during contact hours (9 AM – 9 PM).",
    href: WHATSAPP_URL,
    external: true,
    cta: "Chat on WhatsApp",
  },
  {
    title: "Email",
    detail: EMAIL,
    hint: "Send artwork, specs, or questions. We reply within one working day.",
    href: `mailto:${EMAIL}`,
    external: false,
    cta: "Send an Email",
  },
  {
    title: "Instagram",
    detail: INSTAGRAM_HANDLE,
    hint: "See our latest work, new designs, and behind-the-scenes. DM us anytime.",
    href: INSTAGRAM_URL,
    external: true,
    cta: "Follow on Instagram",
  },
  {
    title: "Order Form",
    detail: "Online form",
    hint: "Tell us the product, size, finish, and quantity — we'll confirm your order.",
    href: "/order",
    external: false,
    cta: "Start an Order",
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-16">
      <div className="mb-12 text-center">
        <h1 className="font-display text-5xl uppercase tracking-wide text-white sm:text-6xl">
          Contact Us
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400">
          Questions, artwork, or an order — reach us whichever way suits you.
          We&apos;re based in Singapore and ship locally.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {CHANNELS.map((c) => {
          const inner = (
            <>
              <h2 className="font-display text-2xl uppercase tracking-wide text-slate-900">{c.title}</h2>
              <p
                className="mt-1 text-sm font-bold text-slate-900"
                style={{ wordBreak: "break-all" }}
              >
                {c.detail}
              </p>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">
                {c.hint}
              </p>
              <span
                className="comic-btn mt-4 inline-flex w-fit items-center gap-1 px-4 py-2 text-sm font-semibold text-slate-950"
                style={{ backgroundColor: "#FFD60A" }}
              >
                {c.cta}
              </span>
            </>
          );

          const cls =
            "comic-panel comic-panel-interactive group flex flex-col p-6";

          return c.external ? (
            <a
              key={c.title}
              href={c.href}
              target="_blank"
              rel="noopener noreferrer"
              className={cls}
            >
              {inner}
            </a>
          ) : (
            <Link key={c.title} href={c.href} className={cls}>
              {inner}
            </Link>
          );
        })}
      </div>

      <div className="comic-panel mt-8 p-6 text-center text-sm leading-relaxed text-slate-700">
        <span className="font-semibold text-slate-900">UEN:</span> 53510880W
        <span className="mx-2 text-slate-400">·</span>
        <span className="font-semibold text-slate-900">Contact hours:</span> 9 AM
        – 9 PM
        <span className="mx-2 text-slate-400">·</span>
        Prices in SGD — not GST-registered, so no GST is charged.
      </div>

      <div className="comic-panel mt-12 p-8 sm:p-10">
        <h2 className="font-display text-3xl uppercase tracking-wide text-slate-900">Common questions</h2>
        <div className="mt-6 space-y-5">
          {[
            {
              q: "Do you have a shop I can visit?",
              a: "We work to order from Singapore — no walk-in store. Everything is printed and cut once you confirm your order, then shipped to you island-wide.",
            },
            {
              q: "How long does an order take?",
              a: "Most jobs are printed and cut within 1 week after you approve the proof — up to 2 weeks if there are delays. Larger or specialty runs may take longer — we'll confirm the timeline with your order.",
            },
            {
              q: "Can I send my own design?",
              a: "Yes. Send a PNG, JPG, SVG, PDF, or AI file. Transparent PNG works best for die-cut stickers. We'll send a proof before printing.",
            },
            {
              q: "Do you do bulk or business orders?",
              a: "Yes — safety signs, labels, and sticker sheets at volume. Send your spec and we'll confirm your order.",
            },
          ].map((f) => (
            <div key={f.q}>
              <h3 className="font-display text-xl uppercase tracking-wide text-slate-900">{f.q}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
