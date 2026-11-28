"use client";

import Link from "next/link";
import { projects } from "@/projects";
import { modules } from "@/data/modules";
import { references } from "@/data/references";
import { tools } from "@/data/tools";
import { Callout, Eyebrow, Pill, levelTone } from "@/components/site/ui";

export default function Home() {
  const stats = [
    { n: modules.length, l: "Structured modules" },
    { n: projects.length, l: "Run-ready projects" },
    { n: references.length, l: "Verified references" },
    { n: tools.length, l: "Open-source tools" },
  ];
  return (
    <div className="fade-in">
      <section className="max-w-3xl">
        <Eyebrow>Master&apos;s · PhD · Research-laboratory level</Eyebrow>
        <h1 className="text-[2.8rem] leading-[1.05] text-ink sm:text-[4rem]">
          Computational fluid dynamics,
          <br />
          <span className="text-accent">fluid–structure interaction</span> and machine learning with OpenFOAM.
        </h1>
        <p className="mt-7 max-w-2xl text-[1.1rem] leading-relaxed text-mute">
          A calm, rigorous course: governing equations to industrial workflows. Every project generates a complete, parameter-driven OpenFOAM case — mesh, boundary conditions, schemes, run scripts and post-processing — that you can download as a ZIP and run.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/projects" className="rounded-full bg-ink px-6 py-3 text-[14px] font-medium text-white transition hover:bg-accent">
            Open the project lab →
          </Link>
          <Link href="/curriculum" className="rounded-full border border-line bg-white px-6 py-3 text-[14px] font-medium text-ink transition hover:border-ink">
            Browse the curriculum
          </Link>
        </div>
      </section>

      <section className="mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.l} className="bg-white px-6 py-7">
            <div className="font-serif text-4xl text-ink">{s.n}</div>
            <div className="mt-1 text-[13px] text-mute">{s.l}</div>
          </div>
        ))}
      </section>

      <section className="mt-24">
        <Eyebrow>How the course works</Eyebrow>
        <div className="grid gap-10 sm:grid-cols-3">
          {[
            ["Learn", "13 modules, each with derivations, OpenFOAM implementation excerpts, exercises and primary references — from finite volumes to neural operators."],
            ["Configure", "Enter physical and numerical parameters. Derived quantities (Re, y⁺, Δt, cell counts, growth ratios) update instantly with warnings when a choice is unsafe."],
            ["Generate & run", "Download the full case: blockMeshDict, fields, fvSchemes/fvSolution, function objects, Allrun/Allclean and Python post-processing, plus an STL where relevant."],
          ].map(([t, d], i) => (
            <div key={t}>
              <div className="mb-3 font-mono text-[12px] text-faint">0{i + 1}</div>
              <h3 className="mb-2 text-xl text-ink">{t}</h3>
              <p className="text-[14.5px] leading-relaxed text-mute">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-24">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <Eyebrow>Project lab</Eyebrow>
            <h2 className="text-3xl text-ink">Eleven industry-relevant projects</h2>
          </div>
          <Link href="/projects" className="hidden text-[13px] text-accent hover:underline sm:block">
            All projects →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className="group rounded-2xl border border-line bg-white p-6 transition hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-[0_12px_30px_-18px_rgba(18,22,28,.35)]">
              <div className="mb-3 flex items-center gap-2">
                <span className="font-mono text-[12px] text-faint">{p.code}</span>
                <Pill tone={levelTone(p.level) as "accent"}>{p.level}</Pill>
                <Pill>{p.category}</Pill>
              </div>
              <h3 className="mb-1.5 font-serif text-[1.2rem] leading-snug text-ink group-hover:text-accent">{p.title}</h3>
              <p className="text-[13.5px] leading-relaxed text-mute">{p.subtitle}</p>
              <div className="mt-4 font-mono text-[11.5px] text-faint">{p.solver}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-24 grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Eyebrow>Learning path</Eyebrow>
          <ol className="divide-y divide-line border-y border-line">
            {modules.map((m) => (
              <li key={m.id}>
                <Link href={`/curriculum/${m.id}`} className="flex items-baseline gap-5 py-3.5 transition hover:text-accent">
                  <span className="w-6 font-mono text-[12px] text-faint">{String(m.n).padStart(2, "0")}</span>
                  <span className="flex-1 text-[15px] text-ink">{m.title}</span>
                  <span className="hidden text-[12px] text-faint sm:block">{m.hours} h</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
        <div className="lg:col-span-2">
          <Eyebrow>Run-readiness</Eyebrow>
          <Callout>
            <p className="mb-2 font-medium">Built for OpenFOAM-ESI v2312.</p>
            <p className="mb-2">Core dictionaries were cross-checked line-by-line against the official v2312 tutorials (damBreak, pitzDaily, BenardCells/hotRoom, forwardStep, periodicPlaneChannel). Dynamic-mesh, snappyHexMesh and LES scheme files follow the standard tutorial patterns. Every blockMesh topology was machine-checked: hex handedness, shared-face cell counts, matched edge gradings, patch coverage, and cell positivity / aspect ratio / angles on the curved meshes.</p>
            <p>
              Always start with <code className="inline">./Allrun</code> and read <code className="inline">log.checkMesh</code>. Where a utility changed between releases (e.g. <code className="inline">surfaceFeatureExtract</code> vs <code className="inline">surfaceFeatures</code>), the scripts detect and adapt.
            </p>
          </Callout>
        </div>
      </section>
    </div>
  );
}
