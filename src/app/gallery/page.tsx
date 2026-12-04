import Link from "next/link";
import CategoryShowcase from "@/components/category-showcase";
import WorkGallery from "@/components/work-gallery";
import VideoGallery from "@/components/video-gallery";
import NfcSection from "@/components/nfc-section";
import { workGroups } from "@/lib/work";
import { videoGroups } from "@/lib/videos";

export const metadata = {
  title: "Our Work | Press N Peel",
  description:
    "Recent jobs from the Press N Peel shop — stickers, labels, printable vinyl and NFC keychains, all printed and cut to order. Tap any photo to start an order.",
};

const BRONZE = "#FFD60A";

export default function GalleryPage() {
  return (
    <>
      {/* Page header */}
      <div className="mx-auto max-w-7xl px-6 pb-4 pt-16">
        <div className="text-center">
          <span className="mb-3 inline-block rounded-full border border-[#FFD60A]/40 bg-[#FFD60A]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[#FACC15]">
            Our Work
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Fresh Off the Press
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400">
            Recent jobs from the shop — stickers, labels, printable vinyl and
            NFC keychains, all printed and cut to order. Tap any photo to
            start an order.
          </p>
        </div>
      </div>

      {/* Shop by category — real recent work, click a photo to order */}
      <CategoryShowcase />

      {/* Recent jobs — the full work gallery */}
      <section className="border-t border-slate-800/60 bg-slate-950 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Recent Jobs
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-400">
              A selection of recent stickers, labels, coasters, keychains, and
              materials — all printed and cut to order.
            </p>
          </div>
          <WorkGallery groups={workGroups} />
        </div>
      </section>

      {/* Videos — print & cut in action */}
      <section className="border-t border-slate-800/60 bg-slate-950 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-12 text-center">
            <span className="mb-3 inline-block rounded-full border border-[#FFD60A]/40 bg-[#FFD60A]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[#FACC15]">
              Videos
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Print &amp; Cut in Action
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-400">
              Short clips from the shop — printing, cutting, materials, and NFC
              keychains.
            </p>
          </div>
          <VideoGallery groups={videoGroups} />
        </div>
      </section>

      {/* NFC keychains spotlight */}
      <NfcSection />

      {/* CTA banner */}
      <section className="border-t border-slate-800/60 bg-slate-950 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Ready to Order?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-slate-400">
            Tell us what you need — shape, material, quantity, and your design.
            We&apos;ll turn it around.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/order"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-8 py-3.5 text-base font-semibold text-slate-950 shadow-lg transition-transform hover:scale-[1.03] sm:w-auto"
              style={{ backgroundColor: BRONZE }}
            >
              Upload Your Design
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
