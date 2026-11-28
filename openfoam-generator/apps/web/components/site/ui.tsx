"use client";

import { useMemo, useState, type ReactNode } from "react";
import katex from "katex";
import { refById } from "@/data/references";

export const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(" ");

export function Tex({ tex, block }: { tex: string; block?: boolean }) {
  const html = useMemo(() => katex.renderToString(tex, { displayMode: !!block, throwOnError: false, strict: "ignore" }), [tex, block]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Eq({ label, tex }: { label?: string; tex: string }) {
  return (
    <div className="rounded-xl border border-line bg-white px-5 py-3">
      {label && <div className="mb-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-faint">{label}</div>}
      <div className="overflow-x-auto scroll-thin">
        <Tex tex={tex} block />
      </div>
    </div>
  );
}

export function Copy({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setOk(true);
        setTimeout(() => setOk(false), 1400);
      }}
      className={cx("rounded-md border border-white/15 px-2 py-1 text-[11px] font-medium text-white/70 transition hover:bg-white/10 hover:text-white", className)}
    >
      {ok ? "Copied ✓" : label}
    </button>
  );
}

export function CodeBlock({ text, title, lang, maxH = "28rem" }: { text: string; title?: string; lang?: string; maxH?: string }) {
  const lines = text.split("\n");
  return (
    <div className="overflow-hidden rounded-xl border border-black/10 bg-code">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <div className="truncate font-mono text-[12px] text-white/60">{title ?? lang ?? "code"}</div>
        <Copy text={text} />
      </div>
      <pre className="scroll-thin overflow-auto px-4 py-3 font-mono text-[12.5px] leading-[1.6] text-[#d7dde6]" style={{ maxHeight: maxH }}>
        <code>
          {lines.map((l, i) => {
            const c = /^\s*(\/\/|#(?!include|!)|\/\*)/.test(l) ? "#7d8a9c" : /^\s*#(include|!)/.test(l) ? "#e6b673" : undefined;
            return (
              <div key={i} style={c ? { color: c } : undefined}>
                {l || " "}
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-accent">{children}</div>;
}

export function PageHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: ReactNode }) {
  return (
    <header className="fade-in mb-12 max-w-3xl">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="text-[2.4rem] leading-[1.1] text-ink sm:text-5xl">{title}</h1>
      {sub && <p className="mt-5 text-[1.05rem] leading-relaxed text-mute">{sub}</p>}
    </header>
  );
}

export function H2({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="mb-5 mt-14 scroll-mt-24 text-[1.65rem] text-ink">
      {children}
    </h2>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" | "warm" | "dark" }) {
  const t = {
    neutral: "bg-[#f1f1ec] text-mute",
    accent: "bg-accent-soft text-accent",
    warm: "bg-warm-soft text-warm",
    dark: "bg-ink text-white",
  }[tone];
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium", t)}>{children}</span>;
}

export const levelTone = (l: string) => (l === "PhD" ? "warm" : l === "Advanced" ? "accent" : "neutral");

export function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="prose-body">
      {items.map((b, i) => (
        <li key={i}>{b}</li>
      ))}
    </ul>
  );
}

export function RefList({ ids }: { ids: string[] }) {
  const refs = ids.map(refById).filter(Boolean);
  return (
    <ol className="space-y-3 text-[13.5px] leading-relaxed text-mute">
      {refs.map((r) => (
        <li key={r!.id} className="flex gap-3">
          <span className="mt-0.5 font-mono text-[11px] text-faint">[{r!.id}]</span>
          <span>
            {r!.authors} ({r!.year}). <em className="text-ink/80 not-italic font-medium">{r!.title}</em>. {r!.venue}.{" "}
            {r!.doi && (
              <a className="text-accent underline-offset-2 hover:underline" href={`https://doi.org/${r!.doi}`} target="_blank" rel="noreferrer">
                doi:{r!.doi}
              </a>
            )}
            {!r!.doi && r!.url && (
              <a className="text-accent underline-offset-2 hover:underline" href={r!.url} target="_blank" rel="noreferrer">
                link
              </a>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-2xl border border-line bg-white", className)}>{children}</div>;
}

export function Callout({ children, tone = "accent" }: { children: ReactNode; tone?: "accent" | "warm" }) {
  return (
    <div className={cx("rounded-xl border px-5 py-4 text-[14px] leading-relaxed", tone === "accent" ? "border-accent/20 bg-accent-soft text-[#0b4a4f]" : "border-warm/20 bg-warm-soft text-[#8a3f1f]")}>
      {children}
    </div>
  );
}
