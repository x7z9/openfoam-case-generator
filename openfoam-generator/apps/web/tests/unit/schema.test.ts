/**
 * Import/API trust boundary: lib/domain/project-schema.ts.
 * A hand-edited or hostile JSON file must never reach the compiler half-built.
 */
import { describe, it, expect } from "vitest";
import {
  MAX_IMPORT_BYTES,
  parseProjectSpec,
  parseProjectSpecJSON,
} from "@/lib/domain/project-schema";
import { createEmptyProject } from "@/lib/store/project-store";
import { compileProject } from "@/lib/engine/case-compiler";

const validJSON = () => JSON.stringify(createEmptyProject("cfd"));

const minimal = () => ({
  identity: { id: "p1", name: "Imported", caseId: "CASE-1" },
  family: "cfd",
  softwareProfileId: "foundation-14",
  physics: { steadiness: "transient" },
  materials: { fluids: [], solids: [] },
  boundaries: [],
});

describe("project schema", () => {
  it("round-trips a freshly created project", () => {
    const res = parseProjectSpecJSON(validJSON());
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.spec.identity.caseId).toMatch(/^CASE-/);
      expect(res.spec.outputs.writeFields).toEqual(["U", "p"]);
      // An unfinished draft (no profile yet) must still round-trip.
      expect(res.spec.softwareProfileId).toBe("");
    }
  });

  it("fills sections that were omitted", () => {
    expect(parseProjectSpec({}).ok).toBe(false);

    const ok = parseProjectSpec(minimal());
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.spec.geometry).toBeDefined();
      expect(ok.spec.meshStrategy.generator).toBe("blockMesh");
      expect(ok.spec.numerics).toEqual({});
      expect(ok.spec.validationState.status).toBe("BLOCKED");
      expect(ok.spec.physics.dimension).toBe("3d");
    }
  });

  it("rejects missing required sections and wrong types", () => {
    const cases: unknown[] = [
      {},
      { ...minimal(), family: "quantum" },
      { ...minimal(), materials: undefined },
      { ...minimal(), identity: { id: "x" } },
      { ...minimal(), boundaries: [{ name: "inlet" }] },
      { ...minimal(), materials: { fluids: [{ name: "Air", kinematicViscosity: { id: "nu", value: "NaN" } }], solids: [] } },
      { ...minimal(), physics: { steadiness: "sometimes" } },
      { ...minimal(), computation: { nCores: 0 } },
    ];
    for (const c of cases) expect(parseProjectSpec(c).ok, JSON.stringify(c).slice(0, 80)).toBe(false);
  });

  it("rejects non-finite parameter values", () => {
    const spec = JSON.parse(validJSON());
    spec.geometry.parameters = { L: { id: "L", value: 1e999 } }; // parses to Infinity
    expect(parseProjectSpec(spec).ok).toBe(false);
  });

  it("rejects oversized payloads before parsing", () => {
    const big = "x".repeat(MAX_IMPORT_BYTES + 1);
    const res = parseProjectSpecJSON(`{"pad":"${big}"}`);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain("too large");
  });

  it("rejects malformed JSON without throwing", () => {
    const res = parseProjectSpecJSON("{ nope");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe("Malformed JSON");
  });

  it("does not pollute Object.prototype", () => {
    parseProjectSpecJSON('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}}}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted2).toBeUndefined();
  });

  it("normalized import compiles end-to-end once the profile and numerics are set", () => {
    const res = parseProjectSpec({
      ...minimal(),
      materials: {
        fluids: [{ name: "Water", compressible: false, kinematicViscosity: { id: "nu", value: 1e-6, unit: "m²/s" } }],
        solids: [],
      },
      boundaries: [
        { name: "inlet", type: "patch", geometryRole: "inlet", conditions: {} },
        { name: "outlet", type: "patch", geometryRole: "outlet", conditions: {} },
        { name: "walls", type: "wall", geometryRole: "wall", conditions: {} },
        { name: "frontAndBack", type: "empty", geometryRole: "symmetry", conditions: {} },
      ],
      numerics: {
        deltaT: { id: "dt", value: 0.001 },
        endTime: { id: "end", value: 1 },
        writeInterval: { id: "wi", value: 10 },
      },
      geometry: {
        parameters: {
          cavityLength: { id: "L", value: 0.1 },
          cellsPerSide: { id: "N", value: 20 },
          lidVelocity: { id: "U", value: 1 },
        },
      },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const out = compileProject(res.spec);
    expect(out.canPackage).toBe(true);
    expect(out.files.some((f) => f.path === "CHECKSUMS.sha256")).toBe(false);
    expect(out.files.map((f) => f.path)).toContain("PROJECT_MANIFEST.json");
  });

  it("rejects an imported FEA project without solids at validation stage", () => {
    const res = parseProjectSpec({ ...minimal(), family: "fea", softwareProfileId: "calculix-2.21" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(compileProject(res.spec).canPackage).toBe(false);
  });
});
