"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cx } from "@/components/site/ui";

const course = [
  { to: "/", label: "Overview", n: "01" },
  { to: "/curriculum", label: "Curriculum", n: "02" },
  { to: "/projects", label: "Project lab", n: "03" },
  { to: "/generator", label: "Case generator", n: "04" },
  { to: "/tools", label: "Open-source toolchain", n: "05" },
  { to: "/handbook", label: "Equation handbook", n: "06" },
  { to: "/calculators", label: "Calculators", n: "07" },
  { to: "/references", label: "References", n: "08" },
];

const studio = [
  { to: "/studio", label: "Generator studio" },
  { to: "/studio/new", label: "New project" },
  { to: "/templates", label: "Templates" },
  { to: "/docs", label: "Documentation" },
  { to: "/settings", label: "Settings" },
];

export default function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);

  const isActive = (to: string) =>
    to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);

  const link = (to: string, label: string, n?: string) => {
    const active = isActive(to);
    return (
      <Link
        key={to}
        href={to}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cx(
          "group flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] transition",
          active ? "bg-ink text-white" : "text-mute hover:bg-[#f1f1ec] hover:text-ink",
        )}
      >
        {n && <span className={cx("font-mono text-[10.5px]", active ? "text-white/50" : "text-faint")}>{n}</span>}
        {label}
      </Link>
    );
  };

  const nav = (
    <div className="flex flex-col gap-6">
      <nav aria-label="Course" className="flex flex-col gap-0.5">
        {course.map((item) => link(item.to, item.label, item.n))}
      </nav>
      <nav aria-label="Generator studio" className="flex flex-col gap-0.5">
        <div className="px-3 pb-1 text-[10.5px] font-medium uppercase tracking-[0.14em] text-faint">Studio</div>
        {studio.map((item) => link(item.to, item.label))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-[13px] focus:text-white"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-[17rem] flex-col overflow-y-auto border-r border-line bg-paper px-6 py-8 lg:flex">
        <Link href="/" className="mb-10 block">
          <div className="font-serif text-[1.35rem] leading-tight text-ink">
            OpenFOAM
            <br />
            Research Masterclass
          </div>
          <div className="mt-2 text-[12px] leading-snug text-faint">CFD · FSI · ML — Master&apos;s &amp; PhD</div>
        </Link>
        {nav}
        <div className="mt-auto pt-10">
          <div className="rounded-xl border border-line bg-white p-4 text-[12px] leading-relaxed text-mute">
            <div className="mb-1 font-medium text-ink">Target version</div>
            OpenFOAM-ESI <span className="font-mono">v2312</span>
            <br />
            (openfoam.com). Core dictionaries cross-checked with the official v2312 tutorials; meshes machine-checked.
          </div>
        </div>
      </aside>

      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-5 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="font-serif text-[1.05rem] text-ink">
          OpenFOAM Masterclass
        </Link>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="rounded-md border border-line px-3 py-1.5 text-[13px] text-ink"
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="border-b border-line bg-paper px-5 py-4 lg:hidden">
          {nav}
        </div>
      )}

      <main id="content" className="lg:pl-[17rem]">
        <div className="mx-auto max-w-[62rem] px-6 pb-32 pt-12 sm:px-10 lg:pt-20">{children}</div>
        <footer className="border-t border-line px-6 py-10 text-center text-[12px] text-faint sm:px-10">
          OpenFOAM® is a registered trademark of OpenCFD Ltd (ESI Group). This course is an independent educational
          resource and is not affiliated with or endorsed by OpenCFD or the OpenFOAM Foundation.
        </footer>
      </main>
    </div>
  );
}
