import Link from "next/link";
import { products } from "@/lib/catalog";
import { visibleCategories, categoryBadge } from "@/lib/categories";
import { formatSGD } from "@/lib/pricing";
import AddToCartButton from "@/components/add-to-cart-button";

export const metadata = {
  title: "Products | Press N Peel",
  description:
    "Press N Peel product categories — stickers and labels, printable vinyl sheets, and keychains. Browse samples and order custom on each page.",
};

export default function ProductsPage() {
  const buyable = products.filter((p) => p.buyable);

  return (
    <div className="mx-auto max-w-7xl px-6 py-16">
      <div className="mb-12 text-center">
        <h1 className="font-display text-5xl uppercase tracking-wide text-white sm:text-6xl">
          Our Products
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400">
          Three product categories — browse the samples and order custom on each
          category page.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visibleCategories.map((category) => (
          <Link
            key={category.slug}
            href={`/products/${category.slug}`}
            className="comic-panel comic-panel-interactive group flex flex-col overflow-hidden"
          >
            <span className="block overflow-hidden">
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
                className="font-display text-2xl uppercase tracking-wide text-slate-900"
              >
                {category.name}
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                {category.tagline}
              </p>
              {categoryBadge(category) ? (
                <span className="comic-eyebrow comic-eyebrow-sm mt-4">
                  {categoryBadge(category)}
                </span>
              ) : (
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-900">
                  View category
                  <span className="transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-20">
        <div className="mb-8 text-center">
          <span className="comic-eyebrow mb-3">
            Buy Online
          </span>
          <h2 className="font-display text-3xl uppercase tracking-wide text-white sm:text-4xl">
            Fixed-Price Products
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-slate-400">
            Checked out securely with Stripe.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {buyable.map((product) => (
            <article
              key={product.slug}
              className="comic-panel comic-panel-interactive group flex flex-col overflow-hidden"
            >
              <span className="block overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={product.image}
                  alt={product.name}
                  className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
              </span>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-display text-xl uppercase tracking-wide text-slate-900">
                  {product.name}
                </h3>
                <div className="mt-2 flex items-baseline gap-2">
                  <span
                    className="font-display text-2xl tracking-wide text-slate-900"
                  >
                    {formatSGD(product.price)}
                  </span>
                  <span className="text-xs text-slate-500">
                    {product.price_unit}
                  </span>
                </div>
                <div className="mt-4">
                  <AddToCartButton
                    slug={product.slug}
                    optionId={product.options[0].id}
                    image={product.image}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
