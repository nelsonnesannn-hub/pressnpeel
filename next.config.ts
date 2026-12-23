import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        // Permanent redirect: www.pressnpeel.sg → https://pressnpeel.sg (apex).
        // The www domain stays attached to the Vercel project; this only
        // canonicalises the hostname.
        source: "/:path*",
        has: [{ type: "host", value: "www.pressnpeel.sg" }],
        destination: "https://pressnpeel.sg/:path*",
        statusCode: 301,
      },
      {
        // NFC is the only keychain product for now (18 Dec 2026), so the
        // keychains category goes straight to the NFC product page instead
        // of the old category + order-form page. Temporary redirect: remove
        // when other keychain products launch.
        source: "/products/keychains",
        destination: "/products/nfc-keychains",
        permanent: false,
      },
      {
        // Hand-typed guesses (23 Dec 2026 final test): no page links to
        // these, but send people somewhere useful instead of a 404.
        source: "/faq",
        destination: "/contact",
        permanent: false,
      },
      {
        source: "/work",
        destination: "/gallery",
        permanent: false,
      },
      {
        source: "/cart",
        destination: "/order",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
