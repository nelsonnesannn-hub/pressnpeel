import Link from "next/link";
import OrderForm from "./OrderForm";
import { visibleCategories } from "@/lib/categories";
import { WHATSAPP_URL } from "@/components/nav";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Place Your Order | Press N Peel",
  description:
    "Order custom stickers, printable vinyl and keychains — upload your design, or pick a fixed-price product and pay securely with Stripe.",
};

export default function OrderPage() {
  // Runtime env read (computed key) so the bundler cannot inline the
  // build-time value — adding keys to .env.local + restart is enough.
  const env = process.env as Record<string, string | undefined>;
  const secretKey = env["STRIPE" + "_SECRET_KEY"] ?? "";
  const publishableKey = env["NEXT_PUBLIC" + "_STRIPE_PUBLISHABLE_KEY"] ?? "";
  const stripeReady = Boolean(secretKey && publishableKey);

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <div className="mb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Place Your Order
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400">
          Two ways to order — upload your design for custom work, or pick a
          fixed-price product below.
        </p>
      </div>

      {/* Custom orders — upload your design, then order on that page. */}
      <section id="custom-orders" className="mb-16">
        <h2 className="mb-2 text-center text-2xl font-bold tracking-tight text-white">
          Upload Your Design
        </h2>
        <p className="mx-auto mb-8 max-w-2xl text-center text-slate-400">
          Choose a product category, then upload your artwork on that page. We
          handle the printing and cutting.
        </p>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCategories.map((category) => (
            <Link
              key={category.slug}
              href={`/products/${category.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/70 bg-slate-900/40 transition-all hover:border-[#FFD60A]/30 hover:bg-slate-900/70 hover:shadow-lg"
            >
              <span className="block overflow-hidden bg-slate-800/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={category.cardImage}
                  alt={category.name}
                  className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
              </span>
              <div className="flex flex-1 flex-col p-6">
                <h3
                  className="text-lg font-semibold transition-colors"
                  style={{ color: "#FACC15" }}
                >
                  {category.name}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">
                  {category.tagline}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-200">
                  Upload &amp; order
                  <span className="transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Fixed-price products — the order form. */}
      <OrderForm stripeReady={stripeReady} publishableKey={publishableKey} />

      <div className="mx-auto mt-12 max-w-3xl rounded-2xl border border-[#FFD60A]/30 bg-[#FFD60A]/10 p-6">
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold text-[#FFD60A]">Stripe</span>
          <span className="rounded-full bg-[#FFD60A] px-2 py-0.5 text-xs font-bold text-slate-950">
            Payment method
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-300">
          Fixed-price products are checked out securely with{" "}
          <strong className="text-white">Stripe</strong>. Made-to-order work is
          authorised now and captured only after Nelson approves your design.
        </p>
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-slate-950"
          style={{ backgroundColor: "#FFD60A" }}
        >
          Chat on WhatsApp
        </a>
      </div>
    </div>
  );
}
