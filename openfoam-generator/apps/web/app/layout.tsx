import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * GitHub Pages cannot send headers, so the static export carries the same policy in a
 * <meta> tag (frame-ancestors and X-Frame-Options have no meta equivalent; Pages users
 * who need clickjacking protection must front the site with a proxy or use a custom
 * domain on a host that sets headers).
 */
const staticCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://openfoam-case-generator.vercel.app"),
  verification: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION }
    : undefined,
  title: {
    default: "OpenFOAM Research Masterclass — CFD · FSI · ML",
    template: "%s | OpenFOAM Research Masterclass",
  },
  description:
    "A structured, reference-backed OpenFOAM course for Master's and PhD level: theory, eleven runnable projects with parametric case generation, an open-source toolchain, FSI and scientific ML — plus a free-form case generator.",
  keywords: [
    "OpenFOAM",
    "CFD",
    "FEA",
    "FSI",
    "computational fluid dynamics",
    "finite element analysis",
    "fluid structure interaction",
    "simulation",
    "OpenFOAM project generator",
    "research simulation",
    "PhD CFD",
    "scientific computing",
    "RANS",
    "turbulence",
    "OpenCFD",
    "OpenFOAM Foundation",
    "preCICE",
    "CalculiX",
  ],
  authors: [{ name: "OpenFOAM Research Masterclass" }],
  creator: "OpenFOAM Research Masterclass",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://openfoam-case-generator.vercel.app",
    title: "OpenFOAM Research Project Generator",
    description:
      "Deterministic, research-grade simulation project generator for CFD, FEA, FSI, and scientific ML. No AI, no cloud solver. Version-specific OpenFOAM templates.",
    siteName: "OpenFOAM Research Project Generator",
  },
  twitter: {
    card: "summary_large_image",
    title: "OpenFOAM Research Project Generator",
    description:
      "Build reproducible OpenFOAM simulation projects. Version-specific templates, physics validation, ZIP download.",
    creator: "@openfoam_gen",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: `${basePath}/icons/icon-192.png`,
    apple: `${basePath}/icons/apple-touch-icon.png`,
  },
  manifest: `${basePath}/manifest.webmanifest`,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1e3d" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {isStaticExport && <meta httpEquiv="Content-Security-Policy" content={staticCsp} />}
        {isStaticExport && <meta name="referrer" content="strict-origin-when-cross-origin" />}
        {/* App Router loads these for every route; the rule targets the Pages Router
            pattern of per-page <link> tags in pages/_document. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;450;500;600&family=JetBrains+Mono:wght@400;500&display=swap"
        />
      </head>
      <body className="min-h-screen bg-paper text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
