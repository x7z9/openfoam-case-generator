import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, fvSchemes, num, setsFO, uni, uniV, D, fmt, turbProps } from "@/lib/site/foam";

const front = `#!/usr/bin/env python3
"""Surge-front position vs time compared with Martin & Moyce (1952) variables and the Ritter (dry-bed) upper bound.
usage: python3 scripts/front_position.py <a> <g>      (a = initial column width = scale, g = 9.81)"""
import sys, glob
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
a, g = float(sys.argv[1]), float(sys.argv[2]) if len(sys.argv) > 2 else 9.81
T, Z = [], []
for tdir in sorted(glob.glob("postProcessing/bottomLine/*"), key=lambda s: float(s.split("/")[-1])):
    t = float(tdir.split("/")[-1])
    if t == 0: continue
    d = np.loadtxt(glob.glob(tdir + "/bottomLine*.xy")[0])    # x y z alpha.water
    x, al = d[:, 0], d[:, 3]
    wet = np.where(al >= 0.5)[0]
    # front = right-most contiguous wet cell starting from the left wall
    k = 0
    while k + 1 < len(al) and al[k + 1] >= 0.5: k += 1
    if al[0] < 0.5: continue
    T.append(t * np.sqrt(g / a)); Z.append(x[k] / a)
T, Z = np.array(T), np.array(Z)
print("   tau=t*sqrt(g/a)    Z=x_front/a")
for ti, zi in zip(T, Z): print(f"   {ti:10.3f}    {zi:10.3f}")
tau = np.linspace(0, max(T) if len(T) else 3, 100)
plt.figure(figsize=(5, 3.4))
plt.plot(T, Z, "o-", ms=3, label="OpenFOAM interFoam")
plt.plot(tau, 1 + 2 * np.sqrt(2) * tau, "--", label="Ritter (inviscid, upper bound)")
plt.xlabel("tau = t sqrt(g/a)"); plt.ylabel("Z = x_front / a"); plt.grid(alpha=.3); plt.legend(); plt.tight_layout()
plt.savefig("dambreak_front.png", dpi=180)
`;

const project: Project = {
  id: "dambreak",
  code: "P06",
  title: "Dam-break free-surface flow with obstacle",
  subtitle: "Volume-of-Fluid (interFoam), MULES, adaptive Δt with Courant & alpha-Courant limits",
  category: "Multiphase",
  level: "Advanced",
  solver: "interFoam",
  hours: "5–7 h",
  cells: "2.3 k × refine²",
  industry: "Flood & tsunami loading on structures, sloshing in tanks, green-water on ships, casting and filling processes, spillways and dam safety.",
  summary:
    "The classic OpenFOAM free-surface benchmark, re-parameterised: scale, resolution factor, fluid properties and surface tension are inputs. Sampling the bottom line each write time yields a front-position history compared with the Martin–Moyce variables and the Ritter solution.",
  objectives: [
    "Master VOF with interface compression (MULES) and the reduced pressure p_rgh formulation.",
    "Control time step through maxCo and maxAlphaCo; know why the interface Courant number matters.",
    "Initialise phase fractions with setFields; handle open atmosphere BCs (totalPressure, pressureInletOutletVelocity).",
    "Quantify front position and compare with an analytical bound and experiments.",
  ],
  physics: [
    "Inviscid-dominated gravity current; sharp interface advected by the phase fraction α; surface tension is minor (We ≫ 1).",
    "Impact on the obstacle produces a vertical jet, overturning wave and air entrainment – extremely sensitive to mesh.",
  ],
  equations: [
    { label: "Phase-fraction transport with compression", tex: "\\frac{\\partial\\alpha}{\\partial t}+\\nabla\\!\\cdot(\\mathbf u\\alpha)+\\nabla\\!\\cdot(\\mathbf u_r\\alpha(1-\\alpha))=0,\\quad \\mathbf u_r=c_\\alpha|\\mathbf u|\\frac{\\nabla\\alpha}{|\\nabla\\alpha|}" },
    { label: "Mixture properties", tex: "\\rho=\\alpha\\rho_w+(1-\\alpha)\\rho_a,\\quad \\mu=\\alpha\\mu_w+(1-\\alpha)\\mu_a" },
    { label: "Momentum (one-fluid)", tex: "\\frac{\\partial\\rho\\mathbf u}{\\partial t}+\\nabla\\!\\cdot(\\rho\\mathbf u\\mathbf u)=-\\nabla p_{rgh}-\\mathbf g\\cdot\\mathbf x\\,\\nabla\\rho+\\nabla\\!\\cdot(\\mu\\nabla\\mathbf u)+\\sigma\\kappa\\nabla\\alpha" },
    { label: "Reduced pressure", tex: "p_{rgh}=p-\\rho\\,\\mathbf g\\cdot\\mathbf x" },
    { label: "CSF curvature", tex: "\\kappa=-\\nabla\\!\\cdot\\!\\left(\\frac{\\nabla\\alpha}{|\\nabla\\alpha|}\\right)" },
    { label: "Ritter dry-bed front", tex: "x_f=a+2\\sqrt{g h_0}\\,t" },
  ],
  params: [
    { key: "s", label: "Geometry scale (column width a)", unit: "m", value: 0.146, min: 0.05, max: 1, step: 0.002, hint: "tutorial: 0.146 m" },
    { key: "m", label: "Mesh refinement factor", value: 1, min: 1, max: 4, step: 1, int: true, hint: "multiplies every block count" },
    { key: "rhoW", label: "ρ water", unit: "kg/m³", value: 1000, min: 500, max: 2000, step: 10, group: "Fluids" },
    { key: "rhoA", label: "ρ air", unit: "kg/m³", value: 1, min: 0.1, max: 10, step: 0.1, group: "Fluids" },
    { key: "nuW", label: "ν water", unit: "m²/s", value: 1e-6, min: 1e-7, max: 1e-4, step: 1e-7, group: "Fluids" },
    { key: "nuA", label: "ν air", unit: "m²/s", value: 1.48e-5, min: 1e-6, max: 1e-3, step: 1e-6, group: "Fluids" },
    { key: "sigma", label: "Surface tension σ", unit: "N/m", value: 0.07, min: 0, max: 0.5, step: 0.005, group: "Fluids" },
    { key: "tEnd", label: "End time", unit: "s", value: 1.5, min: 0.2, max: 5, step: 0.1 },
    { key: "maxCo", label: "Max Courant", value: 1, min: 0.2, max: 2, step: 0.1 },
  ],
  derived: (p) => {
    const g = 9.81,
      h0 = 2 * p.s;
    const cells = 2268 * p.m * p.m;
    const dx = (0.32876 * p.s) / (8 * p.m);
    return [
      { label: "Tank (W × H)", value: `${fmt(4 * p.s)} × ${fmt(4 * p.s)} m` },
      { label: "Initial column", value: `${fmt(p.s)} × ${fmt(2 * p.s)} m`, note: "width a, height 2a" },
      { label: "Cells", value: String(cells) },
      { label: "Min cell size (≈ Δy near floor)", value: `${fmt(dx)} m` },
      { label: "Ritter front speed", value: `${fmt(2 * Math.sqrt(g * h0))} m/s`, note: "upper bound" },
      { label: "Time scale √(a/g)", value: `${fmt(Math.sqrt(p.s / g))} s` },
      { label: "Weber number ρ g h² / σ", value: p.sigma > 0 ? fmt((p.rhoW * g * h0 * h0) / p.sigma, 3) : "∞" },
    ];
  },
  files: (p) => {
    const m = p.m,
      s = p.s;
    const sc = (a: number, b: number) => `${a * m} ${b * m} 1`;
    const col = [p.s * 1.0007, 2 * p.s];
    return [
      f(
        "system/blockMeshDict",
        dict(
          "blockMeshDict",
          `
// damBreak geometry in units of 'scale' (= column width a). Obstacle: x in [2, 2.16438] a, height 0.32876 a
scale   ${num(s)};

vertices
(
    (0 0 0)
    (2 0 0)
    (2.16438 0 0)
    (4 0 0)
    (0 0.32876 0)
    (2 0.32876 0)
    (2.16438 0.32876 0)
    (4 0.32876 0)
    (0 4 0)
    (2 4 0)
    (2.16438 4 0)
    (4 4 0)
    (0 0 0.1)
    (2 0 0.1)
    (2.16438 0 0.1)
    (4 0 0.1)
    (0 0.32876 0.1)
    (2 0.32876 0.1)
    (2.16438 0.32876 0.1)
    (4 0.32876 0.1)
    (0 4 0.1)
    (2 4 0.1)
    (2.16438 4 0.1)
    (4 4 0.1)
);

blocks
(
    hex (0 1 5 4 12 13 17 16) (${sc(23, 8)}) simpleGrading (1 1 1)
    hex (2 3 7 6 14 15 19 18) (${sc(19, 8)}) simpleGrading (1 1 1)
    hex (4 5 9 8 16 17 21 20) (${sc(23, 42)}) simpleGrading (1 1 1)
    hex (5 6 10 9 17 18 22 21) (${sc(4, 42)}) simpleGrading (1 1 1)
    hex (6 7 11 10 18 19 23 22) (${sc(19, 42)}) simpleGrading (1 1 1)
);

edges
(
);

boundary
(
    leftWall
    {
        type wall;
        faces ((0 12 16 4) (4 16 20 8));
    }
    rightWall
    {
        type wall;
        faces ((7 19 15 3) (11 23 19 7));
    }
    lowerWall
    {
        type wall;
        faces ((0 1 13 12) (1 5 17 13) (5 6 18 17) (2 14 18 6) (2 3 15 14));
    }
    atmosphere
    {
        type patch;
        faces ((8 20 21 9) (9 21 22 10) (10 22 23 11));
    }
    frontAndBack
    {
        type empty;
        faces
        (
            (0 1 5 4) (2 3 7 6) (4 5 9 8) (5 6 10 9) (6 7 11 10)
            (12 13 17 16) (14 15 19 18) (16 17 21 20) (17 18 22 21) (18 19 23 22)
        );
    }
);

mergePatchPairs
(
);`,
        ),
      ),
      f(
        "system/setFieldsDict",
        dict(
          "setFieldsDict",
          `
defaultFieldValues
(
    volScalarFieldValue alpha.water 0
);

regions
(
    boxToCell
    {
        box (0 0 -1) (${num(col[0])} ${num(col[1])} 1);
        fieldValues
        (
            volScalarFieldValue alpha.water 1
        );
    }
);`,
        ),
      ),
      f(
        "system/controlDict",
        controlDict({
          app: "interFoam",
          endTime: p.tEnd,
          deltaT: 0.001,
          writeControl: "adjustableRunTime",
          writeInterval: 0.05,
          adjust: true,
          maxCo: p.maxCo,
          maxAlphaCo: 1,
          maxDeltaT: 1,
          functions: setsFO({
            name: "bottomLine",
            fields: "alpha.water",
            sets: [{ name: "bottomLine", start: `(0 ${num(0.02 * s)} ${num(0.05 * s)})`, end: `(${num(4 * s)} ${num(0.02 * s)} ${num(0.05 * s)})`, n: 400 }],
          }),
        }),
      ),
      f(
        "system/fvSchemes",
        fvSchemes({
          ddt: "Euler",
          div: `    div(rhoPhi,U)   Gauss linearUpwind grad(U);
    div(phi,alpha)  Gauss vanLeer;
    div(phirb,alpha) Gauss linear;
    div(((rho*nuEff)*dev2(T(grad(U))))) Gauss linear;`,
        }),
      ),
      f(
        "system/fvSolution",
        dict(
          "fvSolution",
          `
solvers
{
    "alpha.water.*"
    {
        nAlphaCorr      2;
        nAlphaSubCycles 1;
        cAlpha          1;

        MULESCorr       yes;
        nLimiterIter    5;

        solver          smoothSolver;
        smoother        symGaussSeidel;
        tolerance       1e-8;
        relTol          0;
    }

    "pcorr.*"
    {
        solver          PCG;
        preconditioner  DIC;
        tolerance       1e-5;
        relTol          0;
    }

    p_rgh
    {
        solver          PCG;
        preconditioner  DIC;
        tolerance       1e-07;
        relTol          0.05;
    }

    p_rghFinal
    {
        $p_rgh;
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

PIMPLE
{
    momentumPredictor   no;
    nOuterCorrectors    1;
    nCorrectors         3;
    nNonOrthogonalCorrectors 0;
}

relaxationFactors
{
    equations
    {
        ".*" 1;
    }
}`,
        ),
      ),
      f("constant/g", dict("g", `dimensions      [0 1 -2 0 0 0 0];\nvalue           (0 -9.81 0);`, "uniformDimensionedVectorField")),
      f(
        "constant/transportProperties",
        dict(
          "transportProperties",
          `
phases          (water air);

water
{
    transportModel  Newtonian;
    nu              ${num(p.nuW)};
    rho             ${num(p.rhoW)};
}

air
{
    transportModel  Newtonian;
    nu              ${num(p.nuA)};
    rho             ${num(p.rhoA)};
}

sigma           ${num(p.sigma)};`,
        ),
      ),
      f("constant/turbulenceProperties", turbProps("laminar")),
      f(
        "0/alpha.water",
        field("scalar", "alpha.water", D.none, uni(0), [
          bc("\"(leftWall|rightWall|lowerWall)\"", { type: "zeroGradient" }),
          bc("atmosphere", { type: "inletOutlet", inletValue: uni(0), value: uni(0) }),
        ]),
      ),
      f(
        "0/U",
        field("vector", "U", D.U, uniV(0, 0, 0), [
          bc("\"(leftWall|rightWall|lowerWall)\"", { type: "noSlip" }),
          bc("atmosphere", { type: "pressureInletOutletVelocity", value: uniV(0, 0, 0) }),
        ]),
      ),
      f(
        "0/p_rgh",
        field("scalar", "p_rgh", D.pAbs, uni(0), [
          bc("\"(leftWall|rightWall|lowerWall)\"", { type: "fixedFluxPressure", value: uni(0) }),
          bc("atmosphere", { type: "totalPressure", p0: uni(0) }),
        ]),
      ),
      f(
        "Allrun",
        allrun(`
runApplication blockMesh
runApplication checkMesh
runApplication setFields
runApplication interFoam
python3 scripts/front_position.py ${num(s)} 9.81
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/front_position.py", front, "python"),
    ];
  },
  geometry: {
    description: "2-D tank 4a × 4a with a small square obstacle on the floor (0.16a wide, 0.33a high) and an initial water column a × 2a in the left corner. Top boundary is open to atmosphere.",
    model: [
      "5 hex blocks leave out the obstacle volume (blockMesh creates the obstacle by omission, patch lowerWall wraps it).",
      "Industry variants: add a vertical wall/dam gate, replace the obstacle with a building footprint (STL from FreeCAD/SketchUp → snappyHexMesh, see P10) or add a sloping beach for run-up.",
      "3-D case: set 0.1 → 1 in the z-vertices, cell count z = 20, replace frontAndBack with walls.",
    ],
    notes: [
      "Refinement factor multiplies all cell counts consistently, so shared faces stay conforming.",
      "setFields uses a slightly oversize box (1.0007 a × 2 a) to avoid partially filled cells at the column wall.",
    ],
    extensions: ["Wave-structure interaction with waves2Foam / olaFlow", "Dynamic mesh refinement (interFoam + adaptive refinement)", "Sloshing tank with prescribed 6-DoF motion", "Eulerian two-phase with population balance (Module 9)"],
  },
  steps: [
    { title: "Unpack", text: "", cmd: "unzip dambreak.zip -d dambreak && cd dambreak && chmod +x Allrun Allclean" },
    { title: "Mesh + initial condition", text: "setFields overwrites 0/alpha.water inside the water column box.", cmd: "blockMesh && checkMesh\nsetFields | tee log.setFields" },
    { title: "Solve", text: "Look at the printed 'Interface Courant Number' — it should stay below maxAlphaCo (1).", cmd: "interFoam | tee log.interFoam\ngrep -E 'Courant|deltaT' log.interFoam | tail -4" },
    { title: "Front position", text: "", cmd: "python3 scripts/front_position.py 0.146 9.81" },
    { title: "Water-volume conservation", text: "Σ α·V should stay constant to 1e-6 relative (MULES is conservative).", cmd: "postProcess -func 'volFieldValue(alpha.water, operation=volIntegrate)' -latestTime" },
  ],
  post: [
    { title: "Free surface rendering", text: "In ParaView: Contour on alpha.water = 0.5, colour by |U|; animate with the 'Time' toolbar and export an MP4 (File → Save Animation)." },
    { title: "Pressure on the obstacle", text: "Add a probe/surfaceFieldValue on the obstacle faces (patch lowerWall) to get impact-pressure peaks; compare to Zhou et al. 1999 experimental data (see references)." },
    { title: "Mesh sensitivity", text: "Run m = 1, 2, 3 and compare the time of impact and jet height; expect first-order convergence of the interface position." },
  ],
  validation: [
    { metric: "Front position vs time", target: "below Ritter bound; slope ≈ 0.55–0.75 × Ritter at τ < 1.5", source: "Martin & Moyce 1952" },
    { metric: "Water volume error", target: "< 10⁻⁶ relative", source: "MULES boundedness (Hirt-Nichols VOF)" },
    { metric: "Max α", target: "≤ 1 + 10⁻⁸", source: "boundedness check in log" },
  ],
  pitfalls: [
    "Large maxCo with MULES explicit sub-cycling blurs the interface – keep maxAlphaCo ≤ 1.",
    "Using p instead of p_rgh BCs at the atmosphere produces spurious velocities – use totalPressure on p_rgh.",
    "Surface-tension spurious currents appear for coarse meshes with σ ≠ 0 – check Ca = μU/σ.",
  ],
  refs: ["hirt1981", "brackbill1992", "martin1952", "greenshields2022", "jasak1996"],
};
export default project;
