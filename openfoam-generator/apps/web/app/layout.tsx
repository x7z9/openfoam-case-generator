import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://openfoam-case-generator.vercel.app"),
  verification: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION }
    : undefined,
  title: {
    default: "OpenFOAM Research Project Generator",
    template: "%s | OpenFOAM Generator",
  },
  description:
    "Build a reproducible, version-specific OpenFOAM simulation project. Configure physics, generate files, inspect validation checks, and run in your installed solver environment. CFD, FEA, FSI, and ML workflows.",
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
  authors: [{ name: "OpenFOAM Research Project Generator" }],
  creator: "OpenFOAM Research Project Generator",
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
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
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
      <body className="min-h-screen bg-background antialiased">
        {children}
      </body>
    </html>
  );
}
