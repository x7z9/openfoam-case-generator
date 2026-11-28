"use client";

import { useMemo, useState } from "react";
import { references } from "@/data/references";
import { tools, type Tool } from "@/data/tools";
import { PageHead, Pill, cx, Callout } from "@/components/site/ui";

export function ToolsPage() {
  const stages = Array.from(new Set(tools.map((t) => t.stage))) as Tool["stage"][];
  return (
    <div className="fade-in">
      <PageHead
        eyebrow="Open-source toolchain"
        title="From CAD to publication-quality figures, without a licence server"
        sub="Every stage of the pipeline has a mature open-source option. Pick one per stage; the projects use the highlighted defaults."
      />
      <Callout>
        <b>Reference pipeline used in this course:</b> FreeCAD / Blender (STL) → blockMesh / snappyHexMesh (or Gmsh) → OpenFOAM v2312 → ParaView + Python (NumPy/SciPy/Matplotlib) → PyTorch/scikit-learn for ML. FSI beyond rigid bodies: OpenFOAM + preCICE + CalculiX/FEniCS.
      </Callout>
      {stages.map((s) => (
        <section key={s} className="mt-14">
          <h2 className="mb-5 text-2xl text-ink">{s}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {tools
              .filter((t) => t.stage === s)
              .map((t) => (
                <a key={t.name} href={t.url} target="_blank" rel="noreferrer" className="group rounded-2xl border border-line bg-white p-5 transition hover:border-ink/40">
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <h3 className="font-serif text-[1.1rem] text-ink group-hover:text-accent">{t.name}</h3>
                    <Pill>{t.license}</Pill>
                  </div>
                  <div className="mb-2 text-[13px] text-faint">{t.what}</div>
                  <p className="text-[13.5px] leading-relaxed text-mute">{t.use}</p>
                </a>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function ReferencesPage() {
  const tags = useMemo(() => ["All", ...Array.from(new Set(references.map((r) => r.tag)))], []);
  const [tag, setTag] = useState("All");
  const [q, setQ] = useState("");
  const list = references
    .filter((r) => (tag === "All" || r.tag === tag) && (q === "" || (r.authors + r.title + r.venue + r.year).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => a.authors.localeCompare(b.authors));
  return (
    <div className="fade-in">
      <PageHead eyebrow="References" title="Primary sources behind every equation and benchmark" sub="Textbooks, foundational numerics, turbulence, validation data, FSI and machine-learning literature. DOIs resolve to the publisher record." />
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search author, title, year…" className="w-full rounded-full border border-line bg-white px-5 py-2.5 text-[14px] outline-none focus:border-accent sm:w-80" />
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <button key={t} onClick={() => setTag(t)} className={cx("rounded-full px-3.5 py-1.5 text-[12.5px] transition", tag === t ? "bg-ink text-white" : "border border-line bg-white text-mute hover:text-ink")}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-4 text-[12.5px] text-faint">{list.length} entries</div>
      <ul className="divide-y divide-line border-y border-line">
        {list.map((r) => (
          <li key={r.id} className="grid gap-2 py-5 sm:grid-cols-[1fr_7rem]">
            <div className="text-[14.5px] leading-relaxed text-[#2b323c]">
              <span className="text-ink">{r.authors}</span> ({r.year}). <span className="font-medium text-ink">{r.title}.</span> <span className="text-mute">{r.venue}.</span>{" "}
              {r.doi && (
                <a className="text-accent hover:underline" target="_blank" rel="noreferrer" href={`https://doi.org/${r.doi}`}>
                  doi:{r.doi}
                </a>
              )}
              {!r.doi && r.url && (
                <a className="text-accent hover:underline" target="_blank" rel="noreferrer" href={r.url}>
                  {r.url}
                </a>
              )}
            </div>
            <div className="sm:text-right">
              <Pill>{r.tag}</Pill>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
