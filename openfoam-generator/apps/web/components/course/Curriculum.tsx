"use client";

import Link from "next/link";
import { modules, moduleById } from "@/data/modules";
import { projectById } from "@/projects";
import { useLocalState } from "@/lib/site/hooks";
import { Bullets, CodeBlock, Eq, H2, PageHead, Pill, RefList, levelTone, cx, Callout } from "@/components/site/ui";

export function CurriculumList() {
  const [done] = useLocalState<Record<string, boolean>>("modsDone", {});
  const total = modules.reduce((s, m) => s + m.hours, 0);
  return (
    <div className="fade-in">
      <PageHead
        eyebrow="Curriculum"
        title="Thirteen modules from first principles to research practice"
        sub={`${total} guided hours. Intermediate modules establish the numerics; Advanced and PhD modules build turbulence, multiphase, compressible, FSI and AI competence. Each module links to the projects that put it to work.`}
      />
      <div className="divide-y divide-line border-y border-line">
        {modules.map((m) => (
          <Link key={m.id} href={`/curriculum/${m.id}`} className="group grid gap-4 py-8 sm:grid-cols-[4rem_1fr_9rem]">
            <div className="font-serif text-4xl text-faint group-hover:text-accent">{String(m.n).padStart(2, "0")}</div>
            <div>
              <h2 className="mb-2 text-[1.35rem] leading-snug text-ink group-hover:text-accent">{m.title}</h2>
              <p className="mb-3 max-w-2xl text-[14.5px] leading-relaxed text-mute">{m.blurb}</p>
              <div className="flex flex-wrap gap-1.5">
                {m.projects.map((id) => (
                  <Pill key={id}>{projectById(id)?.code}</Pill>
                ))}
              </div>
            </div>
            <div className="flex items-start gap-2 sm:flex-col sm:items-end">
              <Pill tone={levelTone(m.level) as "accent"}>{m.level}</Pill>
              <span className="text-[12px] text-faint">{m.hours} h</span>
              {done[m.id] && <span className="text-[12px] text-accent">✓ completed</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function ModulePage({ id }: { id: string }) {
  const m = moduleById(id);
  const [done, setDone] = useLocalState<Record<string, boolean>>("modsDone", {});
  if (!m) return <div>Module not found.</div>;
  const idx = modules.findIndex((x) => x.id === id);
  const prev = modules[idx - 1],
    next = modules[idx + 1];
  return (
    <div className="fade-in">
      <Link href="/curriculum" className="mb-8 inline-block text-[13px] text-mute hover:text-accent">
        ← Curriculum
      </Link>
      <PageHead eyebrow={`Module ${String(m.n).padStart(2, "0")} · ${m.level} · ${m.hours} h`} title={m.title} sub={m.blurb} />

      <div className="grid gap-12 lg:grid-cols-[1fr_15rem]">
        <article>
          <div className="mb-10 rounded-2xl border border-line bg-white p-6">
            <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-faint">Learning outcomes</div>
            <Bullets items={m.outcomes} />
          </div>

          {m.lessons.map((l, i) => (
            <section key={i} id={`l${i}`} className="mb-14 scroll-mt-24">
              <div className="mb-1 font-mono text-[12px] text-faint">
                {m.n}.{i + 1}
              </div>
              <h2 className="mb-4 text-[1.6rem] text-ink">{l.title}</h2>
              <div className="prose-body">
                {l.body?.map((b, k) => (
                  <p key={k}>{b}</p>
                ))}
              </div>
              {l.math && (
                <div className="my-5 grid gap-3">
                  {l.math.map((e, k) => (
                    <Eq key={k} label={e.label} tex={e.tex} />
                  ))}
                </div>
              )}
              {l.bullets && <Bullets items={l.bullets} />}
              {l.code && (
                <div className="my-5">
                  <CodeBlock text={l.code.text} title={l.code.title} lang={l.code.lang} />
                </div>
              )}
              {l.note && <Callout>{l.note}</Callout>}
            </section>
          ))}

          <H2>Exercises</H2>
          <ol className="space-y-4">
            {m.exercises.map((e, i) => (
              <li key={i} className="flex gap-4 rounded-xl border border-line bg-white p-4 text-[14.5px] leading-relaxed text-[#2b323c]">
                <span className="font-mono text-[12px] text-accent">E{i + 1}</span>
                {e}
              </li>
            ))}
          </ol>

          <H2>Apply it in the project lab</H2>
          <div className="grid gap-3 sm:grid-cols-2">
            {m.projects.map((pid) => {
              const p = projectById(pid)!;
              return (
                <Link key={pid} href={`/projects/${pid}`} className="rounded-xl border border-line bg-white p-5 transition hover:border-ink/40">
                  <div className="mb-1 font-mono text-[12px] text-faint">{p.code} · {p.solver}</div>
                  <div className="font-serif text-[1.1rem] text-ink">{p.title}</div>
                </Link>
              );
            })}
          </div>

          <H2>References</H2>
          <RefList ids={m.refs} />

          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
            <button
              onClick={() => setDone({ ...done, [m.id]: !done[m.id] })}
              className={cx("rounded-full px-5 py-2.5 text-[13.5px] font-medium transition", done[m.id] ? "bg-accent text-white" : "border border-line bg-white text-ink hover:border-ink")}
            >
              {done[m.id] ? "✓ Completed" : "Mark module complete"}
            </button>
            <div className="flex gap-6 text-[13.5px]">
              {prev && (
                <Link className="text-mute hover:text-accent" href={`/curriculum/${prev.id}`}>
                  ← {prev.n}. {prev.title.split(",")[0].slice(0, 28)}
                </Link>
              )}
              {next && (
                <Link className="text-mute hover:text-accent" href={`/curriculum/${next.id}`}>
                  {next.n}. {next.title.split(",")[0].slice(0, 28)} →
                </Link>
              )}
            </div>
          </div>
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-24 text-[13px]">
            <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-faint">On this page</div>
            <ul className="space-y-2 border-l border-line pl-4">
              {m.lessons.map((l, i) => (
                <li key={i}>
                  <Link href={`/curriculum/${m.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`l${i}`)?.scrollIntoView({ behavior: "smooth" }); }} className="text-mute hover:text-accent">
                    {m.n}.{i + 1} {l.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
