import type { Project, CaseFile } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, fvSchemes, num, setsFO, uni, uniV, D, fmt, vec } from "@/lib/site/foam";

type V = Record<string, string | number>;

/** Complete icoFoam cavity case. Values may be numbers or @@PLACEHOLDERS@@ (used by Project 11). */
export function cavityFiles(v: V): CaseFile[] {
  return [
    f(
      "system/blockMeshDict",
      dict(
        "blockMeshDict",
        `
scale   1;

vertices
(
    (0 0 0)
    (${v.L} 0 0)
    (${v.L} ${v.H} 0)
    (0 ${v.H} 0)
    (0 0 ${v.D})
    (${v.L} 0 ${v.D})
    (${v.L} ${v.H} ${v.D})
    (0 ${v.H} ${v.D})
);

blocks
(
    hex (0 1 2 3 4 5 6 7) (${v.NX} ${v.NY} 1) simpleGrading (1 1 1)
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
      ),
    ),
    f(
      "system/controlDict",
      controlDict({
        app: "icoFoam",
        endTime: String(v.TEND),
        deltaT: String(v.DT),
        writeControl: "runTime",
        writeInterval: String(v.WI),
        functions: setsFO({
          name: "centerlines",
          fields: "U",
          sets: [
            { name: "vertical", start: `(${v.XM} 0 ${v.ZM})`, end: `(${v.XM} ${v.H} ${v.ZM})`, n: 201 },
            { name: "horizontal", start: `(0 ${v.YM} ${v.ZM})`, end: `(${v.L} ${v.YM} ${v.ZM})`, n: 201 },
          ],
        }),
      }),
    ),
    f(
      "system/fvSchemes",
      fvSchemes({
        ddt: "Euler",
        div: `    default         none;
    div(phi,U)      Gauss linearUpwind grad(U);`,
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
    f("constant/transportProperties", dict("transportProperties", `nu              ${v.NU};`)),
    f(
      "0/U",
      field("vector", "U", D.U, uniV(0, 0, 0), [
        bc("movingWall", { type: "fixedValue", value: uniV(String(v.U), 0, 0) }),
        bc("fixedWalls", { type: "noSlip" }),
      ]),
    ),
    f(
      "0/p",
      field("scalar", "p", D.p, uni(0), [
        bc("movingWall", { type: "zeroGradient" }),
        bc("fixedWalls", { type: "zeroGradient" }),
      ]),
    ),
  ];
}

export const cavityAllrun = allrun(`
runApplication blockMesh
runApplication checkMesh
runApplication icoFoam
`);

const ghia = `#!/usr/bin/env python3
"""Compare OpenFOAM lid-driven-cavity centre-line u(y) with Ghia, Ghia & Shin (1982), Table I.
usage (from case root):  python3 scripts/ghia_compare.py <Re> [U_lid]"""
import sys, glob
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

Re = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
Ulid = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0

# Ghia et al. (1982) Table I: u-velocity on the vertical centre-line x = 0.5
y_g = np.array([1.0, .9766, .9688, .9609, .9531, .8516, .7344, .6172, .5, .4531, .2813, .1719, .1016, .0703, .0625, .0547, 0.0])
u_g = {
    100:  [1.0, .84123, .78871, .73722, .68717, .23151, .00332, -.13641, -.20581, -.21090, -.15662, -.10150, -.06434, -.04775, -.04192, -.03717, 0.0],
    400:  [1.0, .75837, .68439, .61756, .55892, .29093, .16256, .02135, -.11477, -.17119, -.32726, -.24299, -.14612, -.10338, -.09266, -.08186, 0.0],
    1000: [1.0, .65928, .57492, .51117, .46604, .33304, .18719, .05702, -.06080, -.10648, -.27805, -.38289, -.29730, -.22220, -.20196, -.18109, 0.0],
}
if Re not in u_g:
    sys.exit("Reference data embedded for Re = 100, 400, 1000 only")

tdir = sorted(glob.glob("postProcessing/centerlines/*"), key=lambda s: float(s.split("/")[-1]))[-1]
fn = glob.glob(tdir + "/vertical*.xy")[0]
d = np.loadtxt(fn)                       # columns: x y z Ux Uy Uz
y = d[:, 1] / d[:, 1].max()
u = d[:, 3] / Ulid
u_i = np.interp(y_g, y, u)
rms = np.sqrt(np.mean((u_i - np.array(u_g[Re])) ** 2))
print(f"time dir        : {tdir}")
print(f"RMS(u_foam-u_Ghia) = {rms:.4e}   max|diff| = {np.max(np.abs(u_i - np.array(u_g[Re]))):.4e}")
print("min u/U  OpenFOAM = %.4f   Ghia = %.4f" % (u.min(), min(u_g[Re])))

plt.figure(figsize=(4.2, 5))
plt.plot(u, y, "-", lw=1.6, label="OpenFOAM icoFoam")
plt.plot(u_g[Re], y_g, "o", mfc="none", label="Ghia et al. 1982")
plt.xlabel("u / U_lid"); plt.ylabel("y / L"); plt.title(f"Cavity, Re = {Re}")
plt.legend(); plt.grid(alpha=.3); plt.tight_layout(); plt.savefig("ghia_comparison.png", dpi=180)
print("saved ghia_comparison.png")
`;

const project: Project = {
  id: "cavity",
  code: "P01",
  title: "Lid-driven cavity — verification & validation",
  subtitle: "Incompressible laminar flow, PISO, benchmark against Ghia et al. (1982)",
  category: "Verification",
  level: "Intermediate",
  solver: "icoFoam",
  hours: "3–4 h",
  cells: "4 k (default)",
  industry: "Foundation for every CFD verification workflow: code-to-benchmark comparison, mesh and time-step sensitivity, solver-settings audit.",
  summary:
    "The canonical first test of any incompressible Navier–Stokes solver. You build a parametric blockMesh, run transient PISO to steady state, extract centre-line velocity profiles with a sampling function object and quantify the error against the tabulated reference solution.",
  objectives: [
    "Create a fully parametric blockMesh case and understand hex block topology.",
    "Choose time-step from Courant number and judge cell-Péclet limits for convection schemes.",
    "Use sampling function objects (no manual post-processing) and quantify error vs. benchmark data.",
    "Perform a three-grid study and compute observed order of accuracy (see Calculators → GCI).",
  ],
  physics: [
    "Steady, laminar, incompressible, isothermal flow in a square enclosure driven by a lid moving at constant speed.",
    "Re = U L / ν controls the number and size of secondary corner vortices; flow is steady and 2-D up to Re ≈ 8000–10000.",
  ],
  equations: [
    { label: "Continuity", tex: "\\nabla\\!\\cdot\\!\\mathbf{u}=0" },
    { label: "Momentum", tex: "\\frac{\\partial \\mathbf{u}}{\\partial t}+\\nabla\\!\\cdot(\\mathbf{u}\\mathbf{u})=-\\nabla p+\\nu\\nabla^2\\mathbf{u}" },
    { label: "Reynolds number", tex: "Re=\\frac{U_{lid}\\,L}{\\nu}" },
    { label: "PISO pressure equation", tex: "\\nabla\\!\\cdot\\!\\left(\\frac{1}{a_P}\\nabla p\\right)=\\nabla\\!\\cdot\\!\\left(\\frac{\\mathbf{H}(\\mathbf{u})}{a_P}\\right)" },
    { label: "Cell Péclet number", tex: "Pe_\\Delta=\\frac{U\\,\\Delta x}{\\nu}\\;(\\le 2\\ \\text{for central differencing})" },
  ],
  params: [
    { key: "L", label: "Cavity side length", unit: "m", value: 0.1, min: 0.01, max: 1, step: 0.01 },
    { key: "U", label: "Lid velocity", unit: "m/s", value: 1, min: 0.1, max: 10, step: 0.1 },
    { key: "Re", label: "Reynolds number", value: 1000, min: 10, max: 5000, step: 50, hint: "Ghia data embedded for 100, 400, 1000" },
    { key: "N", label: "Cells per direction", value: 64, min: 16, max: 256, step: 8, int: true },
    { key: "Co", label: "Target Courant number", value: 0.5, min: 0.1, max: 1, step: 0.05 },
    { key: "tConv", label: "Run length", unit: "L/U", value: 30, min: 5, max: 200, step: 5, hint: "≥ 25 convective times for Re ≤ 1000" },
  ],
  derived: (p) => {
    const nu = (p.U * p.L) / p.Re;
    const dx = p.L / p.N;
    const dt = Number(((p.Co * dx) / p.U).toPrecision(3));
    const tEnd = (p.tConv * p.L) / p.U;
    const pe = (p.U * dx) / nu;
    return [
      { label: "Kinematic viscosity ν", value: `${fmt(nu)} m²/s` },
      { label: "Cell size Δx", value: `${fmt(dx)} m` },
      { label: "Time step Δt", value: `${fmt(dt)} s`, note: "Δt = Co·Δx/U" },
      { label: "End time", value: `${fmt(tEnd)} s`, note: `${Math.ceil(tEnd / dt)} steps` },
      { label: "Cell Péclet", value: fmt(pe, 3), warn: pe > 20, note: pe > 20 ? "linearUpwind (2nd order, bounded) is used – plain central differencing would oscillate" : "" },
    ];
  },
  files: (p) => {
    const nu = (p.U * p.L) / p.Re;
    const dx = p.L / p.N;
    const dt = Number(((p.Co * dx) / p.U).toPrecision(3));
    const tEnd = (p.tConv * p.L) / p.U;
    return [
      ...cavityFiles({
        L: num(p.L),
        H: num(p.L),
        D: num(p.L * 0.1),
        NX: p.N,
        NY: p.N,
        U: num(p.U),
        NU: num(nu),
        DT: num(dt),
        TEND: num(tEnd),
        WI: num(tEnd / 10),
        XM: num(p.L / 2),
        YM: num(p.L / 2),
        ZM: num(p.L * 0.05),
      }),
      f("Allrun", cavityAllrun, "bash"),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/ghia_compare.py", ghia, "python"),
    ];
  },
  geometry: {
    description:
      "A unit square (depth 0.1 L, one cell thick, front/back = empty). A single hex block; the top face is the moving wall. No CAD required.",
    model: [
      "2-D: square L×L. 3-D extension: cube with 3 cells added in z and front/back converted to walls (Re ≥ 1000 shows strong 3-D Taylor–Görtler instability).",
      "Open-source geometry route: not needed – blockMesh is exact. To practise CAD→mesh, draw a 0.1 m square in FreeCAD/Gmsh and export STL for snappyHexMesh (Module 4).",
    ],
    notes: [
      "Vertex order must be right-handed: (0 1 2 3) counter-clockwise at z=0, (4 5 6 7) at z=D directly above.",
      "Use simpleGrading (4 4 1) with 2 blocks if you want wall clustering for Re > 3000.",
    ],
    extensions: ["Cavity with aspect ratio AR ≠ 1 (see P11)", "Non-Newtonian lid-driven cavity (Carreau) using pimpleFoam", "3-D cavity with LES (Module 5)"],
    external: [{ label: "OpenFOAM tutorial: incompressibleIcoFoam/cavity", url: "https://www.openfoam.com/documentation/tutorial-guide/2-incompressible-flow/2.1-lid-driven-cavity-flow" }],
  },
  steps: [
    { title: "Load OpenFOAM and unpack the case", text: "Source the environment, then unzip the case you downloaded from the Case Files tab.", cmd: "source /usr/lib/openfoam/openfoam2312/etc/bashrc\nunzip cavity.zip -d cavity && cd cavity\nchmod +x Allrun Allclean" },
    { title: "Mesh", text: "blockMesh builds the structured grid; checkMesh must report 'Mesh OK' (max non-orthogonality 0, max skewness 0).", cmd: "blockMesh | tee log.blockMesh\ncheckMesh | tail -20" },
    { title: "Solve", text: "icoFoam is transient; the Courant number printed in the log should stay ≈ your target.", cmd: "icoFoam | tee log.icoFoam\ngrep 'Courant Number' log.icoFoam | tail -3" },
    { title: "Check convergence to steady state", text: "Plot residuals and watch the max |u| in the cavity. Steady when Δ(centreline u) < 1e-4 between write times.", cmd: "foamLog log.icoFoam && gnuplot -persist -e \"set logscale y; plot 'logs/pFinalRes_0' w l, 'logs/Ux_0' w l\"" },
    { title: "Compare with benchmark", text: "The sampling function object already wrote the centre-lines during the run.", cmd: "python3 scripts/ghia_compare.py 1000 1.0" },
    { title: "Or run everything", text: "", cmd: "./Allrun" },
  ],
  post: [
    { title: "ParaView streamlines", text: "Open case.foam → Stream Tracer (Seed: Line, 100 points) coloured by |U|. Look for the primary vortex centre at (0.5313, 0.5625) for Re = 1000 and the two bottom corner eddies.", cmd: "paraview case.foam" },
    { title: "Stream function ψ", text: "Compute ψ from vorticity with the built-in function object; ψ_min at Re=1000 is −0.1179.", cmd: "postProcess -func vorticity -latestTime" },
    { title: "Grid convergence", text: "Run N = 32, 64, 128 and feed u_min at the vertical centre-line into the GCI calculator (Roache 1994)." },
  ],
  validation: [
    { metric: "u_min on vertical centre-line (Re=1000)", target: "−0.3829 (at y/L=0.1719)", source: "Ghia et al. 1982" },
    { metric: "Primary vortex centre (Re=1000)", target: "(0.5313, 0.5625)", source: "Ghia et al. 1982" },
    { metric: "RMS error vs Ghia (N=128)", target: "< 1×10⁻²", source: "course acceptance criterion" },
  ],
  pitfalls: [
    "Setting pRefCell/pRefValue is mandatory (all-Neumann pressure) – otherwise the matrix is singular.",
    "Do not use pimpleFoam with Co ≫ 1 and a first-order Euler scheme when comparing to a steady benchmark.",
    "Lid corner singularity makes wall shear stress mesh-dependent – compare velocities, not stresses.",
  ],
  refs: ["ghia1982", "ferziger2020", "issa1986", "roache1994", "greenshields2022"],
};
export default project;
export { vec };
