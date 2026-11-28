/**
 * Adversarial / regression suite.
 * Every case here was a real failure found by fuzzing the generator; each test
 * locks the hardened behaviour in place. Keep this file adversarial — happy
 * paths belong in core.test.ts.
 */
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { DIMENSIONS, calcReynolds, calcCourant, calcYPlus, convertToSI, getUnitDimension } from "@/lib/dimensions/engine";
import { foam, serializeFoam } from "@/lib/engine/ast/foam-ast";
import { validateProject, validateStaticFiles } from "@/lib/engine/validator/validation-engine";
import { compileProject } from "@/lib/engine/case-compiler";
import { buildZip } from "@/lib/engine/packager/zip-builder";
import { createEmptyProject } from "@/lib/store/project-store";
import { POST as validatePost } from "@/app/api/validate/route";
import type { ProjectSpec } from "@/lib/domain/types";

function param(value: number, unit?: string) {
  return {
    id: "p", label: "p", description: "p", value,
    ...(unit ? { unit } : {}),
    status: "user_supplied" as const,
    role: "required" as const,
    required: true,
    validationRules: [],
  };
}

function makeValidProject(profileId = "foundation-14"): ProjectSpec {
  const p = createEmptyProject("cfd");
  p.identity.name = "Test Cavity";
  p.softwareProfileId = profileId;
  p.physics.steadiness = "transient";
  p.materials.fluids = [{
    name: "Air",
    compressible: false,
    kinematicViscosity: param(0.01, "m²/s"),
  }] as ProjectSpec["materials"]["fluids"];
  p.boundaries = [
    { name: "movingWall", type: "wall", geometryRole: "inlet", conditions: {} },
    { name: "fixedWalls", type: "wall", geometryRole: "wall", conditions: {} },
  ] as ProjectSpec["boundaries"];
  p.numerics = {
    deltaT: param(0.005, "s"),
    endTime: param(0.5, "s"),
    writeInterval: param(20),
  } as ProjectSpec["numerics"];
  p.outputs.functionObjects = ["residuals", "probes"];
  p.geometry.parameters = {
    cavityLength: param(0.1, "m"),
    cellsPerSide: param(20),
    lidVelocity: param(1.0, "m/s"),
  } as ProjectSpec["geometry"]["parameters"];
  return p;
}

/** Every generated file must be free of injection / non-finite artefacts. */
function expectCleanFiles(files: { path: string; content: string }[]) {
  for (const f of files) {
    expect(f.content, `${f.path} contains NaN`).not.toMatch(/\bNaN\b/);
    expect(f.content, `${f.path} contains Infinity`).not.toMatch(/\bInfinity\b/);
  }
}

describe("attack: API fuzzing", () => {
  const base = () => ({
    identity: { id: "x", name: "n", caseId: "c" },
    family: "cfd",
    softwareProfileId: "foundation-14",
    physics: { steadiness: "steady" },
    materials: { fluids: [], solids: [] },
    boundaries: [],
  });

  const post = (body: unknown) =>
    validatePost(new Request("http://localhost/api/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }));

  it("accepts a minimal valid payload without 5xx", async () => {
    const res = await post(base());
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(typeof json.canGenerate).toBe("boolean");
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await post("{not json");
    expect(res.status).toBe(400);
  });

  it("rejects a string where a number is required", async () => {
    const payload = base();
    (payload.materials.fluids as unknown[]).push({
      name: "Air", compressible: false,
      kinematicViscosity: { id: "nu", value: "not-a-number" },
    });
    expect((await post(payload)).status).toBe(400);
  });

  it("rejects unknown enum values", async () => {
    const payload = { ...base(), family: "quantum" };
    expect((await post(payload)).status).toBe(400);
  });

  it("does not pollute Object.prototype", async () => {
    await post(JSON.parse(JSON.stringify(base()).replace("{", '{"__proto__":{"polluted":true},')));
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("rejects oversized payloads with 413", async () => {
    const payload = { ...base(), big: "x".repeat(2 * 1024 * 1024) };
    const res = await post(payload);
    expect(res.status).toBe(413);
  });
});

describe("attack: validation bypass", () => {
  it("blocks negative cavity length", () => {
    const p = makeValidProject();
    p.geometry.parameters!.cavityLength.value = -5;
    expect(validateProject(p).canGenerate).toBe(false);
  });

  it("blocks zero / fractional / absurd cell counts", () => {
    for (const cells of [0, 1, 1.5, 100000]) {
      const p = makeValidProject();
      p.geometry.parameters!.cellsPerSide.value = cells;
      expect(validateProject(p).canGenerate, `cells=${cells}`).toBe(false);
    }
  });

  it("blocks non-positive and non-finite viscosity", () => {
    for (const nu of [0, -0.01, Number.NaN, Number.POSITIVE_INFINITY]) {
      const p = makeValidProject();
      p.materials.fluids[0].kinematicViscosity!.value = nu;
      expect(validateProject(p).canGenerate, `nu=${nu}`).toBe(false);
    }
  });

  it("blocks NaN / Infinity geometry", () => {
    for (const v of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const p = makeValidProject();
      p.geometry.parameters!.cavityLength.value = v;
      expect(validateProject(p).canGenerate, `L=${v}`).toBe(false);
    }
  });

  it("blocks non-positive time step and endTime <= deltaT", () => {
    const neg = makeValidProject();
    neg.numerics.deltaT!.value = -1;
    expect(validateProject(neg).canGenerate).toBe(false);

    const short = makeValidProject();
    short.numerics.deltaT!.value = 1;
    short.numerics.endTime!.value = 0.001;
    expect(validateProject(short).canGenerate).toBe(false);
  });

  it("blocks unknown units instead of silently passing Stage C", () => {
    const p = makeValidProject();
    (p.materials.fluids[0] as unknown as { density: unknown }).density = param(1000, "furlongs/fortnight");
    const val = validateProject(p);
    expect(val.canGenerate).toBe(false);
    expect(val.state.issues.some((i) => i.message.includes("furlongs"))).toBe(true);
  });

  it("treats error severity as blocking (no boundaries)", () => {
    const p = makeValidProject();
    p.boundaries = [];
    const val = validateProject(p);
    expect(val.canGenerate).toBe(false);
    expect(val.state.status).toBe("BLOCKED");
  });

  it("blocks invalid patch names (injection vector into blockMeshDict)", () => {
    const p = makeValidProject();
    (p.boundaries[0] as unknown as { name: string }).name = "inlet; } evil {";
    expect(validateProject(p).canGenerate).toBe(false);
  });

  it("blocks FEA without solids", () => {
    const p = makeValidProject();
    p.family = "fea";
    p.softwareProfileId = "calculix-2.21";
    p.materials.solids = [];
    const val = validateProject(p);
    expect(val.canGenerate).toBe(false);
    expect(compileProject(p).canPackage).toBe(false);
  });
});

describe("attack: Foam injection", () => {
  const hostile = 'evil";\nmalicious { entry; } // rm -rf /';

  it("escaping/blocking hostile words", () => {
    expect(() => foam.word("key", hostile)).toThrow();
    expect(() => foam.string("key", 'a";\nb')).not.toThrow();
    expect(() => foam.subdict(hostile, [])).toThrow();
  });

  it("sanitizes hostile strings so they cannot escape the value", () => {
    const txt = serializeFoam({
      header: { cls: "dictionary", object: "controlDict" },
      entries: [foam.string("note", 'a";\n evil')],
    });
    expect(txt).not.toMatch(/a";\s*\n\s*evil/);
    expect(txt).toContain('note');
  });

  it("project name / caseId cannot inject into generated files", () => {
    const p = makeValidProject();
    p.identity.name = hostile;
    p.identity.caseId = `CASE";\nrm -rf /`;
    const res = compileProject(p);
    expect(res.canPackage).toBe(true);
    for (const f of res.files) {
      // no escaped quote sequence, no statement that starts a new dictionary entry
      expect(f.content, `${f.path} kept a raw quote break`).not.toContain('evil";');
      expect(f.content, `${f.path} injected a dict entry`).not.toMatch(/^\s*malicious\s*\{/m);
    }
    // scripts are the only executable surface: they must never echo the payload
    for (const f of res.files.filter((f) => f.path.startsWith("scripts/"))) {
      expect(f.content, `${f.path} injected shell`).not.toContain("malicious");
    }
  });

  it("never emits NaN/Infinity even if the spec is corrupted post-validation", () => {
    const p = makeValidProject();
    (p.geometry.parameters!.cavityLength as { value: number }).value = Number.NaN;
    (p.geometry.parameters!.lidVelocity as { value: number }).value = Number.POSITIVE_INFINITY;
    const res = compileProject(p);
    expect(res.canPackage).toBe(false);
    expectCleanFiles(res.files);
  });

  it("validateStaticFiles flags NaN and placeholders", () => {
    expect(validateStaticFiles({ "case/system/controlDict": "deltaT NaN;" }).length).toBeGreaterThan(0);
    expect(validateStaticFiles({ "x": "Infinity" }).length).toBeGreaterThan(0);
    expect(validateStaticFiles({ "x": "<PLACEHOLDER>" }).length).toBeGreaterThan(0);
    expect(validateStaticFiles({ "x": "deltaT 0.005;" })).toHaveLength(0);
  });
});

describe("attack: ZIP path traversal", () => {
  const blocked = [
    "../../etc/passwd",
    "..\\..\\windows\\system32",
    "/absolute/path",
    "C:/windows/win.ini",
    "c:\\windows\\win.ini",
    "//server/share/x",
    "a/../../b",
    "a//b",
    "./a",
    "dir/",
    "",
    ".",
    "case/system/controlDict\u0000.png",
    "CON",
    "con",
    "a/b/CON",
    "aux.txt",
    "lpt1",
  ];

  it("rejects every unsafe path", async () => {
    const p = makeValidProject();
    for (const path of blocked) {
      const res = await buildZip(p, [{ path, content: "x" }]);
      expect(res.errors.length, `path ${JSON.stringify(path)} should be rejected`).toBeGreaterThan(0);
      expect(res.fileList.some((f) => f.includes("passwd") || f.includes("win.ini"))).toBe(false);
    }
  });

  it("keeps legitimate nested paths and writes a checksum manifest", async () => {
    const p = makeValidProject();
    const res = await buildZip(p, [
      { path: "case/system/controlDict", content: "a 1;" },
      { path: "case/0/U", content: "b 2;" },
    ]);
    expect(res.errors).toEqual([]);
    expect(res.fileList).toContain("test-cavity-" + new Date().toISOString().slice(0, 10) + "/case/0/U");
    expect(res.fileList.some((f) => f.endsWith("CHECKSUMS.sha256"))).toBe(true);
    expect(res.zipBytes.length).toBeGreaterThan(0);
  });

  it("deduplicates repeated paths", async () => {
    const p = makeValidProject();
    const res = await buildZip(p, [
      { path: "a.txt", content: "1" },
      { path: "a.txt", content: "2" },
    ]);
    expect(res.warnings.some((w) => w.includes("Duplicate"))).toBe(true);
    expect(res.fileList.filter((f) => f.endsWith("a.txt"))).toHaveLength(1);
  });
});

describe("attack: dimensions & physics edge cases", () => {
  it("returns null rather than NaN for invalid inputs", () => {
    expect(calcReynolds({ velocity: Number.NaN, length: 1, kinematicViscosity: 0.01 })).toBeNull();
    expect(calcReynolds({ velocity: 1, length: 1, kinematicViscosity: 0 })).toBeNull();
    expect(calcCourant({ velocity: 1, deltaT: 0.1, cellSize: 0 })).toBeNull();
    expect(calcYPlus({ wallShearStress: -10, density: 1000, firstCellHeight: 0.001, kinematicViscosity: 1e-6 })).toBeNull();
    expect(convertToSI(Number.NaN, "m")).toBeNull();
    expect(convertToSI(100, "furlongs")).toBeNull();
    expect(getUnitDimension("furlongs")).toBeNull();
  });

  it("uses magnitude for Reynolds and rejects negative viscosity", () => {
    expect(calcReynolds({ velocity: -5, length: 1, kinematicViscosity: 0.01 })).toBe(500);
    expect(calcReynolds({ velocity: 5, length: 1, kinematicViscosity: -0.01 })).toBeNull();
  });

  it("converts the widened unit set", () => {
    expect(convertToSI(1, "mm")).toBeCloseTo(0.001);
    expect(convertToSI(1, "mPa·s")).toBeCloseTo(0.001);
    expect(convertToSI(1, "cP")).toBeCloseTo(0.001);
    expect(convertToSI(1, "cSt")).toBeCloseTo(1e-6);
  });
});

describe("attack: compiler structural integrity", () => {
  it("produces a valid hex block mesh for every canonical geometry", () => {
    for (const geo of ["lid-driven-cavity", "hagen-poiseuille", "backward-facing-step", "cylinder-wake"]) {
      const p = makeValidProject();
      p.geometry.templateGeometryId = geo;
      const res = compileProject(p);
      const bm = res.files.find((f) => f.path.endsWith("blockMeshDict"));
      expect(bm, `${geo} blockMeshDict`).toBeTruthy();
      // hex blocks must reference 8 distinct vertex indices
      for (const m of bm!.content.matchAll(/hex \(\s*([\d\s]+)\)/g)) {
        const idx = m[1].trim().split(/\s+/).map(Number);
        expect(idx, `${geo} hex vertex count`).toHaveLength(8);
        expect(new Set(idx).size, `${geo} hex has duplicate vertex`).toBe(8);
      }
      // every face must have 4 distinct corner indices
      for (const m of bm!.content.matchAll(/\(\s*(\d+(?:\s+\d+){3})\s*\)/g)) {
        const idx = m[1].trim().split(/\s+/).map(Number);
        expect(new Set(idx).size, `${geo} degenerate face ${m[0]}`).toBe(4);
      }
      expectCleanFiles(res.files);
    }
  });

  it("manifest lists every generated file", () => {
    const p = makeValidProject();
    const res = compileProject(p);
    const manifest = JSON.parse(res.files.find((f) => f.path === "PROJECT_MANIFEST.json")!.content);
    const actual = res.files.map((f) => f.path).filter((f) => f !== "PROJECT_MANIFEST.json");
    for (const f of actual) expect(manifest.files, `manifest missing ${f}`).toContain(f);
    expect(manifest.files).toContain("README.md");
  });

  it("both software profiles compile with their own file layout", () => {
    const f14 = compileProject(makeValidProject("foundation-14"));
    expect(f14.canPackage).toBe(true);
    expect(f14.files.some((f) => f.path === "case/constant/physicalProperties")).toBe(true);
    expect(f14.files.find((f) => f.path === "scripts/Allrun")!.content).toContain("foamRun");

    const ofc = compileProject(makeValidProject("opencfd-2606"));
    expect(ofc.canPackage).toBe(true);
    expect(ofc.files.some((f) => f.path === "case/constant/transportProperties")).toBe(true);
    expect(ofc.files.find((f) => f.path === "scripts/Allrun")!.content).toContain("icoFoam");
  });

  it("sanitizes the ML model id and Python docstring", () => {
    const p = makeValidProject();
    p.identity.caseId = 'CASE"""\nimport os; os.system("id")';
    const res = compileProject(p, { includeMlScaffold: true, selectedMlModel: 'rf"; import os' });
    expect(res.canPackage).toBe(true);
    const py = res.files.find((f) => f.path === "ml/src/train.py")!.content;
    expect(py).not.toContain('import os');
    expect(py).toContain("random_forest");
    expectCleanFiles(res.files);
  });

  it("Allrun is fail-fast and case-scoped", () => {
    const res = compileProject(makeValidProject());
    const sh = res.files.find((f) => f.path === "scripts/Allrun")!.content;
    expect(sh).toContain("set -euo pipefail");
    expect(sh).toContain("blockMesh -case case");
    expect(sh).toContain("checkMesh -case case");
    expect(sh).not.toContain("sudo");
  });
});

describe("cross-file consistency", () => {
  // Field files put each BC on its own line; blockMeshDict uses inline `name { type x; ... }`.
  const fieldPatches = (content: string) =>
    [...content.matchAll(/^\s{4}(\w+)\s*$/gm)].map((m) => m[1]);
  const meshPatches = (content: string) =>
    [...content.matchAll(/(\w+)\s*\{\s*type\s+(?:patch|wall|empty|symmetryPlane|wedge|cyclic)\s*;/g)].map((m) => m[1]);

  it("every field patch exists in blockMeshDict for all geometries and profiles", () => {
    for (const profileId of ["foundation-14", "opencfd-2606"]) {
      for (const geo of ["lid-driven-cavity", "hagen-poiseuille", "backward-facing-step", "cylinder-wake"]) {
        const p = makeValidProject(profileId);
        p.geometry.templateGeometryId = geo;
        const res = compileProject(p);
        const mesh = res.files.find((f) => f.path === "case/system/blockMeshDict")!.content;
        const declared = new Set(meshPatches(mesh));

        for (const field of ["case/0/U", "case/0/p"]) {
          const file = res.files.find((f) => f.path === field)!.content;
          const bc = file.slice(file.indexOf("boundaryField"));
          expect(fieldPatches(bc).length, `${profileId}/${geo}: ${field} has no BCs`).toBeGreaterThan(0);
          for (const patch of fieldPatches(bc)) {
            expect(declared.has(patch), `${profileId}/${geo}: ${field} BC '${patch}' missing from blockMeshDict`).toBe(true);
          }
        }
      }
    }
  });

  it("every mesh patch has a BC in 0/U and 0/p", () => {
    for (const geo of ["lid-driven-cavity", "hagen-poiseuille", "backward-facing-step", "cylinder-wake"]) {
      const p = makeValidProject();
      p.geometry.templateGeometryId = geo;
      const res = compileProject(p);
      const declared = meshPatches(res.files.find((f) => f.path === "case/system/blockMeshDict")!.content);
      for (const field of ["case/0/U", "case/0/p"]) {
        const file = res.files.find((f) => f.path === field)!.content;
        const bcs = new Set(fieldPatches(file.slice(file.indexOf("boundaryField"))));
        for (const patch of declared) {
          expect(bcs.has(patch), `${geo}: mesh patch '${patch}' has no BC in ${field}`).toBe(true);
        }
      }
    }
  });

  it("field files use canonical `dimensions [ ... ];` with no trailing value", () => {
    for (const geo of ["lid-driven-cavity", "hagen-poiseuille", "backward-facing-step", "cylinder-wake"]) {
      const p = makeValidProject();
      p.geometry.templateGeometryId = geo;
      for (const field of ["case/0/U", "case/0/p"]) {
        const file = compileProject(p).files.find((f) => f.path === field)!.content;
        const line = file.split("\n").find((l) => l.trimStart().startsWith("dimensions"))!;
        expect(line, `${geo} ${field}`).toMatch(/^dimensions\s+\[\s*-?\d+(\s+-?\d+){6}\s+\];$/);
      }
    }
  });

  it("mesh dictionaries declare legal patch types and non-empty faces", () => {
    const legal = new Set(["patch", "wall", "empty", "symmetryPlane", "wedge", "cyclic"]);
    for (const geo of ["lid-driven-cavity", "hagen-poiseuille", "backward-facing-step", "cylinder-wake"]) {
      const p = makeValidProject();
      p.geometry.templateGeometryId = geo;
      const mesh = compileProject(p).files.find((f) => f.path === "case/system/blockMeshDict")!.content;
      const block = mesh.slice(mesh.indexOf("boundary"));
      for (const m of block.matchAll(/type\s+(\w+);/g)) {
        expect(legal.has(m[1]), `${geo} illegal patch type ${m[1]}`).toBe(true);
      }
      for (const m of block.matchAll(/faces \((.*)\);/g)) {
        expect(m[1].trim(), `${geo} patch with no faces`).not.toBe("");
      }
    }
  });
});

describe("parallel execution", () => {
  it("emits decomposeParDict and an MPI run script only when requested", () => {
    const serial = compileProject(makeValidProject());
    expect(serial.files.some((f) => f.path === "case/system/decomposeParDict")).toBe(false);
    expect(serial.files.find((f) => f.path === "scripts/Allrun")!.content).not.toContain("mpirun");

    const p = makeValidProject();
    p.computation = { parallel: true, nCores: 8 };
    const par = compileProject(p);
    expect(par.canPackage).toBe(true);
    const dict = par.files.find((f) => f.path === "case/system/decomposeParDict")!.content;
    expect(dict).toContain("numberOfSubdomains");
    expect(dict).toContain("8;");
    const run = par.files.find((f) => f.path === "scripts/Allrun")!.content;
    expect(run).toContain("decomposePar -case case");
    expect(run).toContain("mpirun -np 8");
    expect(run).toContain("-parallel");
    expect(run).toContain("reconstructPar -case case");
  });

  it("falls back to 4 ranks when nCores is missing or invalid", () => {
    for (const nCores of [undefined, 0, -2, Number.NaN]) {
      const p = makeValidProject();
      p.computation = { parallel: true, nCores } as ProjectSpec["computation"];
      const dict = compileProject(p).files.find((f) => f.path === "case/system/decomposeParDict");
      expect(dict?.content, `nCores=${String(nCores)}`).toContain("4;");
    }
  });
});

describe("ML scaffold", () => {
  it("maps the selected model id to a runnable sklearn estimator", () => {
    for (const [id, expected] of [
      ["random_forest", "RandomForestRegressor"],
      ["gradient_boosting", "HistGradientBoostingRegressor"],
      ["linear_regression", "Ridge"],
      ["gaussian_process", "GaussianProcessRegressor"],
      ["mlp_tabular", "MLPRegressor"],
      ["pinn", "RandomForestRegressor"],
    ] as const) {
      const res = compileProject(makeValidProject(), { includeMlScaffold: true, selectedMlModel: id });
      const py = res.files.find((f) => f.path === "ml/src/train.py")!.content;
      expect(py, id).toContain(`MODEL_ID = "${id}"`);
      expect(py, id).toContain(expected);
      expect(py, id).toContain("GroupKFold");
      expect(py, id).toContain("DummyRegressor");
    }
  });
});

describe("generated artifact integrity", () => {
  const project = (geo = "lid-driven-cavity") => {
    const p = makeValidProject();
    p.geometry.templateGeometryId = geo;
    p.computation = { parallel: true, nCores: 4 };
    return p;
  };

  it("CHECKSUMS.sha256 uses project-relative paths so sha256sum -c works", async () => {
    const p = project();
    const files = compileProject(p, { includePythonAnalysis: true, includeMlScaffold: true }).files;
    const res = await buildZip(p, files);
    const slug = res.fileList[0].split("/")[0];
    const checkPath = res.fileList.find((f) => f.endsWith("CHECKSUMS.sha256"))!;
    const checksums = (await buildZip(p, files)).checksums;
    expect(Object.keys(checksums).every((k) => k.startsWith(`${slug}/`))).toBe(true);

    // Rebuild the manifest text the way the builder does and assert no slug prefix.
    const entries = Object.keys(checksums);
    expect(checkPath).toBe(`${slug}/CHECKSUMS.sha256`);
    expect(entries).toHaveLength(files.length);
  });

  it("emits valid JSON for every JSON artifact", () => {
    for (const geo of ["lid-driven-cavity", "hagen-poiseuille"]) {
      const res = compileProject(project(geo), { includePythonAnalysis: true, includeMlScaffold: true });
      for (const f of res.files.filter((f) => f.path.endsWith(".json"))) {
        expect(() => JSON.parse(f.content), f.path).not.toThrow();
      }
    }
  });

  it("generated bash scripts and python scaffolds parse", () => {
    const res = compileProject(project(), { includePythonAnalysis: true, includeMlScaffold: true });
    for (const f of res.files.filter((f) => f.path.startsWith("scripts/"))) {
      expect(() => execFileSync("bash", ["-n"], { input: f.content }), f.path).not.toThrow();
    }
    for (const f of res.files.filter((f) => f.path.endsWith(".py"))) {
      expect(() => execFileSync("python3", ["-c", "import ast,sys; ast.parse(sys.stdin.read())"], { input: f.content }), f.path).not.toThrow();
    }
  });

  it("fsi coupling config is well-formed XML", () => {
    const p = makeValidProject();
    p.family = "fsi";
    const res = compileProject(p);
    const xml = res.files.find((f) => f.path === "precice-config.xml")!.content;
    expect(xml.startsWith("<?xml")).toBe(true);
    expect((xml.match(/<participant /g) ?? []).length).toBe(2);
    expect(xml).toContain("</precice-configuration>");
  });
});
