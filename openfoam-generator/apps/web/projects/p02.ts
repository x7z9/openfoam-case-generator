import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, forceCoeffs, fvSchemes, num, uni, uniV, D, fmt, turbProps, transport } from "@/lib/site/foam";

const strouhal = `#!/usr/bin/env python3
"""Cylinder wake post-processing: <Cd>, Cl_rms and Strouhal number from forceCoeffs.
usage: python3 scripts/strouhal.py <D> <U> [t_start]"""
import sys, glob
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

D, U = float(sys.argv[1]), float(sys.argv[2])
rows, names = [], None
for fn in sorted(glob.glob("postProcessing/forceCoeffs1/*/coefficient.dat")):
    hdr = [l for l in open(fn) if l.startswith("#")][-1].lstrip("#").split()
    names = hdr
    rows.append(np.loadtxt(fn, comments="#"))
d = np.vstack(rows)
t, cd, cl = d[:, names.index("Time")], d[:, names.index("Cd")], d[:, names.index("Cl")]
t0 = float(sys.argv[3]) if len(sys.argv) > 3 else t[0] + 0.5 * (t[-1] - t[0])
m = t >= t0
tu = np.linspace(t[m][0], t[m][-1], 1 << 14)           # uniform resampling (adaptive time step!)
clu, cdu = np.interp(tu, t, cl), np.interp(tu, t, cd)
sig = (clu - clu.mean()) * np.hanning(len(tu))
n_fft = len(tu) * 8                                       # zero-padding => finer frequency grid
spec = np.abs(np.fft.rfft(sig, n_fft))
freq = np.fft.rfftfreq(n_fft, d=tu[1] - tu[0])
fs = freq[np.argmax(spec[1:]) + 1]
St = fs * D / U
print(f"window            : t in [{tu[0]:.1f}, {tu[-1]:.1f}]  ({(tu[-1]-tu[0])*fs:.1f} shedding periods)")
print(f"<Cd>              = {cdu.mean():.4f}")
print(f"Cl_rms            = {np.sqrt(np.mean((clu-clu.mean())**2)):.4f}   (Cl_max = {np.max(np.abs(clu)):.4f})")
print(f"Strouhal St       = {St:.4f}")
fig, ax = plt.subplots(1, 2, figsize=(9, 3.2))
ax[0].plot(t, cl, lw=.8, label="Cl"); ax[0].plot(t, cd, lw=.8, label="Cd"); ax[0].axvline(t0, c="k", ls=":")
ax[0].set_xlabel("t"); ax[0].legend(); ax[0].grid(alpha=.3)
ax[1].semilogy(freq * D / U, spec / spec.max()); ax[1].set_xlim(0, 0.6); ax[1].set_xlabel("St"); ax[1].grid(alpha=.3)
plt.tight_layout(); plt.savefig("cylinder_forces.png", dpi=180)
`;

const project: Project = {
  id: "cylinder",
  code: "P02",
  title: "Vortex shedding behind a circular cylinder",
  subtitle: "Unsteady laminar wake, O-grid blockMesh with arc edges, Strouhal & force coefficients",
  category: "Unsteady external flow",
  level: "Intermediate",
  solver: "pimpleFoam",
  hours: "5–6 h",
  cells: "16 k (default)",
  industry: "Bluff-body aerodynamics: heat-exchanger tubes, offshore risers, chimneys, bridge cables, mast & antenna loading, flow-metering vortex shedding meters.",
  summary:
    "A parametric four-block O-grid with true circular arcs resolves the cylinder wall; the far field is circular so no corner blocks are needed. The case tests transient accuracy (2nd-order backward time scheme, adaptive Δt), force-coefficient function objects and spectral analysis (FFT) for the Strouhal number.",
  objectives: [
    "Generate a curved-edge multi-block mesh with arc edges and radial grading.",
    "Configure forceCoeffs correctly (rhoInf for kinematic pressure, reference length/area).",
    "Extract St, ⟨Cd⟩ and Cl_rms using windowed FFT on adaptive-time-step data.",
    "Understand why 2-D laminar simulation is only valid up to Re ≈ 190 (mode-A 3-D instability).",
  ],
  physics: [
    "Von Kármán vortex street: absolute instability of the near wake above Re_crit ≈ 47 (Hopf bifurcation).",
    "At Re = 100 the wake is periodic and 2-D: St ≈ 0.165, ⟨Cd⟩ ≈ 1.33, Cl amplitude ≈ 0.33.",
  ],
  equations: [
    { label: "Strouhal number", tex: "St=\\frac{f_s D}{U_\\infty}" },
    { label: "Fey et al. (1998) correlation", tex: "St=0.2684-\\frac{1.0356}{\\sqrt{Re}},\\quad 47<Re<2\\times10^{5}" },
    { label: "Drag / lift coefficient", tex: "C_{d,l}=\\frac{F_{x,y}}{\\tfrac12\\rho U_\\infty^2\\,D\\,\\ell_z}" },
    { label: "Vorticity transport (2-D)", tex: "\\frac{\\partial\\omega}{\\partial t}+\\mathbf{u}\\cdot\\nabla\\omega=\\nu\\nabla^2\\omega" },
    { label: "Second-order backward (BDF2) time scheme", tex: "\\frac{\\partial \\phi}{\\partial t}\\approx\\frac{3\\phi^{n+1}-4\\phi^{n}+\\phi^{n-1}}{2\\Delta t}" },
  ],
  params: [
    { key: "Re", label: "Reynolds number", value: 100, min: 20, max: 190, step: 5, hint: "laminar 2-D: 47 < Re < 190" },
    { key: "D", label: "Cylinder diameter", unit: "m", value: 1, min: 0.001, max: 10, step: 0.001 },
    { key: "U", label: "Free-stream velocity", unit: "m/s", value: 1, min: 0.01, max: 100, step: 0.01 },
    { key: "Rfar", label: "Far-field radius", unit: "D", value: 15, min: 8, max: 40, step: 1 },
    { key: "Nr", label: "Radial cells", value: 100, min: 40, max: 250, step: 5, int: true, group: "Mesh" },
    { key: "Nt", label: "Cells per 90° arc", value: 40, min: 16, max: 100, step: 2, int: true, group: "Mesh" },
    { key: "ER", label: "Radial expansion (last/first)", value: 100, min: 5, max: 400, step: 5, group: "Mesh" },
    { key: "tEnd", label: "End time", unit: "D/U", value: 200, min: 50, max: 600, step: 10 },
    { key: "maxCo", label: "Max Courant number", value: 0.8, min: 0.2, max: 1.5, step: 0.1 },
  ],
  derived: (p) => {
    const R = p.D / 2,
      Ro = p.Rfar * p.D,
      nu = (p.U * p.D) / p.Re;
    const r = Math.pow(p.ER, 1 / (p.Nr - 1));
    const h1 = ((Ro - R) * (r - 1)) / (Math.pow(r, p.Nr) - 1);
    const St = 0.2684 - 1.0356 / Math.sqrt(p.Re);
    const T = p.D / (St * p.U);
    return [
      { label: "Kinematic viscosity ν", value: `${fmt(nu)} m²/s` },
      { label: "Total cells", value: String(4 * p.Nr * p.Nt) },
      { label: "First cell height", value: `${fmt(h1 / p.D, 3)} D`, note: "target ≲ 0.01 D at Re=100", warn: h1 / p.D > 0.02 },
      { label: "Wall-cell ratio r", value: fmt(r, 4), warn: r > 1.12, note: r > 1.12 ? "reduce ER or add radial cells" : "" },
      { label: "Expected St (Fey)", value: fmt(St, 3) },
      { label: "Shedding periods in run", value: fmt(p.tEnd / (T / (p.D / p.U)), 3), warn: p.tEnd * (p.D / p.U) / T < 25 },
      { label: "Re_crit warning", value: p.Re > 190 ? "3-D regime" : "2-D valid", warn: p.Re > 190 },
    ];
  },
  files: (p) => {
    const R = p.D / 2,
      Ro = p.Rfar * p.D,
      nu = (p.U * p.D) / p.Re,
      d = 0.1 * p.D,
      zm = -d / 2,
      zp = d / 2,
      a = R * Math.SQRT1_2,
      b = Ro * Math.SQRT1_2,
      tc = p.D / p.U,
      tEnd = p.tEnd * tc;
    const V = (x: number, y: number, z: number) => `    (${num(x)} ${num(y)} ${num(z)})`;
    const verts = [
      [a, -a],
      [a, a],
      [-a, a],
      [-a, -a],
      [b, -b],
      [b, b],
      [-b, b],
      [-b, -b],
    ];
    const vertexList = [...verts.map(([x, y]) => V(x, y, zm)), ...verts.map(([x, y]) => V(x, y, zp))].join("\n");
    const arcs = (zz: number, off: number) =>
      [
        `    arc ${0 + off} ${1 + off} (${num(R)} 0 ${num(zz)})`,
        `    arc ${1 + off} ${2 + off} (0 ${num(R)} ${num(zz)})`,
        `    arc ${2 + off} ${3 + off} (${num(-R)} 0 ${num(zz)})`,
        `    arc ${3 + off} ${0 + off} (0 ${num(-R)} ${num(zz)})`,
        `    arc ${4 + off} ${5 + off} (${num(Ro)} 0 ${num(zz)})`,
        `    arc ${5 + off} ${6 + off} (0 ${num(Ro)} ${num(zz)})`,
        `    arc ${6 + off} ${7 + off} (${num(-Ro)} 0 ${num(zz)})`,
        `    arc ${7 + off} ${4 + off} (0 ${num(-Ro)} ${num(zz)})`,
      ].join("\n");
    const blk = (a1: string) => `    hex (${a1}) (${p.Nr} ${p.Nt} 1) simpleGrading (${num(p.ER)} 1 1)`;
    const blockMesh = dict(
      "blockMeshDict",
      `
// O-grid: 4 blocks (right, top, left, bottom). Local x = radial (cylinder -> far field), local y = tangential.
scale   1;

vertices
(
${vertexList}
);

blocks
(
${blk("0 4 5 1 8 12 13 9")}
${blk("1 5 6 2 9 13 14 10")}
${blk("2 6 7 3 10 14 15 11")}
${blk("3 7 4 0 11 15 12 8")}
);

edges
(
${arcs(zm, 0)}
${arcs(zp, 8)}
);

boundary
(
    inlet
    {
        type patch;
        faces ((6 7 15 14));
    }
    outlet
    {
        type patch;
        faces ((4 5 13 12));
    }
    top
    {
        type patch;
        faces ((5 6 14 13));
    }
    bottom
    {
        type patch;
        faces ((7 4 12 15));
    }
    cylinder
    {
        type wall;
        faces ((0 1 9 8) (1 2 10 9) (2 3 11 10) (3 0 8 11));
    }
    frontAndBack
    {
        type empty;
        faces
        (
            (0 4 5 1) (1 5 6 2) (2 6 7 3) (3 7 4 0)
            (8 9 13 12) (9 10 14 13) (10 11 15 14) (11 8 12 15)
        );
    }
);

mergePatchPairs
(
);`,
    );
    return [
      f("system/blockMeshDict", blockMesh),
      f(
        "system/controlDict",
        controlDict({
          app: "pimpleFoam",
          endTime: tEnd,
          deltaT: 0.005 * tc,
          writeControl: "adjustableRunTime",
          writeInterval: tEnd / 20,
          adjust: true,
          maxCo: p.maxCo,
          maxDeltaT: 0.02 * tc,
          format: "binary",
          functions: forceCoeffs({
            patches: "cylinder",
            magU: p.U,
            lRef: p.D,
            aRef: p.D * d,
            lift: "(0 1 0)",
            drag: "(1 0 0)",
          }),
        }),
      ),
      f(
        "system/fvSchemes",
        fvSchemes({
          ddt: "backward",
          div: `    default         none;
    div(phi,U)      Gauss linearUpwind grad(U);
    div((nuEff*dev2(T(grad(U))))) Gauss linear;`,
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
        solver          GAMG;
        smoother        GaussSeidel;
        tolerance       1e-07;
        relTol          0.01;
    }

    pFinal
    {
        $p;
        relTol          0;
    }

    "U.*"
    {
        solver          smoothSolver;
        smoother        symGaussSeidel;
        tolerance       1e-08;
        relTol          0;
    }
}

PIMPLE
{
    momentumPredictor   yes;
    nOuterCorrectors    1;
    nCorrectors         2;
    nNonOrthogonalCorrectors 1;
}`,
        ),
      ),
      f("constant/transportProperties", transport(nu)),
      f("constant/turbulenceProperties", turbProps("laminar")),
      f(
        "0/U",
        field("vector", "U", D.U, uniV(p.U, 0.05 * p.U, 0), [
          bc("inlet", { type: "fixedValue", value: uniV(p.U, 0, 0) }),
          bc("outlet", { type: "inletOutlet", inletValue: uniV(0, 0, 0), value: uniV(p.U, 0, 0) }),
          bc("\"(top|bottom)\"", { type: "slip" }),
          bc("cylinder", { type: "noSlip" }),
        ]),
      ),
      f(
        "0/p",
        field("scalar", "p", D.p, uni(0), [
          bc("inlet", { type: "zeroGradient" }),
          bc("outlet", { type: "fixedValue", value: uni(0) }),
          bc("\"(top|bottom)\"", { type: "zeroGradient" }),
          bc("cylinder", { type: "zeroGradient" }),
        ]),
      ),
      f(
        "Allrun",
        allrun(`
runApplication blockMesh
runApplication checkMesh
runApplication pimpleFoam
python3 scripts/strouhal.py ${num(p.D)} ${num(p.U)}
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/strouhal.py", strouhal, "python"),
    ];
  },
  geometry: {
    description:
      "Circular cylinder (D) at the centre of a circular computational domain of radius Rfar·D. Four hex blocks: each spans 90° with arcs on both the wall and the far field. Thickness = 0.1 D (one cell, empty patches).",
    model: [
      "2-D analytic geometry — no CAD file needed; the arcs are blockMesh 'arc' edges (exact circle, not a polygon).",
      "Alternative with CAD: draw the same domain in Gmsh (.geo: Circle + Extrude {0,0,d} Layers{1} Recombine) and import with gmshToFoam (see P04 notes on tools).",
      "Real-world variant: tube bundle, rotate/offset the cylinder, add a splitter plate (wake control).",
    ],
    notes: [
      "Inlet/outlet are quadrants of the circular boundary. For Re ≤ 190 a 15 D radius gives < 1 % blockage error on St.",
      "Vertex numbering: 0–3 inner (45° steps from 315°), 4–7 outer; +8 for the z+ plane. Each hex is (inner outer outer inner | ...) with radial = local x.",
    ],
    extensions: ["Square cylinder / rotated square (P02 with 8-block mesh)", "Cylinder with rotating motion (Magnus effect) – movingWallVelocity", "Move to P09: let the cylinder oscillate (VIV)"],
    external: [{ label: "Gmsh – open-source mesh generator", url: "https://gmsh.info" }],
  },
  steps: [
    { title: "Unpack & set environment", text: "", cmd: "source /usr/lib/openfoam/openfoam2312/etc/bashrc\nunzip cylinder.zip -d cylinder && cd cylinder && chmod +x Allrun Allclean" },
    { title: "Generate and verify the mesh", text: "checkMesh should report max non-orthogonality < 20° and aspect ratio < 200. Open the mesh in ParaView (Surface With Edges) to verify first-layer clustering.", cmd: "blockMesh | tee log.blockMesh\ncheckMesh -allGeometry -allTopology | tee log.checkMesh" },
    { title: "Run the transient solver", text: "Monitor Courant number (≈ maxCo) and the lift coefficient while running.", cmd: "pimpleFoam > log.pimpleFoam &\ntail -f log.pimpleFoam | grep -E '^Time|Courant'" },
    { title: "Live force monitor", text: "Cl should start oscillating after t ≈ 30–60 D/U and settle to a constant amplitude by t ≈ 100.", cmd: "gnuplot -persist -e \"plot 'postProcessing/forceCoeffs1/0/coefficient.dat' u 1:4 w l\"" },
    { title: "Quantify St, Cd, Cl_rms", text: "FFT with Hann window over the second half of the signal.", cmd: "python3 scripts/strouhal.py 1 1" },
    { title: "Or run everything", text: "", cmd: "./Allrun" },
  ],
  post: [
    { title: "Vorticity & Q-criterion", text: "Write vorticity and Q at the final time then colour in ParaView (diverging map ±2 U/D).", cmd: "postProcess -func vorticity -latestTime\npostProcess -func Q -latestTime" },
    { title: "Mean flow", text: "Add a fieldAverage function object (see Module 6) over ≥ 20 periods; the recirculation length L_r/D ≈ 1.4 at Re=100." },
    { title: "Mesh & domain study", text: "Repeat with Rfar = 10, 15, 25 and Nr/Nt doubled; report ΔSt and ΔCd (target < 1 %)." },
  ],
  validation: [
    { metric: "Strouhal number (Re = 100)", target: "0.164 – 0.166", source: "Williamson 1989; Fey et al. 1998" },
    { metric: "Mean drag coefficient", target: "1.32 – 1.35", source: "Henderson 1995 / Park et al. 1998" },
    { metric: "Cl_rms", target: "≈ 0.23 (amplitude ≈ 0.33)", source: "Park et al. 1998, Posdziech & Grundmann 2001" },
  ],
  pitfalls: [
    "A perfectly symmetric start may delay shedding for hundreds of time units: the initial 5 % transverse velocity in 0/U seeds the instability.",
    "forceCoeffs needs rhoInf because pimpleFoam pressure is kinematic (p/ρ).",
    "Never FFT non-uniform time-step data directly – resample first (the script does).",
  ],
  refs: ["williamson1996", "fey1998", "ferziger2020", "greenshields2022", "jasak1996"],
};
export default project;
