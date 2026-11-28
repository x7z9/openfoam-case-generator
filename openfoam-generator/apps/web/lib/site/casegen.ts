/**
 * Case generator — the free-form counterpart to the curated project lab.
 *
 * Port of the standalone OpenFOAM case generator (github.com/x7z9/openfoam-case-generator)
 * into this course's stack: no React here, only a validated spec → case files → ZIP.
 * Every dictionary is written with the house helpers in ./foam so the output matches
 * the style of the eleven project generators.
 */
import {
  ALLCLEAN,
  allrun,
  bc,
  controlDict,
  dict,
  D,
  f,
  field,
  fmt,
  fvSchemes,
  num,
  transport,
  turbProps,
  uni,
  uniV,
} from "@/lib/site/foam";
import type { CaseFile } from "@/lib/site/types";

export type ProfileId = "esi-2312" | "foundation-14";
export type GeometryId = "lid-driven-cavity" | "planar-channel" | "backward-facing-step" | "cylinder-wake";

export interface CaseSpec {
  name: string;
  profile: ProfileId;
  geometry: GeometryId;
  /** characteristic length: cavity side, channel height, step height or cylinder diameter [m] */
  L: number;
  /** cells across the characteristic length */
  cells: number;
  /** inlet / lid velocity [m/s] */
  U: number;
  /** kinematic viscosity [m²/s] */
  nu: number;
  deltaT: number;
  endTime: number;
  /** write interval in time steps */
  writeInterval: number;
  residuals: boolean;
  probes: boolean;
  python: boolean;
  parallel: boolean;
  nCores: number;
}

export const PROFILES: Record<ProfileId, { label: string; solver: string; post: string; constants: string }> = {
  "esi-2312": {
    label: "OpenFOAM-ESI v2312",
    solver: "icoFoam",
    post: "postProcess",
    constants: "transportProperties + turbulenceProperties, functions inside controlDict",
  },
  "foundation-14": {
    label: "OpenFOAM Foundation v14",
    solver: "foamRun",
    post: "foamPostProcess",
    constants: "physicalProperties + momentumTransport, functions in system/functions",
  },
};

export const GEOMETRIES: Record<
  GeometryId,
  { label: string; lengthLabel: string; hint: string; note: string; patches: string }
> = {
  "lid-driven-cavity": {
    label: "Lid-driven cavity",
    lengthLabel: "Cavity side L",
    hint: "Square, top lid moving at U. Benchmark: Ghia et al. (1982).",
    note: "The lid corners are singular, so wall shear is mesh-dependent — compare velocities, not stresses.",
    patches: "movingWall · fixedWalls · frontAndBack (empty)",
  },
  "planar-channel": {
    label: "Planar channel",
    lengthLabel: "Channel height H",
    hint: "Length 10 H, uniform inlet, no-slip walls. Develops a parabolic profile.",
    note: "A starter for Hagen–Poiseuille flow: inlet is uniform, so read the profile at x ≈ 8 H. A circular pipe needs a wedge or snappyHexMesh.",
    patches: "inlet · outlet · walls · frontAndBack (empty)",
  },
  "backward-facing-step": {
    label: "Backward-facing step",
    lengthLabel: "Step height h",
    hint: "Inlet 4 h upstream, 16 h downstream, expansion ratio 2. Separation and reattachment.",
    note: "Reattachment length is the metric to report; refine the recirculation zone before comparing with literature.",
    patches: "inlet · outlet · walls · frontAndBack (empty)",
  },
  "cylinder-wake": {
    label: "Cylinder wake (box domain)",
    lengthLabel: "Cylinder diameter D",
    hint: "20 D × 10 D box, free-slip top/bottom. Vortex shedding at Re ≳ 50.",
    note: "The domain is a box: add the cylinder surface with snappyHexMesh before taking drag or Strouhal data seriously.",
    patches: "inlet · outlet · walls (slip) · frontAndBack (empty)",
  },
};

export const defaultSpec: CaseSpec = {
  name: "Cavity study",
  profile: "esi-2312",
  geometry: "lid-driven-cavity",
  L: 0.1,
  cells: 64,
  U: 1,
  nu: 1e-4,
  deltaT: 0.002,
  endTime: 5,
  writeInterval: 100,
  residuals: true,
  probes: true,
  python: true,
  parallel: false,
  nCores: 4,
};

/* ------------------------------------------------------------------ checks */

export type Severity = "fatal" | "warning";
export interface Issue {
  stage: "A" | "B" | "C" | "D" | "E" | "F";
  severity: Severity;
  message: string;
  fix: string;
}

const finite = (x: number) => typeof x === "number" && Number.isFinite(x);

/** Stages A–F, the same order the standalone tool uses. Blocking issues stop the export. */
export function validate(s: CaseSpec): Issue[] {
  const out: Issue[] = [];
  const push = (stage: Issue["stage"], severity: Severity, message: string, fix: string) =>
    out.push({ stage, severity, message, fix });

  // A — inputs
  if (!s.name.trim()) push("A", "fatal", "Name is empty", "Give the case a name; it becomes the ZIP folder and README title.");
  if (s.name.length > 80) push("A", "warning", "Name is longer than 80 characters", "Shorten it — long names make unwieldy paths.");
  if (!finite(s.L) || s.L <= 0) push("A", "fatal", "Characteristic length must be a positive number", "Typical: 0.01–1 m.");
  if (!finite(s.cells) || !Number.isInteger(s.cells) || s.cells < 4) push("A", "fatal", "Cells must be an integer ≥ 4", "Below 4 cells the profile cannot be resolved.");
  if (s.cells > 400) push("A", "warning", "More than 400 cells per direction", "Start coarse (32–64) and refine after checkMesh.");
  if (!finite(s.U) || s.U <= 0) push("A", "fatal", "Velocity must be positive", "Set the lid or inlet speed in m/s.");
  if (!finite(s.deltaT) || s.deltaT <= 0) push("A", "fatal", "Time step must be positive", "Derive it from a target Courant number (see Calculators).");
  if (!finite(s.endTime) || s.endTime <= 0) push("A", "fatal", "End time must be positive", "Use at least 20 convective times L/U.");
  if (finite(s.deltaT) && finite(s.endTime) && s.deltaT > 0 && s.endTime <= s.deltaT)
    push("A", "fatal", "End time is not longer than one time step", "Set endTime ≥ 10 Δt.");
  if (!finite(s.writeInterval) || !Number.isInteger(s.writeInterval) || s.writeInterval < 1)
    push("A", "fatal", "Write interval must be a positive whole number of steps", "10–100 steps is reasonable.");
  if (s.parallel && (!finite(s.nCores) || !Number.isInteger(s.nCores) || s.nCores < 2 || s.nCores > 256))
    push("A", "fatal", "Parallel run needs 2–256 subdomains", "Set the number of cores, or turn parallel off.");

  // B — physics
  if (!finite(s.nu) || s.nu <= 0) push("B", "fatal", "Kinematic viscosity must be positive", "Air ≈ 1.5e-5, water ≈ 1e-6 m²/s.");
  if (finite(s.nu) && s.nu > 1) push("B", "warning", "ν > 1 m²/s is thicker than any common fluid", "Check the unit — m²/s, not cP or Pa·s.");

  // C — dimensional / regime
  if (out.some((i) => i.severity === "fatal")) return out; // derived checks need valid numbers
  const dx = s.L / s.cells;
  const re = (s.U * s.L) / s.nu;
  const co = (s.U * s.deltaT) / dx;
  const pe = (s.U * dx) / s.nu;
  if (re > 2000) push("C", "warning", `Re = ${fmt(re, 4)} is turbulent`, "This generator emits a laminar case; switch to a RANS project for Re > 2000.");
  if (co > 1) push("C", "warning", `Courant number ${fmt(co, 3)} exceeds 1`, "Reduce Δt or refine the mesh; PISO tolerates brief excursions only.");
  if (co < 0.05) push("C", "warning", `Courant number ${fmt(co, 3)} is very low`, "You are paying for steps you do not need — raise Δt.");
  if (pe > 2) push("C", "warning", `Cell Péclet ${fmt(pe, 3)} > 2`, "Kept stable by linearUpwind; central differencing would oscillate.");

  // D — profile / geometry capability
  if (s.parallel && s.cells * s.cells < s.nCores) push("D", "warning", "Fewer cells than subdomains", "decomposePar will fail — lower the core count or refine.");

  // E — cross-file consistency (patch names are generated from the geometry, so this is a guard)
  if (!GEOMETRIES[s.geometry]) push("E", "fatal", "Unknown geometry", "Pick one of the four canonical cases.");

  // F — numerical readiness
  const steps = Math.round(s.endTime / s.deltaT);
  if (steps < 10) push("F", "warning", `Only ${steps} time steps`, "The run is too short to say anything.");
  if (s.writeInterval > steps) push("F", "warning", "Write interval exceeds the run length", "No field will be written apart from the final time.");
  return out;
}

export const blocking = (s: CaseSpec) => validate(s).filter((i) => i.severity === "fatal").length;
export const canExport = (s: CaseSpec) => blocking(s) === 0;

/* ------------------------------------------------------------------ derived */

export interface Derived {
  label: string;
  value: string;
  note?: string;
  warn?: boolean;
}

export function derived(s: CaseSpec): Derived[] {
  const ok =
    [s.L, s.cells, s.U, s.nu, s.deltaT, s.endTime].every(finite) &&
    s.L > 0 &&
    s.cells >= 1 &&
    s.nu > 0 &&
    s.deltaT > 0 &&
    s.endTime > 0;
  if (!ok) return [{ label: "Derived quantities", value: "–", note: "Fix the inputs marked in red first." }];
  const dx = s.L / s.cells;
  const re = (s.U * s.L) / s.nu;
  const co = (s.U * s.deltaT) / dx;
  const pe = (s.U * dx) / s.nu;
  const steps = Math.round(s.endTime / s.deltaT);
  const cells = cellCount(s);
  const rows: Derived[] = [
    { label: "Reynolds number Re = U L / ν", value: fmt(re, 4), note: re > 2000 ? "laminar template is out of range" : "laminar regime", warn: re > 2000 },
    { label: "Courant number Co = U Δt / Δx", value: fmt(co, 3), note: "target ≤ 1", warn: co > 1 },
    { label: "Cell size Δx", value: `${fmt(dx)} m` },
    { label: "Cell Péclet Pe = U Δx / ν", value: fmt(pe, 3), note: "≤ 2 for central differencing", warn: pe > 2 },
    { label: "Approximate cells", value: cells.toLocaleString("en-US") },
    { label: "Time steps", value: steps.toLocaleString("en-US") },
  ];
  if (s.geometry === "cylinder-wake") {
    rows.push({
      label: "Shedding period at St = 0.2",
      value: `${fmt(s.L / (0.2 * s.U))} s`,
      note: "run at least 10 periods",
    });
  }
  return rows;
}

function cellCount(s: CaseSpec): number {
  const n = Math.max(4, Math.round(s.cells));
  switch (s.geometry) {
    case "lid-driven-cavity":
      return n * n;
    case "planar-channel":
      return 4 * n * n;
    case "backward-facing-step": {
      const m = Math.max(4, Math.floor(n / 2));
      return 14 * m * m;
    }
    case "cylinder-wake":
      return 2 * n * n;
  }
}

/* ------------------------------------------------------------------ mesh */

const F = (x: number, d = 6) => num(x, d);

function blockMeshDict(s: CaseSpec): string {
  const L = s.L;
  const n = Math.max(4, Math.round(s.cells));
  switch (s.geometry) {
    case "lid-driven-cavity": {
      const dz = 0.1 * L;
      return dict(
        "blockMeshDict",
        `
scale   1;

vertices
(
    (0 0 0)
    (${F(L)} 0 0)
    (${F(L)} ${F(L)} 0)
    (0 ${F(L)} 0)
    (0 0 ${F(dz)})
    (${F(L)} 0 ${F(dz)})
    (${F(L)} ${F(L)} ${F(dz)})
    (0 ${F(L)} ${F(dz)})
);

blocks
(
    hex (0 1 2 3 4 5 6 7) (${n} ${n} 1) simpleGrading (1 1 1)
);

edges
(
);

boundary
(
    movingWall
    {
        type wall;
        faces ((3 7 6 2));
    }
    fixedWalls
    {
        type wall;
        faces ((0 4 7 3) (2 6 5 1) (1 5 4 0));
    }
    frontAndBack
    {
        type empty;
        faces ((0 3 2 1) (4 5 6 7));
    }
);

mergePatchPairs
(
);`,
      );
    }
    case "planar-channel": {
      const H = L;
      const Lx = 10 * L;
      const dz = 0.1 * H;
      return dict(
        "blockMeshDict",
        `
scale   1;

vertices
(
    (0 0 0)
    (${F(Lx)} 0 0)
    (${F(Lx)} ${F(H)} 0)
    (0 ${F(H)} 0)
    (0 0 ${F(dz)})
    (${F(Lx)} 0 ${F(dz)})
    (${F(Lx)} ${F(H)} ${F(dz)})
    (0 ${F(H)} ${F(dz)})
);

blocks
(
    hex (0 1 2 3 4 5 6 7) (${4 * n} ${n} 1) simpleGrading (1 1 1)
);

edges
(
);

boundary
(
    inlet
    {
        type patch;
        faces ((0 4 7 3));
    }
    outlet
    {
        type patch;
        faces ((1 2 6 5));
    }
    walls
    {
        type wall;
        faces ((3 7 6 2) (0 1 5 4));
    }
    frontAndBack
    {
        type empty;
        faces ((0 3 2 1) (4 5 6 7));
    }
);

mergePatchPairs
(
);`,
      );
    }
    case "backward-facing-step": {
      const h = L;
      const L1 = 4 * h;
      const L2 = 16 * h;
      const m = Math.max(4, Math.floor(n / 2));
      return dict(
        "blockMeshDict",
        `
scale   1;

vertices
(
    (${F(-L1)} ${F(h)} 0)
    (0 ${F(h)} 0)
    (${F(L2)} ${F(h)} 0)
    (${F(-L1)} ${F(2 * h)} 0)
    (0 ${F(2 * h)} 0)
    (${F(L2)} ${F(2 * h)} 0)
    (0 0 0)
    (${F(L2)} 0 0)
    (${F(-L1)} ${F(h)} ${F(0.1 * h)})
    (0 ${F(h)} ${F(0.1 * h)})
    (${F(L2)} ${F(h)} ${F(0.1 * h)})
    (${F(-L1)} ${F(2 * h)} ${F(0.1 * h)})
    (0 ${F(2 * h)} ${F(0.1 * h)})
    (${F(L2)} ${F(2 * h)} ${F(0.1 * h)})
    (0 0 ${F(0.1 * h)})
    (${F(L2)} 0 ${F(0.1 * h)})
);

blocks
(
    hex (0 1 4 3 8 9 12 11) (${2 * m} ${m} 1) simpleGrading (1 1 1)
    hex (1 2 5 4 9 10 13 12) (${6 * m} ${m} 1) simpleGrading (1 1 1)
    hex (6 7 2 1 14 15 10 9) (${6 * m} ${m} 1) simpleGrading (1 1 1)
);

edges
(
);

boundary
(
    inlet
    {
        type patch;
        faces ((0 8 11 3));
    }
    outlet
    {
        type patch;
        faces ((2 5 13 10) (7 2 10 15));
    }
    walls
    {
        type wall;
        faces ((3 11 12 4) (4 12 13 5) (0 1 9 8) (1 6 14 9) (6 7 15 14));
    }
    frontAndBack
    {
        type empty;
        faces ((0 3 4 1) (1 4 5 2) (6 1 2 7) (8 9 12 11) (9 10 13 12) (14 15 10 9));
    }
);

mergePatchPairs
(
);`,
      );
    }
    case "cylinder-wake": {
      const d = L;
      const dz = 0.5 * d;
      return dict(
        "blockMeshDict",
        `
scale   1;

vertices
(
    (${F(-5 * d)} ${F(-5 * d)} 0)
    (${F(15 * d)} ${F(-5 * d)} 0)
    (${F(15 * d)} ${F(5 * d)} 0)
    (${F(-5 * d)} ${F(5 * d)} 0)
    (${F(-5 * d)} ${F(-5 * d)} ${F(dz)})
    (${F(15 * d)} ${F(-5 * d)} ${F(dz)})
    (${F(15 * d)} ${F(5 * d)} ${F(dz)})
    (${F(-5 * d)} ${F(5 * d)} ${F(dz)})
);

blocks
(
    hex (0 1 2 3 4 5 6 7) (${2 * n} ${n} 1) simpleGrading (1 1 1)
);

edges
(
);

boundary
(
    inlet
    {
        type patch;
        faces ((0 4 7 3));
    }
    outlet
    {
        type patch;
        faces ((1 2 6 5));
    }
    walls
    {
        type patch;
        faces ((3 7 6 2) (0 1 5 4));
    }
    frontAndBack
    {
        type empty;
        faces ((0 3 2 1) (4 5 6 7));
    }
);

mergePatchPairs
(
);`,
      );
    }
  }
}

/* ------------------------------------------------------------------ fields */

function fields(s: CaseSpec): CaseFile[] {
  const vel = uniV(F(s.U), 0, 0);
  const patches =
    s.geometry === "lid-driven-cavity"
      ? {
          U: [bc("movingWall", { type: "fixedValue", value: vel }), bc("fixedWalls", { type: "noSlip" })],
          p: [bc("movingWall", { type: "zeroGradient" }), bc("fixedWalls", { type: "zeroGradient" })],
        }
      : s.geometry === "cylinder-wake"
        ? {
            U: [
              bc("inlet", { type: "fixedValue", value: vel }),
              bc("outlet", { type: "zeroGradient" }),
              bc("walls", { type: "slip" }),
            ],
            p: [
              bc("inlet", { type: "zeroGradient" }),
              bc("outlet", { type: "fixedValue", value: uni(0) }),
              bc("walls", { type: "zeroGradient" }),
            ],
          }
        : {
            U: [
              bc("inlet", { type: "fixedValue", value: vel }),
              bc("outlet", { type: "zeroGradient" }),
              bc("walls", { type: "noSlip" }),
            ],
            p: [
              bc("inlet", { type: "zeroGradient" }),
              bc("outlet", { type: "fixedValue", value: uni(0) }),
              bc("walls", { type: "zeroGradient" }),
            ],
          };

  return [
    f("0/U", field("vector", "U", D.U, uniV(0, 0, 0), patches.U)),
    f("0/p", field("scalar", "p", D.p, uni(0), patches.p)),
  ];
}

/* ------------------------------------------------------------------ function objects */

function probePoint(s: CaseSpec): string {
  switch (s.geometry) {
    case "lid-driven-cavity":
      return vec3(0.5 * s.L, 0.5 * s.L, 0.05 * s.L);
    case "planar-channel":
      return vec3(8 * s.L, 0.5 * s.L, 0.05 * s.L);
    case "backward-facing-step":
      return vec3(8 * s.L, s.L, 0.05 * s.L);
    case "cylinder-wake":
      return vec3(3 * s.L, 0, 0.25 * s.L);
  }
}

const vec3 = (x: number, y: number, z: number) => `(${F(x)} ${F(y)} ${F(z)})`;

function functionObjects(s: CaseSpec): string {
  const parts: string[] = [];
  if (s.residuals) {
    parts.push(`
    residuals
    {
        type            residuals;
        libs            (utilityFunctionObjects);
        writeControl    timeStep;
        writeInterval   ${s.writeInterval};
        fields          (U p);
    }`);
  }
  if (s.probes) {
    parts.push(`
    probes
    {
        type            probes;
        libs            (sampling);
        writeControl    timeStep;
        writeInterval   ${s.writeInterval};
        fields          (U p);
        probeLocations
        (
            ${probePoint(s)}
        );
    }`);
  }
  return parts.join("");
}

/* ------------------------------------------------------------------ build */

const sanitize = (text: string, max = 80) =>
  text
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[`$\\";{}<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

export interface CaseBuild {
  files: CaseFile[];
  slug: string;
}

export function buildCase(raw: CaseSpec): CaseBuild {
  const s: CaseSpec = { ...raw, name: sanitize(raw.name) || "case" };
  const esi = s.profile === "esi-2312";
  const profile = PROFILES[s.profile];
  const geo = GEOMETRIES[s.geometry];
  const fo = functionObjects(s);
  const slug = s.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "case";

  const files: CaseFile[] = [
    f("system/blockMeshDict", blockMeshDict(s)),
    f(
      "system/controlDict",
      controlDict({
        app: profile.solver,
        endTime: F(s.endTime),
        deltaT: F(s.deltaT),
        writeControl: "timeStep",
        writeInterval: s.writeInterval,
        functions: esi ? fo : undefined,
      }),
    ),
    f(
      "system/fvSchemes",
      fvSchemes({
        ddt: "Euler",
        div: `    default         none;\n    div(phi,U)      Gauss linearUpwind grad(U);`,
      }),
    ),
    f(
      "system/fvSolution",
      dict(
        "fvSolution",
        `
solvers
{
    p
    {
        solver          PCG;
        preconditioner  DIC;
        tolerance       1e-06;
        relTol          0.05;
    }

    pFinal
    {
        $p;
        relTol          0;
    }

    U
    {
        solver          smoothSolver;
        smoother        symGaussSeidel;
        tolerance       1e-06;
        relTol          0;
    }
}

PISO
{
    nCorrectors     2;
    nNonOrthogonalCorrectors 0;
    pRefCell        0;
    pRefValue       0;
}`,
      ),
    ),
    ...fields(s),
  ];

  if (esi) {
    files.push(
      f("constant/transportProperties", transport(s.nu)),
      f("constant/turbulenceProperties", turbProps("laminar")),
    );
  } else {
    files.push(
      f(
        "constant/physicalProperties",
        dict(
          "physicalProperties",
          `
viscosityModel  constant;

nu              ${F(s.nu)};`,
        ),
      ),
      f(
        "constant/momentumTransport",
        dict(
          "momentumTransport",
          `
simulationType  laminar;`,
        ),
      ),
      f("system/functions", dict("functions", fo)),
    );
  }

  if (s.parallel) {
    files.push(
      f(
        "system/decomposeParDict",
        dict(
          "decomposeParDict",
          `
numberOfSubdomains  ${Math.round(s.nCores)};
method              scotch;`,
        ),
      ),
    );
  }

  const serialSteps = `runApplication blockMesh
runApplication checkMesh
runApplication ${profile.solver}`;
  const parallelSteps = `runApplication blockMesh
runApplication checkMesh
runApplication decomposePar
echo "Running ${profile.solver} on ${Math.round(s.nCores)} ranks…"
mpirun -np ${Math.round(s.nCores)} ${profile.solver} -parallel > log.${profile.solver} 2>&1
runApplication reconstructPar`;
  const postStep = s.residuals || s.probes ? `\nrunApplication ${profile.post} -latestTime` : "";

  files.push(
    f("Allrun", allrun(`${s.parallel ? parallelSteps : serialSteps}${postStep}`), "bash"),
    f("Allclean", ALLCLEAN, "bash"),
  );

  if (s.python) {
    files.push(f("scripts/postprocess.py", postprocessPy(geo.label, slug), "python"));
  }

  const issues = validate(s);
  files.push(
    f("README.md", readme(s, profile, geo, issues), "text"),
    f("PARAMETERS.csv", parametersCsv(s), "text"),
    f("VALIDATION_REPORT.md", validationReport(s, profile, geo, issues), "text"),
  );

  files.push(
    f(
      "CASE_MANIFEST.json",
      JSON.stringify(
        {
          generator: "OpenFOAM Research Masterclass — case generator",
          target: profile.label,
          solver: profile.solver,
          geometry: s.geometry,
          name: s.name,
          parameters: {
            L: s.L,
            cells: s.cells,
            U: s.U,
            nu: s.nu,
            deltaT: s.deltaT,
            endTime: s.endTime,
            writeInterval: s.writeInterval,
            parallel: s.parallel,
            nCores: s.parallel ? s.nCores : 1,
          },
          validation: issues.length === 0 ? "no issues" : issues.map((i) => `${i.stage}/${i.severity}: ${i.message}`),
          files: files.map((x) => x.path),
          checksums: "CHECKSUMS.sha256 (written by the browser when the ZIP is created)",
        },
        null,
        2,
      ),
      "text",
    ),
  );

  return { files: sortFiles(files), slug };
}

const rank = (p: string) =>
  /^Allrun|^Allclean/.test(p) ? 0 : p.startsWith("system/") ? 1 : p.startsWith("constant/") ? 2 : p.startsWith("0/") ? 3 : p.startsWith("scripts/") ? 4 : 5;

const sortFiles = (files: CaseFile[]) =>
  [...files].sort((a, b) => rank(a.path) - rank(b.path) || a.path.localeCompare(b.path));

function parametersCsv(s: CaseSpec): string {
  const dx = s.L / s.cells;
  const rows = [
    ["parameter", "value", "unit", "source"],
    ["geometry", s.geometry, "-", "user"],
    ["L", String(s.L), "m", "user"],
    ["cells", String(s.cells), "-", "user"],
    ["U", String(s.U), "m/s", "user"],
    ["nu", String(s.nu), "m^2/s", "user"],
    ["deltaT", String(s.deltaT), "s", "user"],
    ["endTime", String(s.endTime), "s", "user"],
    ["writeInterval", String(s.writeInterval), "steps", "user"],
    ["dx", fmt(dx), "m", "derived"],
    ["Re", fmt((s.U * s.L) / s.nu, 4), "-", "derived: U L / nu"],
    ["Co", fmt((s.U * s.deltaT) / dx, 3), "-", "derived: U dt / dx"],
    ["Pe_cell", fmt((s.U * dx) / s.nu, 3), "-", "derived: U dx / nu"],
  ];
  return rows.map((r) => r.map((c) => (/[",]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");
}

function readme(s: CaseSpec, profile: (typeof PROFILES)[ProfileId], geo: (typeof GEOMETRIES)[GeometryId], issues: Issue[]): string {
  const steps = Math.round(s.endTime / s.deltaT);
  return `# ${s.name}

Generated by the OpenFOAM Research Masterclass case generator.

- **Target:** ${profile.label}
- **Solver:** \`${profile.solver}\` (laminar, incompressible, PISO)
- **Geometry:** ${geo.label}
- **Cells:** ≈ ${cellCount(s).toLocaleString("en-US")} · **steps:** ${steps}
- **Parallel:** ${s.parallel ? `${Math.round(s.nCores)} subdomains (scotch)` : "serial"}
- **Static checks:** ${issues.length === 0 ? "no issues" : `${issues.filter((i) => i.severity === "fatal").length} blocking, ${issues.filter((i) => i.severity === "warning").length} warnings`}

## Run

\`\`\`bash
source /usr/lib/openfoam/openfoam2312/etc/bashrc   # adjust to your install
chmod +x Allrun Allclean
./Allrun
\`\`\`

Open \`case.foam\` in ParaView. Read \`log.checkMesh\` first — it must report *Mesh OK*.

## Files

| path | role |
| --- | --- |
| \`system/blockMeshDict\` | ${geo.patches} |
| \`system/controlDict\` | time control${s.profile === "esi-2312" ? " and function objects" : ""} |
| \`system/fvSchemes\`, \`system/fvSolution\` | Euler + linearUpwind, PISO with 2 correctors |
| \`constant/${s.profile === "esi-2312" ? "transportProperties" : "physicalProperties"}\` | ν = ${fmt(s.nu)} m²/s |
| \`0/U\`, \`0/p\` | boundary conditions for this geometry |
| \`PARAMETERS.csv\` | every input plus derived Re, Co, Pe |
| \`VALIDATION_REPORT.md\` | the checks that ran before the ZIP was written |

## Limits

${geo.note}
Derived quantities are estimates: Re and Co use the characteristic length and an assumed uniform cell size.
Static checks do not prove convergence — always run checkMesh and watch the residuals.

## References

Ghia, Ghia & Shin (1982) for the cavity; Ferziger, Perić & Street (2020) for the numerical method;
Roache (1994) for the grid-convergence index. See the course → References for full entries.
`;
}

function validationReport(
  s: CaseSpec,
  profile: (typeof PROFILES)[ProfileId],
  geo: (typeof GEOMETRIES)[GeometryId],
  issues: Issue[],
): string {
  const dx = s.L / s.cells;
  return `# Validation report — ${s.name}

| item | value |
| --- | --- |
| Target | ${profile.label} |
| Geometry | ${geo.label} |
| Re = U L / ν | ${fmt((s.U * s.L) / s.nu, 4)} |
| Co = U Δt / Δx | ${fmt((s.U * s.deltaT) / dx, 3)} |
| Cell Péclet | ${fmt((s.U * dx) / s.nu, 3)} |
| Blocking issues | ${issues.filter((i) => i.severity === "fatal").length} |
| Warnings | ${issues.filter((i) => i.severity === "warning").length} |

## Checks

Stages A–F of the generator ran on this specification:

- **A** inputs (finite, positive, integer where required)
- **B** transport properties (\`ν > 0\`)
- **C** derived regime (Re, Co, cell Péclet)
- **D** profile/geometry capability, parallel subdomain count
- **E** cross-file consistency (patch names come from the geometry)
- **F** numerical readiness (steps, write interval)

${issues.length === 0 ? "_No issues raised._" : issues.map((i) => `- **${i.stage} · ${i.severity}** — ${i.message}. ${i.fix}`).join("\n")}

## Not covered

Mesh quality (\`checkMesh\`), convergence, and physical validation are execution-time checks.
Run \`./Allrun\` and inspect \`log.checkMesh\` and the residual plots before using any result.
`;
}

function postprocessPy(geometry: string, slug: string): string {
  return `#!/usr/bin/env python3
"""Post-processing helper for "${slug}" (${geometry}).

Reads every OpenFOAM '.dat' and '.xy' file under postProcessing/ into one
pandas frame, so residual and probe histories are a one-liner away.
"""
from pathlib import Path

import pandas as pd


def histograms(root: Path = Path("postProcessing")) -> pd.DataFrame:
    frames = []
    for path in sorted(root.rglob("*.dat")) + sorted(root.rglob("*.xy")):
        frame = pd.read_csv(path, sep=r"\\s+", comment="#", header=None)
        frame["source"] = str(path.relative_to(root))
        frames.append(frame)
    return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()


if __name__ == "__main__":
    df = histograms()
    print(df.tail() if not df.empty else "No postProcessing output yet — run ./Allrun first.")
`;
}

/** Single bash script that recreates the case anywhere, like the project lab offers. */
export function setupScript(build: CaseBuild): string {
  let marker = "FOAM_EOF_CASE";
  while (build.files.some((file) => file.content.includes(marker))) marker += "_X";
  let s = `#!/bin/bash
# Generated by OpenFOAM Research Masterclass — case generator
# Recreates ${build.files.length} files in ./${build.slug}
set -e
CASE="\${1:-${build.slug}}"
mkdir -p "$CASE" && cd "$CASE"
`;
  for (const file of build.files) {
    const dir = file.path.includes("/") ? file.path.slice(0, file.path.lastIndexOf("/")) : "";
    if (dir) s += `mkdir -p "${dir}"\n`;
    s += `cat > "${file.path}" <<'${marker}'\n${file.content.replace(/\n$/, "")}\n${marker}\n`;
  }
  s += `chmod +x Allrun Allclean 2>/dev/null || true
echo "Case created in $(pwd). Source your OpenFOAM bashrc, then ./Allrun"
`;
  return s;
}
