import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * GitHub Pages serves files only: no Node process, therefore no route handlers.
 * `STATIC_EXPORT=1` produces a fully static `out/` tree (the generator then packs
 * cases in the browser with the same packer the API uses). The default build keeps
 * the API for Vercel and any container host.
 */
const isStaticExport = process.env.STATIC_EXPORT === "1";
/** Project sites live under /<repo>; user sites and custom domains set this empty. */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Dev needs 'unsafe-eval' (React refresh) and must allow being framed by the
// local preview host. Production ships the strict policy.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' ${isDev ? "'unsafe-eval' " : ""}'unsafe-inline'`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  `frame-ancestors ${isDev ? "'self' https://*.e2b.app" : "'none'"}`,
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  ...(isStaticExport ? { output: "export" as const } : {}),
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  // GitHub Pages resolves /section to /section/index.html only with trailing slashes.
  ...(isStaticExport ? { trailingSlash: true } : {}),
  images: { unoptimized: isStaticExport },

  reactStrictMode: true,
  poweredByHeader: false,

  // Security headers (ignored by a static export — see STATIC_HOSTING notes in README)
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          ...(isDev ? [] : [{ key: "X-Frame-Options", value: "DENY" }]),
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "off",
          },
          ...(isDev
            ? []
            : [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]),
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
        ],
      },
      {
        // The generated case files are never served from this origin.
        source: "/api/(.*)",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
