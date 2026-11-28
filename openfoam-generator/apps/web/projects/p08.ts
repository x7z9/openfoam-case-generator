import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, num, uni, uniV, D, fmt, solveGrading, turbProps, transport } from "@/lib/site/foam";

const init = `#!/usr/bin/env python3
"""Initial field for the LES channel: 1/7 power-law mean profile + streaks + random noise.
Needs 0/C (written by: postProcess -func writeCellCentres -time 0).   usage: python3 scripts/init_channel.py <Ubar> <delta> <Lz>"""
import re, sys
import numpy as np

Ub, delta, Lz = map(float, sys.argv[1:4])
txt = open("0/C").read()
m = re.search(r"List<vector>\\s*\\n(\\d+)\\n\\(\\n(.*?)\\n\\)\\n;", txt, re.S)
n = int(m.group(1))
xyz = np.array(re.findall(r"\\(([^()\\s]+) ([^()\\s]+) ([^()\\s]+)\\)", m.group(2)), dtype=float)
assert xyz.shape[0] == n, "cell-centre parse error"
y, z = xyz[:, 1], xyz[:, 2]
eta = np.minimum(y, 2 * delta - y) / delta
rng = np.random.default_rng(2024)
u = Ub * (8.0 / 7.0) * np.clip(eta, 1e-3, 1) ** (1.0 / 7.0)
u += 0.25 * Ub * np.sin(2 * np.pi * 4 * z / Lz) * eta * np.exp(1 - eta) * 0.5          # streamwise streaks
U = np.zeros((n, 3))
U[:, 0] = u + 0.10 * Ub * rng.standard_normal(n) * eta
U[:, 1] = 0.05 * Ub * rng.standard_normal(n) * eta
U[:, 2] = 0.05 * Ub * rng.standard_normal(n) * eta
with open("0/U", "w") as fo:
    fo.write("FoamFile\\n{\\n    version 2.0;\\n    format ascii;\\n    class volVectorField;\\n    object U;\\n}\\n\\n")
    fo.write("dimensions [0 1 -1 0 0 0 0];\\n\\ninternalField nonuniform List<vector>\\n%d\\n(\\n" % n)
    for r in U: fo.write("(%.8g %.8g %.8g)\\n" % tuple(r))
    fo.write(")\\n;\\n\\nboundaryField\\n{\\n    bottomWall { type noSlip; }\\n    topWall { type noSlip; }\\n")
    fo.write('    #includeEtc "caseDicts/setConstraintTypes"\\n}\\n')
print(f"wrote 0/U for {n} cells, bulk of initial field = {u.mean():.5f} (target {Ub})")
`;

const stats = `#!/usr/bin/env python3
"""Plane-averaged LES statistics vs. law of the wall / DNS (Moser, Kim & Mansour 1999, Re_tau = 395).
usage: python3 scripts/channel_stats.py <nu> <delta>"""
import re, sys, glob
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
nu, delta = float(sys.argv[1]), float(sys.argv[2])

def read_list(path, ncomp):
    t = open(path).read()
    m = re.search(r"internalField\\s+nonuniform\\s+List<\\w+>\\s*\\n(\\d+)\\n\\(\\n(.*?)\\n\\)\\n;", t, re.S)
    a = re.findall(r"\\(([^()]+)\\)", m.group(2))
    return np.array([[float(v) for v in s.split()] for s in a])
tdir = sorted([d for d in glob.glob("[0-9]*") if d.replace(".", "", 1).replace("e", "", 1).isdigit()], key=float)[-1]
C = read_list("0/C", 3); Um = read_list(f"{tdir}/UMean", 3); R = read_list(f"{tdir}/UPrime2Mean", 6)
y = C[:, 1]; yu = np.unique(np.round(y, 10))
um = np.array([Um[np.abs(y - yy) < 1e-9, 0].mean() for yy in yu])
Rm = np.array([R[np.abs(y - yy) < 1e-9].mean(axis=0) for yy in yu])     # xx xy xz yy yz zz
ym = np.minimum(yu, 2 * delta - yu)
# symmetrise the two halves
half = yu <= delta + 1e-9
u_h = 0.5 * (um[half] + um[::-1][half]); R_h = 0.5 * (Rm[half] + Rm[::-1][half]); y_h = yu[half]
utau = np.sqrt(nu * u_h[0] / y_h[0])                      # first-cell wall-shear estimate (resolved SGS neglected)
Ret = utau * delta / nu
yp, Up = y_h * utau / nu, u_h / utau
print(f"time dir {tdir}: u_tau = {utau:.5f}  Re_tau = {Ret:.1f}   U_cl+ = {Up[-1]:.2f}")
print("peak u'_rms+ = %.2f  v'_rms+ = %.2f  w'_rms+ = %.2f   (DNS Re_tau=395: 2.68, 0.82, 1.10)" % tuple(np.sqrt(R_h[:, i]).max() / utau for i in (0, 3, 5)))
fig, ax = plt.subplots(1, 2, figsize=(9, 3.4))
ax[0].semilogx(yp, Up, "o-", ms=3, label="LES")
yy = np.logspace(0, np.log10(max(yp)), 100)
ax[0].semilogx(yy[yy < 12], yy[yy < 12], "k--", lw=.8, label="u+=y+")
ax[0].semilogx(yy[yy > 5], np.log(yy[yy > 5]) / 0.41 + 5.2, "r--", lw=.8, label="log law")
ax[0].set_xlabel("y+"); ax[0].set_ylabel("U+"); ax[0].legend(); ax[0].grid(alpha=.3, which="both")
for i, lab in ((0, "u'u'"), (3, "v'v'"), (5, "w'w'")): ax[1].plot(yp, np.sqrt(R_h[:, i]) / utau, label=lab + "^1/2")
ax[1].set_xlim(0, Ret); ax[1].set_xlabel("y+"); ax[1].set_ylabel("rms+"); ax[1].legend(); ax[1].grid(alpha=.3)
plt.tight_layout(); plt.savefig("channel_stats.png", dpi=180)
`;

const project: Project = {
  id: "les-channel",
  code: "P08",
  title: "Wall-resolved LES of turbulent channel flow (Re_τ ≈ 395)",
  subtitle: "WALE sub-grid model, periodic domain, mean-pressure-gradient forcing, statistics vs. DNS",
  category: "LES / turbulence research",
  level: "PhD",
  solver: "pimpleFoam (LES)",
  hours: "10–14 h (+ run)",
  cells: "96 k (default)",
  industry: "Foundation of turbulence-model development at national labs: wall-layer physics for heat-exchanger, turbine-cooling and aircraft-boundary-layer research; benchmark for new SGS/ML closures.",
  summary:
    "A periodic box with graded walls reproduces the Moser–Kim–Mansour DNS configuration. A custom initial field (power-law profile + streaks + noise) is written by Python from the cell centres, the flow is driven by a meanVelocityForce fvOption, and plane-averaged statistics are compared with the law of the wall and DNS reference values.",
  objectives: [
    "Design an LES grid from viscous-unit targets (Δx⁺, Δz⁺, y₁⁺).",
    "Configure periodic (cyclic) patches and momentum source terms for fully-developed flow.",
    "Use second-order low-dissipation schemes (LUST, backward) and WALE SGS model.",
    "Compute time- and plane-averaged statistics with fieldAverage and post-process them in Python.",
  ],
  physics: [
    "Near-wall turbulence: viscous sublayer (y⁺ < 5), buffer layer (peak of u′_rms at y⁺ ≈ 15), log layer (y⁺ > 30–50).",
    "Streamwise streaks of spacing ≈ 100 ν/u_τ and quasi-streamwise vortices sustain turbulence (self-sustaining cycle).",
  ],
  equations: [
    { label: "Filtered momentum", tex: "\\frac{\\partial\\bar{\\mathbf u}}{\\partial t}+\\nabla\\!\\cdot(\\bar{\\mathbf u}\\bar{\\mathbf u})=-\\nabla\\bar p+\\nabla\\!\\cdot\\left[2(\\nu+\\nu_{sgs})\\bar{\\mathbf S}\\right]+\\mathbf f" },
    { label: "WALE eddy viscosity", tex: "\\nu_{sgs}=(C_w\\Delta)^2\\frac{(S^d_{ij}S^d_{ij})^{3/2}}{(\\bar S_{ij}\\bar S_{ij})^{5/2}+(S^d_{ij}S^d_{ij})^{5/4}}" },
    { label: "Friction Reynolds number", tex: "Re_\\tau=\\frac{u_\\tau\\delta}{\\nu},\\quad u_\\tau=\\sqrt{\\tau_w/\\rho}" },
    { label: "Dean correlation", tex: "Re_\\tau\\approx0.175\\,Re_{b}^{7/8},\\quad Re_b=\\frac{U_b\\delta}{\\nu}" },
    { label: "Law of the wall", tex: "u^+=y^+\\;(y^+<5),\\qquad u^+=\\frac1\\kappa\\ln y^++B,\\;\\kappa=0.41,\\,B=5.2" },
    { label: "Mean-flow force (fvOption)", tex: "\\mathbf f=\\frac{1}{\\rho}\\frac{d\\bar P}{dx}\\hat{\\mathbf x},\\quad \\frac{d\\bar P}{dx}\\ \\text{adjusted s.t. }\\ \\langle U\\rangle_V=U_b" },
  ],
  params: [
    { key: "Ub", label: "Bulk velocity", unit: "m/s", value: 0.1335, min: 0.01, max: 2, step: 0.0005 },
    { key: "nu", label: "Kinematic viscosity", unit: "m²/s", value: 2e-5, min: 1e-7, max: 1e-3, step: 1e-6 },
    { key: "delta", label: "Channel half-height δ", unit: "m", value: 1, min: 0.01, max: 10, step: 0.01 },
    { key: "Lx", label: "Streamwise length", unit: "δ", value: 6.2832, min: 3, max: 12.6, step: 0.0001, group: "Domain", hint: "2π δ (MKM)" },
    { key: "Lz", label: "Spanwise width", unit: "δ", value: 3.1416, min: 1.5, max: 6.3, step: 0.0001, group: "Domain", hint: "π δ (MKM)" },
    { key: "Nx", label: "Cells x", value: 40, min: 16, max: 160, step: 2, int: true, group: "Mesh" },
    { key: "Ny", label: "Cells y (even)", value: 60, min: 24, max: 200, step: 2, int: true, group: "Mesh" },
    { key: "Nz", label: "Cells z", value: 40, min: 16, max: 160, step: 2, int: true, group: "Mesh" },
    { key: "y1p", label: "Target first-cell y⁺", value: 1, min: 0.2, max: 5, step: 0.1, group: "Mesh" },
    { key: "tEnd", label: "End time", unit: "s", value: 600, min: 100, max: 3000, step: 50, hint: "≈ 13 flow-throughs" },
    { key: "tAvg", label: "Averaging start", unit: "s", value: 250, min: 50, max: 2000, step: 25, hint: "after statistical stationarity" },
    { key: "maxCo", label: "Max Courant", value: 0.5, min: 0.1, max: 1, step: 0.05 },
  ],
  derived: (p) => {
    const Lx = p.Lx * p.delta,
      Lz = p.Lz * p.delta;
    const Reb = (p.Ub * p.delta) / p.nu;
    const Ret = 0.175 * Math.pow(Reb, 0.875);
    const ut = (Ret * p.nu) / p.delta;
    const y1 = (p.y1p * p.nu) / ut;
    const g = solveGrading(p.delta, p.Ny / 2, y1);
    const dxp = (Ret * Lx) / (p.Nx * p.delta),
      dzp = (Ret * Lz) / (p.Nz * p.delta);
    return [
      { label: "Re_b = U_bδ/ν", value: fmt(Reb, 5) },
      { label: "Estimated Re_τ (Dean)", value: fmt(Ret, 4) },
      { label: "u_τ (estimate)", value: `${fmt(ut)} m/s` },
      { label: "Δx⁺ / Δz⁺", value: `${fmt(dxp, 3)} / ${fmt(dzp, 3)}`, warn: dxp > 80 || dzp > 40, note: "wall-resolved LES: Δx⁺ ≲ 50–80, Δz⁺ ≲ 15–40" },
      { label: "First cell y₁", value: `${fmt(y1)} m`, note: `y₁⁺ = ${p.y1p}` },
      { label: "Wall growth ratio", value: fmt(g.r, 4), warn: g.r > 1.2 },
      { label: "Cells total", value: String(p.Nx * p.Ny * p.Nz) },
      { label: "Flow-through time Lx/Ub", value: `${fmt(Lx / p.Ub, 4)} s`, note: `${fmt(p.tEnd / (Lx / p.Ub), 3)} flow-throughs` },
    ];
  },
  files: (p) => {
    const Lx = p.Lx * p.delta,
      Lz = p.Lz * p.delta,
      dd = 2 * p.delta;
    const Reb = (p.Ub * p.delta) / p.nu;
    const Ret = 0.175 * Math.pow(Reb, 0.875);
    const ut = (Ret * p.nu) / p.delta;
    const y1 = (p.y1p * p.nu) / ut;
    const ER = solveGrading(p.delta, p.Ny / 2, y1).ER;
    const wallPatches = "\"(bottomWall|topWall)\"";
    return [
      f(
        "system/blockMeshDict",
        dict(
          "blockMeshDict",
          `
// periodic channel: x streamwise, y wall-normal (2 delta), z spanwise
scale   1;

vertices
(
    (0 0 0) (${num(Lx)} 0 0) (${num(Lx)} ${num(dd)} 0) (0 ${num(dd)} 0)
    (0 0 ${num(Lz)}) (${num(Lx)} 0 ${num(Lz)}) (${num(Lx)} ${num(dd)} ${num(Lz)}) (0 ${num(dd)} ${num(Lz)})
);

blocks
(
    hex (0 1 2 3 4 5 6 7) (${p.Nx} ${p.Ny} ${p.Nz})
    simpleGrading (1 ((0.5 0.5 ${num(ER)}) (0.5 0.5 ${num(1 / ER)})) 1)
);

edges
(
);

boundary
(
    bottomWall
    {
        type wall;
        faces ((0 1 5 4));
    }
    topWall
    {
        type wall;
        faces ((3 7 6 2));
    }
    left
    {
        type cyclic;
        neighbourPatch right;
        faces ((0 4 7 3));
    }
    right
    {
        type cyclic;
        neighbourPatch left;
        faces ((1 2 6 5));
    }
    front
    {
        type cyclic;
        neighbourPatch back;
        faces ((0 3 2 1));
    }
    back
    {
        type cyclic;
        neighbourPatch front;
        faces ((4 5 6 7));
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
          app: "pimpleFoam",
          endTime: p.tEnd,
          deltaT: 0.1,
          writeControl: "adjustableRunTime",
          writeInterval: p.tEnd / 8,
          adjust: true,
          maxCo: p.maxCo,
          maxDeltaT: 1,
          purgeWrite: 2,
          functions: `
    fieldAverage1
    {
        type            fieldAverage;
        libs            (fieldFunctionObjects);
        writeControl    writeTime;
        timeStart       ${num(p.tAvg)};
        fields
        (
            U
            {
                mean        on;
                prime2Mean  on;
                base        time;
            }
            p
            {
                mean        on;
                prime2Mean  on;
                base        time;
            }
        );
    }
`,
        }),
      ),
      f(
        "system/fvSchemes",
        dict(
          "fvSchemes",
          `
ddtSchemes
{
    default         backward;
}

gradSchemes
{
    default         Gauss linear;
}

divSchemes
{
    default         none;
    div(phi,U)      Gauss LUST grad(U);
    div((nuEff*dev2(T(grad(U))))) Gauss linear;
}

laplacianSchemes
{
    default         Gauss linear corrected;
}

interpolationSchemes
{
    default         linear;
}

snGradSchemes
{
    default         corrected;
}`,
        ),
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
        tolerance       1e-07;
        relTol          0;
    }
}

PIMPLE
{
    momentumPredictor   yes;
    nOuterCorrectors    1;
    nCorrectors         2;
    nNonOrthogonalCorrectors 0;
    pRefCell            0;
    pRefValue           0;
}`,
        ),
      ),
      f("system/decomposeParDict", dict("decomposeParDict", `numberOfSubdomains 4;\nmethod          scotch;`)),
      f("constant/transportProperties", transport(p.nu)),
      f("constant/turbulenceProperties", turbProps("LES", "WALE")),
      f(
        "constant/fvOptions",
        dict(
          "fvOptions",
          `
momentumSource
{
    type            meanVelocityForce;
    selectionMode   all;
    fields          (U);
    Ubar            (${num(p.Ub)} 0 0);
}`,
        ),
      ),
      f("0/U", field("vector", "U", D.U, uniV(p.Ub, 0, 0), [bc(wallPatches, { type: "noSlip" })])),
      f("0/p", field("scalar", "p", D.p, uni(0), [bc(wallPatches, { type: "zeroGradient" })])),
      f("0/nut", field("scalar", "nut", D.nu, uni(0), [bc(wallPatches, { type: "nutUSpaldingWallFunction", value: uni(0) })])),
      f(
        "Allrun",
        allrun(`
runApplication blockMesh
runApplication checkMesh
runApplication postProcess -func writeCellCentres -time 0
python3 scripts/init_channel.py ${num(p.Ub)} ${num(p.delta)} ${num(Lz)}
runApplication pimpleFoam
python3 scripts/channel_stats.py ${num(p.nu)} ${num(p.delta)}
`),
        "bash",
      ),
      f(
        "Allrun.parallel",
        allrun(`
runApplication blockMesh
runApplication postProcess -func writeCellCentres -time 0
python3 scripts/init_channel.py ${num(p.Ub)} ${num(p.delta)} ${num(Lz)}
runApplication decomposePar
runParallel pimpleFoam
runApplication reconstructPar -newTimes
python3 scripts/channel_stats.py ${num(p.nu)} ${num(p.delta)}
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/init_channel.py", init, "python"),
      f("scripts/channel_stats.py", stats, "python"),
    ];
  },
  geometry: {
    description: "Doubly-periodic plane channel of size Lx × 2δ × Lz with no-slip walls at y = 0 and 2δ. Single hex block with a symmetric multi-grading to place the first cell at the chosen y⁺.",
    model: [
      "No CAD: canonical DNS geometry (Moser, Kim & Mansour 1999: 2π δ × 2δ × π δ).",
      "Industry-relevant extension: periodic hill (separation, ERCOFTAC), ribbed/dimpled channel for heat-transfer enhancement, or a channel with heated wall (add T and buoyancy).",
      "Periodic-box reduction: the spanwise width must cover ≥ 2 correlation lengths; Lz < 1.5 δ yields artificial streak locking.",
    ],
    notes: [
      "All four lateral patches are cyclic pairs – check with checkMesh -allTopology that the patch face counts match.",
      "writeCellCentres writes 0/C; the Python script re-uses this ordering so it works with any grading or cell counts.",
    ],
    extensions: ["Dynamic Smagorinsky / kEqn / σ-model comparison", "WMLES with wall functions (y⁺ ≈ 50–100) – 10× cheaper", "Passive-scalar transport and Nusselt-number statistics", "Replace WALE closure by a trained neural network (see P11 / Module 12)"],
  },
  steps: [
    { title: "Unpack", text: "", cmd: "unzip les-channel.zip -d les-channel && cd les-channel && chmod +x Allrun Allrun.parallel Allclean" },
    { title: "Mesh and cell centres", text: "checkMesh must show 4 cyclic patches and 'Mesh OK'.", cmd: "blockMesh && checkMesh -allTopology\npostProcess -func writeCellCentres -time 0" },
    { title: "Initial condition", text: "Generates 0/U (non-uniform) with turbulence-triggering perturbations.", cmd: "python3 scripts/init_channel.py 0.1335 1 3.1416" },
    { title: "Run LES", text: "Serial is feasible (≈ 2–6 h). Parallel with 4 ranks is recommended.", cmd: "./Allrun.parallel   # or: pimpleFoam | tee log.pimpleFoam" },
    { title: "Check forcing", text: "The bulk velocity must remain U_b; the log prints 'Pressure gradient source: uncorrected Ubar = …'.", cmd: "grep 'Pressure gradient' log.pimpleFoam | tail -3" },
    { title: "Statistics", text: "Make sure at least 5–10 flow-throughs are averaged.", cmd: "python3 scripts/channel_stats.py 2e-5 1" },
  ],
  post: [
    { title: "Q-criterion vortices & streaks", text: "ParaView: Calculator Q (postProcess -func Q), contour Q > 0 coloured by U_x; slice at y⁺ = 15 to see streaks.", cmd: "postProcess -func Q -latestTime" },
    { title: "Two-point correlations & spectra", text: "Sample lines along x at y⁺ = 15 (sets function object) and compute E_uu(k_x) – expect −5/3 slope only at higher Re." },
    { title: "SGS contribution", text: "Compute ν_sgs/ν and the resolved fraction of TKE; a good LES resolves > 80 % outside the wall layer." },
  ],
  validation: [
    { metric: "Re_τ (from wall shear)", target: "≈ 390 – 400", source: "Moser, Kim & Mansour 1999" },
    { metric: "u′_rms⁺ peak (y⁺ ≈ 14)", target: "2.68 ± 10 %", source: "MKM DNS Re_τ = 395" },
    { metric: "w′_rms⁺ peak / v′_rms⁺ peak", target: "≈ 1.1 / ≈ 0.82", source: "MKM DNS Re_τ = 395" },
    { metric: "Log-law constants", target: "κ ≈ 0.41, B ≈ 5.2 (y⁺ > 30)", source: "Pope 2000" },
  ],
  pitfalls: [
    "Starting from uniform flow never becomes turbulent – the perturbations (Python initial field) are essential.",
    "Do not average before the flow forgets the initial condition (check running mean of wall shear).",
    "Never use upwind-biased schemes (linearUpwind/upwind) for LES – numerical dissipation overwhelms the SGS model; LUST (75 % central) is the minimum.",
  ],
  refs: ["moser1999", "kim1987", "nicoud1999", "sagaut2006", "pope2000", "smagorinsky1963"],
};
export default project;
