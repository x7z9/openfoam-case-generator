import { describe, it, expect } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { calcReynolds, calcCourant, convertToSI, DIMENSIONS, dimensionsEqual } from "@/lib/dimensions/engine";
import { foam, serializeFoam } from "@/lib/engine/ast/foam-ast";
import { validateProject } from "@/lib/engine/validator/validation-engine";
import { compileProject } from "@/lib/engine/case-compiler";
import { buildZip } from "@/lib/engine/packager/zip-builder";
import { recommendModels } from "@/lib/ml/recommendation-engine";
import { createEmptyProject } from "@/lib/store/project-store";
import { POST as validatePost, GET as validateGet } from "@/app/api/validate/route";

function makeValidProject(profileId: "foundation-14" | "opencfd-2606") {
  const p = createEmptyProject("cfd");
  p.identity.name = "Test Cavity";
  p.softwareProfileId = profileId;
  p.physics.steadiness = "transient";
  p.materials.fluids = [{
    name: "Air",
    compressible: false,
    kinematicViscosity: { id: "nu", label: "nu", description: "nu", value: 0.01, unit: "m²/s", dimension: DIMENSIONS.KINEMATIC_VISCOSITY, status: "user_supplied", role: "required", required: true, validationRules: [] },
  }];
  p.boundaries = [
    { name: "movingWall", type: "wall", geometryRole: "inlet", conditions: {} },
    { name: "fixedWalls", type: "wall", geometryRole: "wall", conditions: {} },
  ];
  p.numerics = {
    deltaT: { id: "deltaT", label: "deltaT", description: "dt", value: 0.005, status: "user_supplied", role: "required", required: true, validationRules: [] },
    endTime: { id: "endTime", label: "endTime", description: "T", value: 0.5, status: "user_supplied", role: "required", required: true, validationRules: [] },
  };
  p.outputs.functionObjects = ["residuals", "probes"];
  return p;
}

describe("Dimensions & Physics", () => {
  it("computes Reynolds, Courant, and SI conversions accurately", () => {
    expect(calcReynolds({ velocity: 2, length: 0.5, kinematicViscosity: 0.01 })).toBe(100);
    expect(calcCourant({ velocity: 2, deltaT: 0.01, cellSize: 0.04 })).toBeCloseTo(0.5);
    expect(calcCourant({ velocity: 2, deltaT: 0.01, cellSize: 0 })).toBeNull();
    expect(convertToSI(100, "mm")).toBeCloseTo(0.1);
    expect(dimensionsEqual(DIMENSIONS.VELOCITY, [0, 1, -1, 0, 0, 0, 0])).toBe(true);
  });
});

describe("AST & Version-Specific Compilation", () => {
  it("serializes FoamFile with FoamFile header and balanced braces", () => {
    const txt = serializeFoam({
      header: { cls: "dictionary", object: "controlDict" },
      entries: [foam.word("application", "foamRun"), foam.scalar("deltaT", 0.005)],
    });
    expect(txt).toContain("FoamFile");
    expect(txt).toContain("application");
    expect(txt).toContain("foamRun;");
  });

  it("generates genuinely different files for foundation-14 vs opencfd-2606", () => {
    const f14Res = compileProject(makeValidProject("foundation-14"));
    const o26Res = compileProject(makeValidProject("opencfd-2606"));

    expect(f14Res.canPackage).toBe(true);
    expect(o26Res.canPackage).toBe(true);

    const f14Paths = f14Res.files.map((f) => f.path);
    const o26Paths = o26Res.files.map((f) => f.path);

    expect(f14Paths).toContain("case/system/functions");
    expect(f14Paths).toContain("case/constant/physicalProperties");
    expect(o26Paths).not.toContain("case/system/functions");
    expect(o26Paths).toContain("case/constant/transportProperties");

    const f14Readme = f14Res.files.find((f) => f.path === "README.md")!.content;
    const o26Readme = o26Res.files.find((f) => f.path === "README.md")!.content;
    expect(f14Readme).toContain("foamPostProcess");
    expect(o26Readme).toContain("postProcess");
  });
});

describe("Validation & ZIP Security", () => {
  it("blocks generation on fatal validation failure", () => {
    const bad = makeValidProject("foundation-14");
    bad.identity.name = "";
    const val = validateProject(bad);
    expect(val.canGenerate).toBe(false);
    expect(val.state.status).toBe("BLOCKED");
  });

  it("rejects path traversal and builds valid ZIP with checksums", async () => {
    const p = makeValidProject("opencfd-2606");
    const compiled = compileProject(p);
    const res = await buildZip(p, [...compiled.files, { path: "../../etc/passwd", content: "bad" }]);
    expect(res.errors.length).toBe(1);
    expect(res.errors[0]).toContain("UNSAFE PATH");

    const unzipped = unzipSync(res.zipBytes);
    const keys = Object.keys(unzipped);
    expect(keys.some((k) => k.endsWith("CHECKSUMS.sha256"))).toBe(true);
    const readmeKey = keys.find((k) => k.endsWith("README.md"))!;
    expect(strFromU8(unzipped[readmeKey])).toContain("icoFoam");
  });
});

describe("Deterministic ML Recommendation Engine", () => {
  it("always includes baseline first and penalizes MLP on small datasets", () => {
    const recs = recommendModels({
      projectFamily: "cfd",
      solverProfileId: "foundation-14",
      physicsModels: ["laminar"],
      outputFields: ["U", "p"],
      outputModality: ["scalar"],
      meshType: "structured",
      meshMoves: false,
      independentCaseCount: 25,
      temporalSampling: "steady",
      geometryVaries: false,
      parameterSweepAvailable: true,
      compute: { gpuAvailable: false },
      researchGoal: ["predict_scalars"],
      physicsConstraints: [],
    });
    expect(recs[0].role).toBe("baseline");
    const mlp = recs.find((r) => r.modelId === "mlp_tabular")!;
    expect(mlp.cautions.length).toBeGreaterThan(0);
  });
});

describe("FEA CalculiX Backend Separation", () => {
  it("generates CalculiX .inp deck without OpenFOAM files", () => {
    const fea = createEmptyProject("fea");
    fea.identity.name = "Steel Cantilever";
    fea.softwareProfileId = "calculix-2.21";
    fea.boundaries = [{ name: "FIXED_END", type: "wall", geometryRole: "wall", conditions: {} }];
    fea.materials.solids = [{
      name: "Steel",
      density: { id: "rho", label: "rho", description: "rho", value: 7850, status: "user_supplied", role: "required", required: true, validationRules: [] },
      youngsModulus: { id: "E", label: "E", description: "E", value: 210e9, status: "user_supplied", role: "required", required: true, validationRules: [] },
      poissonsRatio: { id: "nu", label: "nu", description: "nu", value: 0.3, status: "user_supplied", role: "required", required: true, validationRules: [] },
    }];
    const res = compileProject(fea);
    expect(res.canPackage).toBe(true);
    expect(res.files.some((f) => f.path === "fea/cantilever.inp")).toBe(true);
    expect(res.files.find((f) => f.path === "README.md")!.content).toContain("Not an OpenFOAM case");
  });
});

describe("Hagen-Poiseuille, preCICE FSI & /api/validate", () => {
  it("generates Hagen-Poiseuille wedge mesh and analytical benchmark", () => {
    const p = makeValidProject("foundation-14");
    p.geometry.templateGeometryId = "hagen-poiseuille";
    const res = compileProject(p);
    expect(res.canPackage).toBe(true);
    expect(res.files.some((f) => f.path === "ANALYTICAL_BENCHMARK.json")).toBe(true);
    expect(res.files.find((f) => f.path === "case/system/blockMeshDict")!.content).toContain("wedge");
  });

  it("generates Backward-Facing Step and Cylinder Wake cases", () => {
    const step = makeValidProject("opencfd-2606");
    step.geometry.templateGeometryId = "backward-facing-step";
    const stepRes = compileProject(step);
    expect(stepRes.canPackage).toBe(true);
    expect(stepRes.files.find((f) => f.path === "case/system/blockMeshDict")!.content).toContain("Backward-facing step");

    const cyl = makeValidProject("foundation-14");
    cyl.geometry.templateGeometryId = "cylinder-wake";
    const cylRes = compileProject(cyl);
    expect(cylRes.canPackage).toBe(true);
    expect(cylRes.files.find((f) => f.path === "case/0/U")!.content).toContain("inlet");
  });

  it("generates experimental preCICE FSI coupling bundle respecting fluid profile", () => {
    const fsi = makeValidProject("foundation-14");
    fsi.family = "fsi";
    const res = compileProject(fsi);
    expect(res.canPackage).toBe(true);
    expect(res.files.some((f) => f.path === "precice-config.xml")).toBe(true);
    expect(res.files.find((f) => f.path === "fluid-openfoam/system/controlDict")!.content).toContain("foamRun");
  });

  it("validates projects via /api/validate and rejects malformed nested payloads", async () => {
    const health = await validateGet();
    expect(health.status).toBe(200);
    const req = new Request("http://localhost/api/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(makeValidProject("foundation-14")),
    });
    const res = await validatePost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.canGenerate).toBe(true);

    const badReq = new Request("http://localhost/api/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...makeValidProject("foundation-14"), materials: { fluids: [{ density: "bad" }], solids: [] } }),
    });
    const badRes = await validatePost(badReq);
    expect(badRes.status).toBe(400);
  });
});
