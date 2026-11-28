import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, fvSchemes, num, setsFO, uni, uniV, D, fmt, solveGrading, yPlusHeight, turbProps, transport } from "@/lib/site/foam";

const reatt = `#!/usr/bin/env python3
"""Reattachment length from the near-floor streamwise velocity profile.
usage: python3 scripts/reattachment.py <H>"""
import sys, glob
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

H = float(sys.argv[1])
tdir = sorted(glob.glob("postProcessing/floor/*"), key=lambda s: float(s.split("/")[-1]))[-1]
d = np.loadtxt(glob.glob(tdir + "/floor*.xy")[0])      # x y z Ux Uy Uz
x, ux = d[:, 0] / H, d[:, 3]
neg = np.where(ux < 0)[0]
if len(neg) == 0:
    sys.exit("No reverse flow found - check mesh/solution")
i = neg[0]
j = i + np.where(ux[i:] >= 0)[0][0]                       # first zero up-crossing after the bubble starts
xr = x[j - 1] + (0 - ux[j - 1]) * (x[j] - x[j - 1]) / (ux[j] - ux[j - 1])
print(f"x_R / H = {xr:.2f}     (experiment: 6.26 +/- 0.10, Driver & Seegmiller 1985)")
plt.figure(figsize=(6, 3)); plt.plot(x, ux, lw=1.2); plt.axhline(0, c="k", lw=.6); plt.axvline(xr, c="r", ls="--")
plt.xlabel("x / H"); plt.ylabel("Ux [m/s] near floor"); plt.grid(alpha=.3); plt.tight_layout(); plt.savefig("reattachment.png", dpi=180)
`;

const project: Project = {
  id: "bfs",
  code: "P03",
  title: "Turbulent backward-facing step",
  subtitle: "RANS k–ω SST with wall functions, graded multi-block mesh, y⁺ design, reattachment length",
  category: "RANS turbulence",
  level: "Advanced",
  solver: "simpleFoam",
  hours: "6–8 h",
  cells: "~ 24 k (default)",
  industry: "Separation & reattachment: diffusers, combustor dump planes, HVAC ducts, automotive underbody, turbine-blade passages. Standard NASA TMR & ERCOFTAC validation case.",
  summary:
    "A graded three-block mesh is generated from first-cell height computed to meet a target y⁺. Inlet turbulence (k, ω) is estimated from intensity & length scale, the SST model is run to convergence with SIMPLEC, and the reattachment point is extracted and compared with Driver & Seegmiller.",
  objectives: [
    "Design a boundary-layer mesh from a target y⁺ using a flat-plate friction estimate.",
    "Set RANS inlet turbulence (k, ω) from intensity and length-scale and understand wall-function BCs.",
    "Run steady SIMPLEC with residual control; monitor wall shear stress and y⁺.",
    "Quantify separation bubble length and diagnose model/inlet sensitivity.",
  ],
  physics: [
    "Boundary layer separates at the sharp step edge, forms a free shear layer, reattaches after ≈ 6–7 H and relaxes slowly.",
    "Re_H = U H / ν ≈ 3.7×10⁴ (ER = 1.125). Reattachment is sensitive to the inlet boundary-layer thickness and the turbulence closure.",
  ],
  equations: [
    { label: "RANS momentum", tex: "\\frac{\\partial\\bar{\\mathbf u}}{\\partial t}+\\nabla\\!\\cdot(\\bar{\\mathbf u}\\bar{\\mathbf u})=-\\nabla\\bar p+\\nabla\\!\\cdot\\!\\left[(\\nu+\\nu_t)\\,(\\nabla\\bar{\\mathbf u}+\\nabla\\bar{\\mathbf u}^{T})\\right]" },
    { label: "SST k-equation", tex: "\\frac{Dk}{Dt}=\\tilde P_k-\\beta^{*}k\\omega+\\nabla\\!\\cdot[(\\nu+\\sigma_k\\nu_t)\\nabla k]" },
    { label: "SST ω-equation", tex: "\\frac{D\\omega}{Dt}=\\alpha S^2-\\beta\\omega^2+\\nabla\\!\\cdot[(\\nu+\\sigma_\\omega\\nu_t)\\nabla\\omega]+2(1-F_1)\\frac{\\sigma_{\\omega2}}{\\omega}\\nabla k\\!\\cdot\\!\\nabla\\omega" },
    { label: "Eddy viscosity (Bradshaw limiter)", tex: "\\nu_t=\\frac{a_1 k}{\\max(a_1\\omega,\\;S F_2)}" },
    { label: "Inlet k and ω", tex: "k=\\tfrac32 (U I)^2,\\qquad \\omega=\\frac{\\sqrt k}{C_\\mu^{1/4}\\,\\ell}" },
    { label: "y⁺ and friction velocity", tex: "y^{+}=\\frac{u_\\tau y}{\\nu},\\; u_\\tau=U\\sqrt{C_f/2},\\; C_f\\approx0.026\\,Re_x^{-1/7}" },
  ],
  params: [
    { key: "H", label: "Step height", unit: "m", value: 0.0127, min: 0.001, max: 1, step: 0.0001 },
    { key: "ERx", label: "Expansion ratio", value: 1.125, min: 1.05, max: 2, step: 0.005, hint: "Driver & Seegmiller: 1.125" },
    { key: "U", label: "Inlet velocity", unit: "m/s", value: 44.2, min: 1, max: 200, step: 0.1 },
    { key: "nu", label: "Kinematic viscosity", unit: "m²/s", value: 1.5e-5, min: 1e-7, max: 1e-3, step: 1e-6 },
    { key: "TI", label: "Inlet turbulence intensity", unit: "%", value: 1, min: 0.1, max: 10, step: 0.1 },
    { key: "Lu", label: "Upstream length", unit: "H", value: 10, min: 4, max: 30, step: 1, group: "Domain" },
    { key: "Ld", label: "Downstream length", unit: "H", value: 40, min: 20, max: 80, step: 1, group: "Domain" },
    { key: "yPlus", label: "Target y⁺ (first cell)", value: 30, min: 1, max: 100, step: 1, group: "Mesh", hint: "30 → wall functions; 1 → low-Re (raise nyA)" },
    { key: "nyA", label: "Cells across inlet channel", value: 80, min: 40, max: 300, step: 2, int: true, group: "Mesh" },
    { key: "nyC", label: "Cells below step", value: 40, min: 10, max: 150, step: 2, int: true, group: "Mesh" },
    { key: "nxA", label: "Cells upstream", value: 40, min: 10, max: 150, step: 1, int: true, group: "Mesh" },
    { key: "nxB", label: "Cells downstream", value: 200, min: 60, max: 600, step: 2, int: true, group: "Mesh" },
    { key: "iters", label: "Max iterations", value: 3000, min: 500, max: 10000, step: 500 },
  ],
  derived: (p) => {
    const hin = p.H / (p.ERx - 1);
    const Lu = p.Lu * p.H;
    const { y, ut } = yPlusHeight(p.U, p.nu, Lu, p.yPlus);
    const gA = solveGrading(hin / 2, p.nyA / 2, y);
    const gC = solveGrading(p.H / 2, p.nyC / 2, y);
    const k = 1.5 * Math.pow((p.U * p.TI) / 100, 2);
    const om = Math.sqrt(k) / (Math.pow(0.09, 0.25) * 0.07 * hin);
    const ncell = p.nxA * p.nyA + p.nxB * p.nyA + p.nxB * p.nyC;
    return [
      { label: "Re_H", value: fmt((p.U * p.H) / p.nu, 4) },
      { label: "Inlet channel height", value: `${fmt(hin)} m`, note: `${fmt(hin / p.H, 3)} H` },
      { label: "Friction velocity u_τ", value: `${fmt(ut)} m/s` },
      { label: "First-cell height", value: `${fmt(y)} m`, note: `y⁺ = ${p.yPlus}` },
      { label: "Growth ratio (inlet block)", value: fmt(gA.r, 4), warn: gA.r > 1.2, note: gA.r > 1.2 ? "too aggressive – add cells in y or raise y⁺" : "OK (< 1.2)" },
      { label: "Growth ratio (step block)", value: fmt(gC.r, 4), warn: gC.r > 1.2 },
      { label: "Inlet k / ω", value: `${fmt(k)} / ${fmt(om)}` },
      { label: "Total cells", value: String(ncell) },
    ];
  },
  files: (p) => {
    const H = p.H,
      hin = H / (p.ERx - 1),
      Lu = p.Lu * H,
      Ld = p.Ld * H,
      d = 0.2 * H,
      zm = -d / 2,
      zp = d / 2;
    const { y } = yPlusHeight(p.U, p.nu, Lu, p.yPlus);
    const gA = solveGrading(hin / 2, p.nyA / 2, y).ER;
    const gC = solveGrading(H / 2, p.nyC / 2, y).ER;
    const k = 1.5 * Math.pow((p.U * p.TI) / 100, 2);
    const om = Math.sqrt(k) / (Math.pow(0.09, 0.25) * 0.07 * hin);
    const P0 = [
      [-Lu, 0],
      [0, 0],
      [Ld, 0],
      [-Lu, hin],
      [0, hin],
      [Ld, hin],
      [0, -H],
      [Ld, -H],
    ];
    const vs = [...P0.map(([x, yy]) => `    (${num(x)} ${num(yy)} ${num(zm)})`), ...P0.map(([x, yy]) => `    (${num(x)} ${num(yy)} ${num(zp)})`)].join("\n");
    const yg = (g: number) => `((0.5 0.5 ${num(g)}) (0.5 0.5 ${num(1 / g)}))`;
    const blockMesh = dict(
      "blockMeshDict",
      `
// 3 blocks:  A = inlet channel, B = downstream (upper), C = downstream (below step level)
// y-grading: first-cell height ${num(y)} m (target y+ = ${p.yPlus}) at both walls of each block
scale   1;

vertices
(
${vs}
);

blocks
(
    hex (0 1 4 3 8 9 12 11)  (${p.nxA} ${p.nyA} 1) simpleGrading (0.25 ${yg(gA)} 1)
    hex (1 2 5 4 9 10 13 12) (${p.nxB} ${p.nyA} 1) simpleGrading (5 ${yg(gA)} 1)
    hex (6 7 2 1 14 15 10 9) (${p.nxB} ${p.nyC} 1) simpleGrading (5 ${yg(gC)} 1)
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
    upperWall
    {
        type wall;
        faces ((3 11 12 4) (4 12 13 5));
    }
    lowerWall
    {
        type wall;
        faces ((0 1 9 8) (6 14 9 1) (6 7 15 14));
    }
    frontAndBack
    {
        type empty;
        faces
        (
            (0 1 4 3) (1 2 5 4) (6 7 2 1)
            (8 9 12 11) (9 10 13 12) (14 15 10 9)
        );
    }
);

mergePatchPairs
(
);`,
    );
    const yS = -H + 0.1 * H;
    return [
      f("system/blockMeshDict", blockMesh),
      f(
        "system/controlDict",
        controlDict({
          app: "simpleFoam",
          endTime: p.iters,
          deltaT: 1,
          writeInterval: 500,
          functions:
            `    #includeFunc yPlus\n    #includeFunc wallShearStress\n` +
            setsFO({
              name: "floor",
              fields: "U",
              sets: [{ name: "floor", start: `(${num(0.02 * H)} ${num(yS)} 0)`, end: `(${num(Ld * 0.9)} ${num(yS)} 0)`, n: 600 }],
            }),
        }),
      ),
      f(
        "system/fvSchemes",
        fvSchemes({
          ddt: "steadyState",
          div: `    default         none;
    div(phi,U)      bounded Gauss linearUpwind grad(U);
    turbulence      bounded Gauss limitedLinear 1;
    div(phi,k)      $turbulence;
    div(phi,omega)  $turbulence;
    div((nuEff*dev2(T(grad(U))))) Gauss linear;`,
          extra: `
wallDist
{
    method          meshWave;
}`,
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
        tolerance       1e-06;
        relTol          0.1;
    }

    "(U|k|omega)"
    {
        solver          smoothSolver;
        smoother        symGaussSeidel;
        tolerance       1e-06;
        relTol          0.1;
    }
}

SIMPLE
{
    nNonOrthogonalCorrectors 0;
    consistent      yes;

    residualControl
    {
        p               1e-4;
        U               1e-5;
        "(k|omega)"     1e-5;
    }
}

relaxationFactors
{
    equations
    {
        U               0.9;
        ".*"            0.9;
    }
}`,
        ),
      ),
      f("constant/transportProperties", transport(p.nu)),
      f("constant/turbulenceProperties", turbProps("RAS", "kOmegaSST")),
      f(
        "0/U",
        field("vector", "U", D.U, uniV(p.U, 0, 0), [
          bc("inlet", { type: "fixedValue", value: uniV(p.U, 0, 0) }),
          bc("outlet", { type: "inletOutlet", inletValue: uniV(0, 0, 0), value: uniV(p.U, 0, 0) }),
          bc("\"(upperWall|lowerWall)\"", { type: "noSlip" }),
        ]),
      ),
      f(
        "0/p",
        field("scalar", "p", D.p, uni(0), [
          bc("inlet", { type: "zeroGradient" }),
          bc("outlet", { type: "fixedValue", value: uni(0) }),
          bc("\"(upperWall|lowerWall)\"", { type: "zeroGradient" }),
        ]),
      ),
      f(
        "0/k",
        field("scalar", "k", D.k, uni(k), [
          bc("inlet", { type: "fixedValue", value: uni(k) }),
          bc("outlet", { type: "inletOutlet", inletValue: uni(k), value: uni(k) }),
          bc("\"(upperWall|lowerWall)\"", { type: "kqRWallFunction", value: uni(k) }),
        ]),
      ),
      f(
        "0/omega",
        field("scalar", "omega", D.omega, uni(om), [
          bc("inlet", { type: "fixedValue", value: uni(om) }),
          bc("outlet", { type: "inletOutlet", inletValue: uni(om), value: uni(om) }),
          bc("\"(upperWall|lowerWall)\"", { type: "omegaWallFunction", value: uni(om) }),
        ]),
      ),
      f(
        "0/nut",
        field("scalar", "nut", D.nu, uni(0), [
          bc("inlet", { type: "calculated", value: uni(0) }),
          bc("outlet", { type: "calculated", value: uni(0) }),
          bc("\"(upperWall|lowerWall)\"", { type: "nutkWallFunction", value: uni(0) }),
        ]),
      ),
      f(
        "Allrun",
        allrun(`
runApplication blockMesh
runApplication checkMesh -allGeometry -allTopology
runApplication simpleFoam
python3 scripts/reattachment.py ${num(H)}
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/reattachment.py", reatt, "python"),
    ];
  },
  geometry: {
    description:
      "2-D channel with a sudden expansion. Upstream channel height h = H/(ER−1) (= 8 H for ER = 1.125), step at x = 0, downstream height h + H. Three hex blocks share edges at x = 0 (A|B) and y = 0 (B|C).",
    model: [
      "Reference geometry: Driver & Seegmiller (1985) / NASA TMR '2DBFS': H = 0.0127 m, ER = 1.125, U_ref = 44.2 m/s, Re_H ≈ 36 000.",
      "Open-source meshes for cross-checking: NASA Turbulence Modeling Resource provides structured grids (see link).",
      "3-D extension: extrude in z (span ≥ 6 H) with symmetry/periodic sides; industrial equivalent is a diffuser or dump combustor – replace the step with a ramp of arbitrary angle (move vertex 6/7).",
    ],
    notes: [
      "Blocks A and B must have the same number of y-cells and identical y-grading so that the x = 0 interface matches point-for-point.",
      "B and C share nxB cells and the same x-grading (5) along the y = 0 interface.",
      "Each of the two-sided gradings is a multi-grading: first half expands from the wall, second half contracts to the opposite wall.",
    ],
    extensions: ["Inclined step / ramp diffuser", "Replace uniform inlet by a precursor boundary-layer profile (mapped inlet)", "Compare kEpsilon realizableKE, SA, kOmegaSST (Module 5)", "Heat transfer on the floor (Stanton-number validation)"],
    external: [{ label: "NASA Turbulence Modeling Resource: 2D backward-facing step", url: "https://turbmodels.larc.nasa.gov/backstep_val.html" }],
  },
  steps: [
    { title: "Unpack", text: "", cmd: "unzip bfs.zip -d bfs && cd bfs && chmod +x Allrun Allclean" },
    { title: "Inspect the y⁺-based grading", text: "Open system/blockMeshDict: the multi-grading comment lists the first-cell height.", cmd: "blockMesh | tee log.blockMesh\ncheckMesh -allGeometry -allTopology | tee log.checkMesh" },
    { title: "Run SIMPLEC", text: "Converges in ~1000–2000 iterations; residualControl stops the run.", cmd: "simpleFoam | tee log.simpleFoam\nfoamLog log.simpleFoam" },
    { title: "Check wall-treatment validity", text: "yPlus is written at write times; average should be within your target (30 ± 20 for log-law).", cmd: "postProcess -func 'patchAverage(name=lowerWall,yPlus)' -latestTime" },
    { title: "Extract reattachment", text: "", cmd: "python3 scripts/reattachment.py 0.0127" },
  ],
  post: [
    { title: "Pressure & skin-friction coefficients", text: "Cp = (p − p_ref)/(½U²) along the lower wall; Cf from wallShearStress. Compare to NASA TMR experimental curves." },
    { title: "Velocity profiles", text: "Use ParaView Plot Over Line at x/H = 1, 4, 6, 10 and compare U/U_ref and Reynolds shear stress (nut·dU/dy is a model proxy)." },
    { title: "Model sensitivity", text: "Swap RASModel in constant/turbulenceProperties: kEpsilon, realizableKE, kOmegaSST, SpalartAllmaras (needs nuTilda) and tabulate x_R/H." },
  ],
  validation: [
    { metric: "Reattachment length x_R/H", target: "6.26 ± 0.10 (RANS typically 5.8–6.8)", source: "Driver & Seegmiller 1985" },
    { metric: "Average y⁺ on walls", target: "within 30–100 for wall functions", source: "Pope 2000; OpenFOAM guide" },
    { metric: "Max residual drop", target: "≥ 4 orders in U, p", source: "course criterion" },
  ],
  pitfalls: [
    "With a uniform inlet the boundary layer is absent: expect x_R/H deviating by up to 10 %; use mapped/precursor inlet for publication quality.",
    "y⁺ ≈ 5–10 (buffer layer) is the worst choice for wall functions – stay at ≈1 or ≥ 30.",
    "SIMPLEC (consistent yes) allows relaxation 0.9; with plain SIMPLE use U 0.7 and p 0.3.",
  ],
  refs: ["driver1985", "menter1994", "pope2000", "wilcox2006", "spalding1961", "menter2003"],
};
export default project;
