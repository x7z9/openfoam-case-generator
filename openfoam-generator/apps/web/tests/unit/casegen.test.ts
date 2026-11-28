import { describe, expect, it } from "vitest";
import { buildZipWithSlug } from "@/lib/engine/packager/zip-builder";
import {
  GEOMETRIES,
  PROFILES,
  blocking,
  buildCase,

  defaultSpec,
  derived,
  setupScript,
  validate,
} from "@/lib/site/casegen";
import type { CaseSpec, GeometryId, ProfileId } from "@/lib/site/casegen";

const geometries = Object.keys(GEOMETRIES) as GeometryId[];
const profiles = Object.keys(PROFILES) as ProfileId[];

const make = (patch: Partial<CaseSpec> = {}): CaseSpec => ({ ...defaultSpec, ...patch });
const content = (spec: CaseSpec, path: string) =>
  buildCase(spec).files.find((file) => file.path === path)?.content ?? "";

/** Patch names declared in a mesh's boundary block, in order. */
const meshPatches = (mesh: string) =>
  mesh
    .slice(mesh.indexOf("boundary"))
    .split("\n")
    .filter((line) => /^ {4}\w+$/.test(line))
    .map((line) => line.trim());

/** Patch entries in a generated field's boundaryField block. */
const fieldPatches = (field: string) =>
  field
    .slice(field.indexOf("boundaryField"))
    .split("\n")
    .filter((line) => /^ {4}\w+$/.test(line))
    .map((line) => line.trim())
    .filter((name) => name !== "boundaryField");

describe("validate", () => {
  it("passes the shipped default spec", () => {
    expect(blocking(defaultSpec)).toBe(0);
  });

  it("blocks non-physical inputs instead of emitting a broken case", () => {
    const broken: Partial<CaseSpec>[] = [
      { L: 0 },
      { L: -0.1 },
      { cells: 0 },
      { cells: Number.NaN },
      { U: Number.NaN },
      { nu: 0 },
      { nu: -1e-4 },
      { deltaT: 0 },
      { deltaT: -0.002 },
      { endTime: 0 },
      { writeInterval: 0 },
      { nCores: 0, parallel: true },
    ];
    for (const patch of broken) expect(blocking(make(patch)), JSON.stringify(patch)).toBeGreaterThan(0);
  });

  it("warns, but does not block, on an unresolved flow", () => {
    const spec = make({ cells: 12, U: 10, nu: 1e-6 });
    const issues = validate(spec);
    expect(issues.some((issue) => issue.severity === "warning")).toBe(true);
    expect(blocking(spec)).toBe(0);
  });

  it("always explains how to fix what it flags", () => {
    for (const patch of [{ L: -1 }, { nu: 0 }, { cells: 3 }]) {
      for (const issue of validate(make(patch))) {
        expect(issue.message.length).toBeGreaterThan(10);
        expect(issue.fix.length).toBeGreaterThan(10);
      }
    }
  });
});

describe("derived", () => {
  it("computes Re, Co, Pe and the step count from the spec", () => {
    const spec = make({ L: 0.1, U: 1, nu: 1e-4, cells: 64, deltaT: 0.002, endTime: 5 });
    const rows = Object.fromEntries(derived(spec).map((row) => [row.label, row.value]));
    expect(rows["Reynolds number Re = U L / ν"]).toBe("1000");
    expect(rows["Cell size Δx"]).toBe("0.001563 m");
    expect(rows["Courant number Co = U Δt / Δx"]).toBe("1.28");
    expect(rows["Time steps"]).toBe("2,500");
  });

  it("reports the shedding period for the cylinder only", () => {
    const labels = (geometry: GeometryId) => derived(make({ geometry, U: 1, L: 0.1 })).map((r) => r.label);
    expect(labels("cylinder-wake").some((label) => label.startsWith("Shedding period"))).toBe(true);
    expect(labels("lid-driven-cavity").some((label) => label.startsWith("Shedding period"))).toBe(false);
  });

  it("degrades gracefully when the inputs are unusable", () => {
    const rows = derived(make({ L: -1 }));
    expect(rows).toHaveLength(1);
    expect(rows[0].value).toBe("–");
  });
});

describe("buildCase", () => {
  it.each(profiles)("%s writes the full case skeleton", (profile) => {
    const paths = buildCase(make({ profile })).files.map((file) => file.path);
    for (const required of [
      "system/blockMeshDict",
      "system/controlDict",
      "system/fvSchemes",
      "system/fvSolution",
      "0/U",
      "0/p",
      "Allrun",
      "Allclean",
      "README.md",
      "PARAMETERS.csv",
      "VALIDATION_REPORT.md",
      "CASE_MANIFEST.json",
    ]) {
      expect(paths, `${profile} missing ${required}`).toContain(required);
    }
  });

  it("uses the constants and functions layout of each distribution", () => {
    const esi = buildCase(make({ profile: "esi-2312" }));
    const foundation = buildCase(make({ profile: "foundation-14" }));
    const esiPaths = esi.files.map((file) => file.path);
    const foundationPaths = foundation.files.map((file) => file.path);

    expect(esiPaths).toContain("constant/transportProperties");
    expect(esiPaths).toContain("constant/turbulenceProperties");
    expect(esiPaths).not.toContain("system/functions");
    expect(content(make({ profile: "esi-2312" }), "system/controlDict")).toContain("application     icoFoam;");

    expect(foundationPaths).toContain("constant/physicalProperties");
    expect(foundationPaths).toContain("constant/momentumTransport");
    expect(foundationPaths).toContain("system/functions");
    expect(content(make({ profile: "foundation-14" }), "system/controlDict")).toContain("application     foamRun;");
  });

  it("only writes decomposeParDict for parallel runs", () => {
    expect(buildCase(make({ parallel: false })).files.map((file) => file.path)).not.toContain("system/decomposeParDict");
    expect(buildCase(make({ parallel: true })).files.map((file) => file.path)).toContain("system/decomposeParDict");
  });

  it("omits optional artefacts when they are switched off", () => {
    const bare = buildCase(make({ residuals: false, probes: false, python: false })).files.map((file) => file.path);
    expect(bare).not.toContain("scripts/postprocess.py");
    expect(content(make({ residuals: false, probes: false }), "system/controlDict")).not.toContain("probes");
  });

  it.each(geometries)("keeps every field patch in the mesh — %s", (geometry) => {
    for (const profile of profiles) {
      const spec = make({ geometry, profile });
      const boundaries = meshPatches(content(spec, "system/blockMeshDict"));
      expect(boundaries.length).toBeGreaterThan(2);
      for (const field of ["0/U", "0/p"]) {
        for (const patch of fieldPatches(content(spec, field))) {
          expect(boundaries, `${geometry}/${profile}: ${field} BC ${patch} has no mesh patch`).toContain(patch);
        }
      }
    }
  });

  it.each(geometries)("balances every dictionary and stays finite — %s", (geometry) => {
    for (const profile of profiles) {
      for (const parallel of [false, true]) {
        for (const file of buildCase(make({ geometry, profile, parallel })).files) {
          expect(file.content, `${file.path} non-finite`).not.toMatch(/NaN|Infinity|undefined/);
          if (!/\.(md|json|csv)$/.test(file.path)) {
            const open = (file.content.match(/\{/g) ?? []).length;
            const close = (file.content.match(/\}/g) ?? []).length;
            expect(open, `${file.path} braces`).toBe(close);
          }
          if (file.path.endsWith(".json")) expect(() => JSON.parse(file.content)).not.toThrow();
        }
      }
    }
  });

  it("records the spec in PARAMETERS.csv and the manifest", () => {
    const spec = make({ name: "Step sweep", L: 0.02, cells: 40 });
    const manifest = JSON.parse(content(spec, "CASE_MANIFEST.json"));
    expect(manifest.name).toBe("Step sweep");
    expect(manifest.files).toContain("system/blockMeshDict");
    expect(manifest.files).not.toContain("CASE_MANIFEST.json");
    expect(content(spec, "PARAMETERS.csv")).toContain("0.02");
  });

  it("strips shell metacharacters out of the case name", () => {
    const hostile = make({ name: 'x"; rm -rf ~; $(id) `id`\nname' });
    const build = buildCase(hostile);
    expect(build.slug).toMatch(/^[a-z0-9-]+$/);
    // The name only reaches humans through the README title, the manifest and the CSV.
    const readme = build.files.find((file) => file.path === "README.md")!.content.split("\n")[0];
    const manifest = JSON.parse(build.files.find((file) => file.path === "CASE_MANIFEST.json")!.content).name;
    const csv = build.files.find((file) => file.path === "PARAMETERS.csv")!.content;
    for (const [where, text] of [["README title", readme], ["manifest name", manifest], ["PARAMETERS.csv", csv]] as const) {
      for (const meta of ["$(", "`", "\"", ";", "{", "}", "|", "<", ">"]) {
        expect(text, `${where} kept ${meta}`).not.toContain(meta);
      }
    }
    // …and never enters the scripts: they are byte-identical to a clean run.
    const clean = buildCase(make({ name: "Clean name" }));
    for (const path of ["Allrun", "Allclean"]) {
      expect(build.files.find((file) => file.path === path)!.content).toBe(
        clean.files.find((file) => file.path === path)!.content,
      );
    }
  });

  it("falls back to a usable slug for a name with no latin characters", () => {
    expect(buildCase(make({ name: "キャビティ" })).slug).toBe("case");
    expect(buildCase(make({ name: "" })).slug).toBe("case");
  });
});

describe("ZIP packing", () => {
  it("nests the case in its slug folder, keeps scripts executable and ships verifiable checksums", async () => {
    const build = buildCase(make({ name: "Zip check", parallel: true }));
    const { zipBytes, errors, fileList, checksums } = await buildZipWithSlug(build.slug, build.files);
    expect(errors).toEqual([]);
    expect(zipBytes.byteLength).toBeGreaterThan(0);
    expect(fileList.every((path) => path.startsWith("zip-check/"))).toBe(true);
    expect(fileList).toContain("zip-check/Allrun");
    expect(fileList).toContain("zip-check/CHECKSUMS.sha256");
    // every emitted file is in the manifest with a 64-character digest, minus the manifest itself
    const summed = Object.keys(checksums).filter((path) => !path.endsWith("CHECKSUMS.sha256"));
    expect(summed).toHaveLength(build.files.length);
    for (const digest of Object.values(checksums)) expect(digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it("rejects paths that would escape the archive folder", async () => {
    const { zipBytes, errors } = await buildZipWithSlug("case", [
      { path: "../../etc/passwd", content: "root:x:0:0" },
      { path: "/absolute/path", content: "x" },
      { path: "con/controlDict", content: "x" },
      { path: "system/blockMeshDict", content: "FoamFile\n" },
    ]);
    expect(errors.length).toBe(3);
    expect(errors.every((error) => error.includes("UNSAFE PATH"))).toBe(true);
    expect(zipBytes.byteLength).toBeGreaterThan(0);
  });
});

describe("setupScript", () => {
  it("writes the case through a quoted heredoc that the name cannot break out of", () => {
    const build = buildCase(make({ name: "Quote' test" }));
    const script = setupScript(build);
    expect(script.startsWith("#!/bin/bash")).toBe(true);
    expect(script).toContain("set -e");
    const marker = script.match(/<<'(\w+)'/)![1];
    // open + close marker for every file, and no stray occurrence inside file content
    expect(script.split(marker).length - 1).toBe(2 * build.files.length);
  });

  it("recreates every generated file", () => {
    const build = buildCase(make({ parallel: true }));
    const script = setupScript(build);
    for (const file of build.files) {
      expect(script).toContain(`cat > "${file.path}" <<'`);
    }
  });
});
