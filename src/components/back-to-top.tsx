"use client";

import { useEffect, useState } from "react";
import { INSTAGRAM_URL } from "@/lib/site";

/** Scroll distance (px) before the back-to-top button appears. */
const SHOW_AFTER_PX = 600;

/**
 * Floating action pair, mounted once in the root layout so it works on
 * every route: an always-visible Instagram button, with the "back to top"
 * button sliding in beside it (far corner) after scrolling. Sits above the
 * page but below the cart drawer (z-[60]) and clear of header/footer CTAs.
 * No page has a sticky bottom CTA, so bottom-5/6 never covers one.
 */
export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SHOW_AFTER_PX);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <div
      className={`fixed bottom-5 right-5 z-40 flex items-center transition-all duration-300 motion-reduce:transition-none sm:bottom-6 sm:right-6 ${
        visible ? "gap-3" : "gap-0"
      }`}
    >
      <a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Press N Peel on Instagram"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-lg shadow-black/40 transition-transform duration-300 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 motion-reduce:transition-none"
        style={{
          background:
            "linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)",
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      </a>
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Back to top"
        aria-hidden={!visible}
        tabIndex={visible ? 0 : -1}
        className={`flex h-11 items-center justify-center overflow-hidden rounded-full border bg-[#FFD60A] text-slate-950 shadow-lg shadow-black/40 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#FACC15] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 motion-reduce:transition-none ${
          visible
            ? "w-11 translate-y-0 border-[#FFD60A]/40 opacity-100"
            : "pointer-events-none w-0 translate-y-3 border-transparent opacity-0"
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5 shrink-0"
          aria-hidden="true"
        >
          <path d="M12 19V5" />
          <path d="m5 12 7-7 7 7" />
        </svg>
      </button>
    </div>
  );
}
