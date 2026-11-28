"use client";

import { useMemo, useState } from "react";
import { Callout, Card, CodeBlock, Eyebrow, H2, PageHead, Pill, cx } from "@/components/site/ui";
import { download, useLocalState } from "@/lib/site/hooks";
import { buildZipWithSlug } from "@/lib/engine/packager/zip-builder";
import {
  GEOMETRIES,
  PROFILES,
  buildCase,
  canExport,
  defaultSpec,
  derived,
  setupScript,
  validate,
  type CaseSpec,
  type GeometryId,
  type ProfileId,
} from "@/lib/site/casegen";

const PROFILE_IDS: ProfileId[] = ["esi-2312", "foundation-14"];
const GEOMETRY_IDS: GeometryId[] = ["lid-driven-cavity", "planar-channel", "backward-facing-step", "cylinder-wake"];

function Num({
  label,
  unit,
  value,
  onChange,
  int,
  hint,
}: {
  label: string;
  unit?: string;
  value: number;
  onChange: (v: number) => void;
  int?: boolean;
  hint?: string;
}) {
  const [txt, setTxt] = useState(String(value));
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2 text-[13px] text-mute">
        <span>
          {label} {unit && <span className="text-faint">[{unit}]</span>}
        </span>
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={txt}
        onChange={(e) => {
          setTxt(e.target.value);
          const v = parseFloat(e.target.value);
          if (Number.isFinite(v)) onChange(int ? Math.round(v) : v);
        }}
        onBlur={() => setTxt(String(value))}
        className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-right font-mono text-[13px] text-ink outline-none focus:border-accent"
      />
      {hint && <span className="mt-1 block text-[11px] text-faint">{hint}</span>}
    </label>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; sub?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={cx(
            "rounded-xl border px-4 py-3 text-left transition",
            value === o.id ? "border-accent bg-accent-soft" : "border-line bg-white hover:border-ink/30",
          )}
        >
          <div className={cx("text-[13.5px] font-medium", value === o.id ? "text-accent" : "text-ink")}>{o.label}</div>
          {o.sub && <div className="mt-0.5 text-[11.5px] leading-snug text-faint">{o.sub}</div>}
        </button>
      ))}
    </div>
  );
}

const Out = ({ k, v, note, warn }: { k: string; v: string; note?: string; warn?: boolean }) => (
  <div className="border-t border-line py-2 text-[13px]">
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-mute">{k}</span>
      <span className={cx("font-mono", warn ? "text-warm" : "text-ink")}>{v}</span>
    </div>
    {note && <div className={cx("mt-0.5 text-[11px]", warn ? "text-warm" : "text-faint")}>{note}</div>}
  </div>
);

/**
 * Ask the server to build the case (it re-validates everything and writes the ZIP
 * with the hardened packer). If the network is unavailable — static hosting, a
 * dropped connection — fall back to the same packer running in the browser.
 */
class RejectedCase extends Error {}

const STATIC_HOST = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

async function requestZip(spec: CaseSpec, build: ReturnType<typeof buildCase>): Promise<Blob> {
  // A static deployment (GitHub Pages) has no route handlers: pack locally with the
  // same writer instead of requesting an endpoint that cannot exist there.
  if (!STATIC_HOST) {
    try {
      const response = await fetch(`${BASE_PATH}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(spec),
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok) return await response.blob();
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.status === 400 || response.status === 422) {
        throw new RejectedCase(payload.error ?? "The server rejected this case.");
      }
    } catch (error) {
      // A real rejection must surface; anything else (offline, 5xx, timeout) falls
      // back to packing in the browser with the same writer.
      if (error instanceof RejectedCase) throw error;
    }
  }
  const { zipBytes, errors } = await buildZipWithSlug(build.slug, build.files);
  if (errors.length > 0) throw new Error(errors.join("; "));
  return new Blob([zipBytes as unknown as BlobPart], { type: "application/zip" });
}

export default function Generator() {
  const [spec, setSpec] = useLocalState<CaseSpec>("casegen:spec", defaultSpec);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const set = <K extends keyof CaseSpec>(key: K, value: CaseSpec[K]) => setSpec((p) => ({ ...p, [key]: value }));

  const issues = useMemo(() => validate(spec), [spec]);
  const rows = useMemo(() => derived(spec), [spec]);
  const build = useMemo(() => buildCase(spec), [spec]);
  const blocked = !canExport(spec);
  const current = build.files.find((x) => x.path === selected) ?? build.files[0];
  const geo = GEOMETRIES[spec.geometry];
  const profile = PROFILES[spec.profile];
  const fatal = issues.filter((i) => i.severity === "fatal");
  const warns = issues.filter((i) => i.severity === "warning");

  const zip = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await requestZip(spec, build);
      download(`${build.slug}.zip`, blob);
      setMsg({ ok: true, text: `Downloaded ${build.files.length + 1} files with a SHA-256 manifest.` });
    } catch (error) {
      setMsg({
        ok: false,
        text:
          error instanceof Error && error.message
            ? `${error.message} Fix the checks below or use the setup script.`
            : "Packaging failed — use the setup script instead.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fade-in">
      <PageHead
        eyebrow="Case generator"
        title="Describe the case. Get a validated, runnable OpenFOAM project."
        sub="The standalone generator from the OpenFOAM case-generator tool, rebuilt in this course's style. Choose a distribution profile and one of four canonical geometries; static checks A–F run as you type and block the export when something is physically impossible."
      />

      <Callout>
        <b className="font-medium">Generator or project lab?</b> The lab&apos;s eleven projects teach a specific workflow with
        curated physics. This generator is the free-form tool: any of the four canonical geometries, either distribution
        layout, your numbers — for a quick parameter study or a starting point you will edit by hand.
        <br />
        <span className="text-[12.5px] opacity-80">
          Ported from the standalone tool:{" "}
          <a
            className="underline underline-offset-2"
            href="https://github.com/x7z9/openfoam-case-generator"
            target="_blank"
            rel="noreferrer"
          >
            github.com/x7z9/openfoam-case-generator
          </a>
        </span>
      </Callout>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Card className="p-6">
          <h2 className="text-[1.2rem] text-ink">1 · Distribution profile</h2>
          <p className="mb-4 mt-1 text-[12.5px] text-faint">{profile.constants}</p>
          <Segmented
            value={spec.profile}
            onChange={(v) => set("profile", v)}
            options={PROFILE_IDS.map((id) => ({
              id,
              label: PROFILES[id].label,
              sub: `solver ${PROFILES[id].solver} · ${PROFILES[id].post}`,
            }))}
          />

          <h2 className="mt-8 text-[1.2rem] text-ink">2 · Geometry</h2>
          <p className="mb-4 mt-1 text-[12.5px] text-faint">Mesh, patches and boundary conditions are generated together.</p>
          <Segmented
            value={spec.geometry}
            onChange={(v) => set("geometry", v)}
            options={GEOMETRY_IDS.map((id) => ({ id, label: GEOMETRIES[id].label, sub: GEOMETRIES[id].hint }))}
          />

          <h2 className="mt-8 text-[1.2rem] text-ink">3 · Parameters</h2>
          <p className="mb-4 mt-1 text-[12.5px] text-faint">
            {geo.patches} · {geo.lengthLabel.toLowerCase()} sets the whole mesh scale.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-[13px] text-mute">Case name</span>
              <input
                type="text"
                value={spec.name}
                onChange={(e) => set("name", e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-[13px] text-ink outline-none focus:border-accent"
              />
            </label>
            <Num label={geo.lengthLabel} unit="m" value={spec.L} onChange={(v) => set("L", v)} />
            <Num label="Cells across length" value={spec.cells} onChange={(v) => set("cells", v)} int hint="power of two: 32–128" />
            <Num label="Velocity U" unit="m/s" value={spec.U} onChange={(v) => set("U", v)} />
            <Num label="Kinematic viscosity ν" unit="m²/s" value={spec.nu} onChange={(v) => set("nu", v)} hint="air 1.5e-5 · water 1e-6" />
            <Num label="Time step Δt" unit="s" value={spec.deltaT} onChange={(v) => set("deltaT", v)} />
            <Num label="End time" unit="s" value={spec.endTime} onChange={(v) => set("endTime", v)} />
            <Num label="Write interval" unit="steps" value={spec.writeInterval} onChange={(v) => set("writeInterval", v)} int />
            {spec.parallel ? (
              <Num label="Subdomains (cores)" value={spec.nCores} onChange={(v) => set("nCores", v)} int />
            ) : (
              <div />
            )}
          </div>

          <h2 className="mt-8 text-[1.2rem] text-ink">4 · Output options</h2>
          <div className="mt-3 space-y-2 text-[13.5px] text-mute">
            {[
              ["residuals", "Residual history function object"],
              ["probes", "Point probes at the geometry's measuring station"],
              ["python", "Python post-processing scaffold (pandas)"],
              ["parallel", "decomposePar + MPI Allrun (adds system/decomposeParDict)"],
            ].map(([key, label]) => {
              const on = Boolean(spec[key as "residuals" | "probes" | "python" | "parallel"]);
              return (
                <label key={key} className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) => set(key as "residuals" | "probes" | "python" | "parallel", e.target.checked)}
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
          <button
            onClick={() => setSpec(defaultSpec)}
            className="mt-6 rounded-full border border-line bg-white px-4 py-1.5 text-[12.5px] text-mute transition hover:border-ink hover:text-ink"
          >
            Reset to defaults
          </button>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[1.2rem] text-ink">Derived quantities</h2>
              <Pill tone="accent">{profile.label}</Pill>
            </div>
            <p className="mb-3 mt-1 text-[12.5px] text-faint">Recomputed on every keystroke — same formulas as the calculators.</p>
            <div>{rows.map((r) => <Out key={r.label} k={r.label} v={r.value} note={r.note} warn={r.warn} />)}</div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[1.2rem] text-ink">Static checks A–F</h2>
              {blocked ? <Pill tone="warm">blocked</Pill> : <Pill tone="accent">passing</Pill>}
            </div>
            <p className="mb-3 mt-1 text-[12.5px] text-faint">
              {blocked
                ? `${fatal.length} blocking issue${fatal.length === 1 ? "" : "s"} — the export stays disabled.`
                : warns.length
                  ? `Nothing blocking. ${warns.length} warning${warns.length === 1 ? "" : "s"} worth reading.`
                  : "Nothing blocking, no warnings."}
            </p>
            <div className="space-y-2">
              {issues.length === 0 && <p className="text-[13px] text-mute">All six stages passed.</p>}
              {issues.map((i, n) => (
                <div key={`${i.stage}-${n}`} className={cx("rounded-lg border px-3 py-2 text-[12.5px]", i.severity === "fatal" ? "border-warm/25 bg-warm-soft" : "border-line bg-[#fbfbf8]")}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10.5px] text-faint">stage {i.stage}</span>
                    <span className={cx("text-[10.5px] font-medium uppercase tracking-[0.1em]", i.severity === "fatal" ? "text-warm" : "text-accent")}>{i.severity}</span>
                  </div>
                  <div className="mt-1 text-ink">{i.message}</div>
                  <div className="mt-0.5 text-mute">{i.fix}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <H2>Generated case files</H2>
      <p className="-mt-2 mb-5 max-w-2xl text-[14px] leading-relaxed text-mute">
        {build.files.length} files, {build.files.reduce((n, x) => n + x.content.split("\n").length, 0)} lines. Pick a path
        to inspect it; everything is written by deterministic templates, so what you see is exactly what the ZIP contains.
      </p>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <button
          onClick={zip}
          disabled={blocked || busy}
          className="rounded-full bg-ink px-5 py-2 text-[13px] font-medium text-white transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? "Packaging…" : "Download case (.zip)"}
        </button>
        <button
          onClick={() => download(`create_${build.slug}.sh`, setupScript(build))}
          disabled={blocked}
          className="rounded-full border border-line bg-white px-5 py-2 text-[13px] font-medium text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          Download setup script (.sh)
        </button>
        {msg && <span className={cx("text-[12.5px]", msg.ok ? "text-accent" : "text-warm")}>{msg.text}</span>}
      </div>

      {blocked && (
        <Callout tone="warm">
          The export is disabled while a blocking check fails: {fatal.map((f) => f.message).join("; ")}. Fix those fields
          in the panel above — warnings never block a download.
        </Callout>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-[16rem_1fr]">
        <div className="scroll-thin max-h-[26rem] overflow-y-auto rounded-xl border border-line bg-white p-2">
          {build.files.map((file) => (
            <button
              key={file.path}
              onClick={() => setSelected(file.path)}
              className={cx(
                "block w-full truncate rounded-md px-2.5 py-1.5 text-left font-mono text-[11.5px] transition",
                current.path === file.path ? "bg-ink text-white" : "text-mute hover:bg-[#f1f1ec] hover:text-ink",
              )}
            >
              {file.path}
            </button>
          ))}
        </div>
        <CodeBlock text={current.content} title={current.path} maxH="26rem" />
      </div>

      <H2>What the checks cannot tell you</H2>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="prose-body">
          <p>
            A green panel means the specification is self-consistent: finite positive inputs, a plausible Courant number,
            matching patch names, a run long enough to write output. It says nothing about mesh quality, convergence or
            whether your chosen Reynolds number is inside the range of the template.
          </p>
          <p>
            After downloading, run <code>checkMesh</code> and read <code>log.checkMesh</code>: it must end with{" "}
            <em>Mesh OK</em>. Then watch residuals fall by four orders of magnitude, and compare one quantity against a
            benchmark or an analytical limit before trusting the rest.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-white p-5">
          <div className="mb-2 flex items-center gap-2">
            <Eyebrow>This geometry</Eyebrow>
          </div>
          <p className="text-[13.5px] leading-relaxed text-mute">{geo.note}</p>
          <div className="mt-4 border-t border-line pt-3 text-[12px] text-faint">
            Patches: <span className="font-mono text-mute">{geo.patches}</span>
            <br />
            Estimated cells: <span className="font-mono text-mute">{rows.find((r) => r.label === "Approximate cells")?.value ?? "–"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
