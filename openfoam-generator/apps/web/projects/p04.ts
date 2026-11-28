import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, forceCoeffs, fvSchemes, num, uni, uniV, D, fmt, solveGrading, yPlusHeight, turbProps, transport } from "@/lib/site/foam";

export const nacaYt = (x: number, t: number) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);

const polar = `#!/usr/bin/env python3
"""Mean Cl, Cd, Cm over the last 10 % of iterations.   usage: python3 scripts/polar.py"""
import glob
import numpy as np
fn = sorted(glob.glob("postProcessing/forceCoeffs1/*/coefficient.dat"))[-1]
names = [l for l in open(fn) if l.startswith("#")][-1].lstrip("#").split()
d = np.loadtxt(fn, comments="#")
n = max(5, len(d) // 10)
for key in ("Cl", "Cd", "Cm"):
    if key in names:
        v = d[-n:, names.index(key)]
        print(f"{key} = {v.mean():+.5f}   (std over window {v.std():.2e})")
print("iterations:", int(d[-1, 0]))
`;

const sweep = `#!/usr/bin/env python3
"""Angle-of-attack sweep: clone the base case, rewrite free-stream direction and force directions, run, collect polar.
usage: python3 scripts/alpha_sweep.py 0 4 8 10 12      (run inside the case directory after ./Allrun worked once)"""
import re, shutil, subprocess, sys, math, glob, os
import numpy as np
U = float(os.popen("grep -m1 magUInf system/controlDict | awk '{print $2}' | tr -d ';'").read())
rows = []
for a in map(float, sys.argv[1:]):
    case = f"../alpha_{a:g}"
    if os.path.exists(case): shutil.rmtree(case)
    shutil.copytree(".", case, ignore=shutil.ignore_patterns("[1-9]*", "log.*", "postProcessing", "processor*"))
    ar = math.radians(a)
    ux, uy = U * math.cos(ar), U * math.sin(ar)
    s = open(f"{case}/0/U").read()
    s = re.sub(r"(freestreamValue\\s+uniform\\s+)\\([^)]*\\)", rf"\\g<1>({ux:.8g} {uy:.8g} 0)", s)
    s = re.sub(r"(internalField\\s+uniform\\s+)\\([^)]*\\)", rf"\\g<1>({ux:.8g} {uy:.8g} 0)", s)
    open(f"{case}/0/U", "w").write(s)
    c = open(f"{case}/system/controlDict").read()
    c = re.sub(r"(liftDir\\s+)\\([^)]*\\)", rf"\\g<1>({-math.sin(ar):.8g} {math.cos(ar):.8g} 0)", c)
    c = re.sub(r"(dragDir\\s+)\\([^)]*\\)", rf"\\g<1>({math.cos(ar):.8g} {math.sin(ar):.8g} 0)", c)
    open(f"{case}/system/controlDict", "w").write(c)
    subprocess.run("./Allrun > /dev/null 2>&1", shell=True, cwd=case)
    fn = sorted(glob.glob(f"{case}/postProcessing/forceCoeffs1/*/coefficient.dat"))[-1]
    names = [l for l in open(fn) if l.startswith("#")][-1].lstrip("#").split()
    d = np.loadtxt(fn, comments="#")[-50:]
    rows.append((a, d[:, names.index("Cl")].mean(), d[:, names.index("Cd")].mean()))
    print("alpha=%5.1f  Cl=%8.4f  Cd=%8.5f" % rows[-1])
np.savetxt("polar.csv", rows, delimiter=",", header="alpha,Cl,Cd", comments="")
`;

const project: Project = {
  id: "airfoil",
  code: "P04",
  title: "NACA 00xx airfoil aerodynamics",
  subtitle: "Parametric C-mesh from the NACA thickness formula, Spalart–Allmaras, polar & α-sweep",
  category: "External aerodynamics",
  level: "Advanced",
  solver: "simpleFoam",
  hours: "8–10 h",
  cells: "~ 32 k (default)",
  industry: "Wing / blade sections: UAV and wind-turbine airfoils, compressor/turbine cascades (extend with cascade periodicity), rotor design, motorsport wings.",
  summary:
    "The five-block C-mesh is generated entirely from the closed-trailing-edge NACA thickness equation (no external mesher), including polyLine edges along the surface, a radial first-cell height from the y⁺ target and a wake block. The Spalart–Allmaras model with free-stream BCs is solved to steady state and an automated α-sweep produces the lift polar.",
  objectives: [
    "Derive and implement a C-type multi-block topology with matched edge gradings.",
    "Use freestream BCs, force coefficients with rotated lift/drag directions and CofR for pitching moment.",
    "Select SA and wall-function treatment for external aerodynamics; estimate nuTilda free-stream.",
    "Automate a parametric α-sweep and compare to the NASA TMR NACA 0012 validation data.",
  ],
  physics: [
    "Attached, fully turbulent, incompressible (Mach ≈ 0.15) flow on a symmetric airfoil; transition is not modelled (fully turbulent assumption).",
    "Linear region CL ≈ 2πα (thin-airfoil theory) up to 8–10°; stall onset ≈ 15–17° for NACA 0012 at Re = 6×10⁶.",
  ],
  equations: [
    { label: "NACA thickness (closed TE)", tex: "y_t=5t\\left(0.2969\\sqrt x-0.1260x-0.3516x^2+0.2843x^3-0.1036x^4\\right)" },
    { label: "Spalart–Allmaras", tex: "\\frac{D\\tilde\\nu}{Dt}=c_{b1}\\tilde S\\tilde\\nu+\\frac1\\sigma\\left[\\nabla\\!\\cdot((\\nu+\\tilde\\nu)\\nabla\\tilde\\nu)+c_{b2}|\\nabla\\tilde\\nu|^2\\right]-c_{w1}f_w\\left(\\frac{\\tilde\\nu}{d}\\right)^2" },
    { label: "Eddy viscosity", tex: "\\nu_t=\\tilde\\nu\\,f_{v1},\\quad f_{v1}=\\frac{\\chi^3}{\\chi^3+c_{v1}^3},\\;\\chi=\\frac{\\tilde\\nu}{\\nu}" },
    { label: "Aerodynamic coefficients", tex: "C_l=\\frac{L}{\\tfrac12\\rho U^2 c\\,\\ell_z},\\;C_d=\\frac{D}{\\tfrac12\\rho U^2 c\\,\\ell_z},\\;C_m=\\frac{M_{c/4}}{\\tfrac12\\rho U^2c^2\\ell_z}" },
    { label: "Thin-airfoil theory", tex: "C_l=2\\pi\\,(\\alpha-\\alpha_{L=0})" },
    { label: "Force directions", tex: "\\hat{\\mathbf d}=(\\cos\\alpha,\\sin\\alpha,0),\\quad \\hat{\\mathbf l}=(-\\sin\\alpha,\\cos\\alpha,0)" },
  ],
  params: [
    { key: "t", label: "Thickness (NACA 00tt)", unit: "% c", value: 12, min: 6, max: 24, step: 1 },
    { key: "alpha", label: "Angle of attack", unit: "deg", value: 8, min: -4, max: 16, step: 0.5 },
    { key: "Re", label: "Reynolds number (chord)", value: 6e6, min: 1e5, max: 1e7, step: 1e5 },
    { key: "U", label: "Free-stream speed", unit: "m/s", value: 51.5, min: 1, max: 100, step: 0.5, hint: "incompressible limit M<0.3" },
    { key: "Rfar", label: "Far-field distance", unit: "c", value: 12, min: 8, max: 30, step: 1, group: "Domain" },
    { key: "Lw", label: "Wake length behind TE", unit: "c", value: 12, min: 6, max: 30, step: 1, group: "Domain" },
    { key: "yPlus", label: "Target y⁺", value: 30, min: 1, max: 100, step: 1, group: "Mesh", hint: "≥ 30 uses Spalding wall function" },
    { key: "nN", label: "Cells normal to wall", value: 100, min: 40, max: 250, step: 5, int: true, group: "Mesh" },
    { key: "nNose", label: "Cells around nose", value: 40, min: 20, max: 120, step: 2, int: true, group: "Mesh" },
    { key: "nTop", label: "Cells along each surface (x>0.3c)", value: 80, min: 30, max: 250, step: 2, int: true, group: "Mesh" },
    { key: "nWake", label: "Cells in wake", value: 60, min: 20, max: 200, step: 2, int: true, group: "Mesh" },
    { key: "iters", label: "Max iterations", value: 4000, min: 500, max: 20000, step: 500 },
  ],
  derived: (p) => {
    const nu = (p.U * 1) / p.Re;
    const { y, ut } = yPlusHeight(p.U, nu, 1, p.yPlus);
    const g = solveGrading(p.Rfar, p.nN, y);
    const ar = (p.alpha * Math.PI) / 180;
    return [
      { label: "Kinematic viscosity ν", value: `${fmt(nu)} m²/s`, note: "chord c = 1 m" },
      { label: "Friction velocity u_τ", value: `${fmt(ut)} m/s` },
      { label: "First cell height", value: `${fmt(y)} c` },
      { label: "Wall-normal growth ratio", value: fmt(g.r, 4), warn: g.r > 1.2, note: g.r > 1.2 ? "increase nN or y⁺" : "OK" },
      { label: "Total cells", value: String(p.nNose * p.nN + 2 * p.nTop * p.nN + 2 * p.nWake * p.nN) },
      { label: "Free-stream components", value: `(${fmt(p.U * Math.cos(ar), 5)}, ${fmt(p.U * Math.sin(ar), 5)}) m/s` },
      { label: "Thin-airfoil C_l (2πα)", value: fmt(2 * Math.PI * ar, 4), note: "reference only" },
      { label: "ñ∞ = 4ν,  ν_t∞", value: `${fmt(4 * nu)} , ${fmt(0.607 * nu)}` },
    ];
  },
  files: (p) => {
    const t = p.t / 100,
      xm = 0.3,
      R = p.Rfar,
      Xo = 1 + p.Lw,
      d = 0.1,
      zm = -d / 2,
      zp = d / 2,
      nu = p.U / p.Re;
    const { y } = yPlusHeight(p.U, nu, 1, p.yPlus);
    const ERn = solveGrading(R, p.nN, y).ER;
    const ERo = solveGrading(R, p.nN, Math.max(0.03, 3 * y)).ER; // coarse first cell at the wake outlet
    const ERw = 15; // streamwise growth along the wake centre-line
    const yU1 = nacaYt(xm, t);
    const ar = (p.alpha * Math.PI) / 180;
    const Ux = p.U * Math.cos(ar),
      Uy = p.U * Math.sin(ar);
    const NP = 28;
    const pt = (x: number, yy: number, z: number) => `(${num(x, 7)} ${num(yy, 7)} ${num(z)})`;
    const upperAft = (z: number) =>
      Array.from({ length: NP }, (_, i) => {
        const s = (i + 1) / (NP + 1);
        const x = xm + (1 - xm) * 0.5 * (1 - Math.cos(Math.PI * s));
        return pt(x, nacaYt(x, t), z);
      }).join(" ");
    const lowerAft = (z: number) =>
      Array.from({ length: NP }, (_, i) => {
        const s = (i + 1) / (NP + 1);
        const x = xm + (1 - xm) * 0.5 * (1 - Math.cos(Math.PI * s));
        return pt(x, -nacaYt(x, t), z);
      }).join(" ");
    const nose = (z: number) => {
      const up = Array.from({ length: 30 }, (_, i) => {
        const s = (i + 1) / 31;
        const x = xm * (1 - s) * (1 - s);
        return pt(x, nacaYt(x, t), z);
      });
      const lo = Array.from({ length: 30 }, (_, i) => {
        const s = (i + 1) / 31;
        const x = xm * s * s;
        return pt(x, -nacaYt(x, t), z);
      });
      return [...up, pt(0, 0, z), ...lo].join(" ");
    };
    const vtx = (x: number, yy: number) => [`    (${num(x, 7)} ${num(yy, 7)} ${num(zm)})`, `    (${num(x, 7)} ${num(yy, 7)} ${num(zp)})`];
    const V = [
      [xm, yU1], // 0 U1
      [xm, -yU1], // 1 L1
      [1, 0], // 2 TE
      [xm, R], // 3 Pu
      [xm, -R], // 4 Pl
      [1, R], // 5 Tu
      [1, -R], // 6 Tl
      [Xo, R], // 7 Wu
      [Xo, -R], // 8 Wl
      [Xo, 0], // 9 Wc
    ];
    const vertsM = V.map(([x, yy]) => vtx(x, yy)[0]);
    const vertsP = V.map(([x, yy]) => vtx(x, yy)[1]);
    const g = (n: number) => num(n);
    const noseG = `((0.5 0.5 ${g(1 / 6)}) (0.5 0.5 6))`;
    const blockMesh = dict(
      "blockMeshDict",
      `
// C-mesh for NACA 00${String(p.t).padStart(2, "0")} (closed TE), chord = 1.
// 0:U1 1:L1 (x=${xm}c on surface)  2:TE  3:Pu 4:Pl  5:Tu 6:Tl  7:Wu 8:Wl 9:Wc ; +10 = z+ plane
scale   1;

vertices
(
${[...vertsM, ...vertsP].join("\n")}
);

blocks
(
    // front (nose): local x along nose L1->U1, local y radial
    hex (1 0 3 4 11 10 13 14)  (${p.nNose} ${p.nN} 1) simpleGrading (${noseG} ${g(ERn)} 1)
    // upper surface: local x along surface U1->TE, local y radial
    hex (0 2 5 3 10 12 15 13)  (${p.nTop} ${p.nN} 1) simpleGrading (0.4 ${g(ERn)} 1)
    // upper wake: radial edge at the TE keeps the wall-normal grading (shared with the surface block),
    // the radial edge at the outlet uses a much coarser first cell -> bounded aspect ratio in the far wake
    hex (2 9 7 5 12 19 17 15)  (${p.nWake} ${p.nN} 1)
    edgeGrading (${g(ERw)} ${g(ERw)} ${g(ERw)} ${g(ERw)}  ${g(ERn)} ${g(ERo)} ${g(ERo)} ${g(ERn)}  1 1 1 1)
    // lower surface: local x radial, local y along surface L1->TE
    hex (1 4 6 2 11 14 16 12)  (${p.nN} ${p.nTop} 1) simpleGrading (${g(ERn)} 0.4 1)
    // lower wake
    hex (2 6 8 9 12 16 18 19)  (${p.nN} ${p.nWake} 1)
    edgeGrading (${g(ERn)} ${g(ERo)} ${g(ERo)} ${g(ERn)}  ${g(ERw)} ${g(ERw)} ${g(ERw)} ${g(ERw)}  1 1 1 1)
);

edges
(
    arc 3 4 (${num(xm - R)} 0 ${num(zm)})
    arc 13 14 (${num(xm - R)} 0 ${num(zp)})
    polyLine 0 1 (${nose(zm)})
    polyLine 10 11 (${nose(zp)})
    polyLine 0 2 (${upperAft(zm)})
    polyLine 10 12 (${upperAft(zp)})
    polyLine 1 2 (${lowerAft(zm)})
    polyLine 11 12 (${lowerAft(zp)})
);

boundary
(
    airfoil
    {
        type wall;
        faces ((1 0 10 11) (0 2 12 10) (1 2 12 11));
    }
    farfield
    {
        type patch;
        faces
        (
            (3 4 14 13) (5 3 13 15) (5 7 17 15)
            (4 6 16 14) (6 8 18 16)
            (7 9 19 17) (8 9 19 18)
        );
    }
    frontAndBack
    {
        type empty;
        faces
        (
            (1 0 3 4) (0 2 5 3) (2 9 7 5) (1 4 6 2) (2 6 8 9)
            (11 10 13 14) (10 12 15 13) (12 19 17 15) (11 14 16 12) (12 16 18 19)
        );
    }
);

mergePatchPairs
(
);`,
    );
    const nuT = 4 * nu;
    const nutInf = 0.607 * nu;
    const dat = ["NACA 00" + String(p.t).padStart(2, "0") + " (closed TE) - Selig format, chord = 1"];
    const N = 120;
    const xs = Array.from({ length: N + 1 }, (_, i) => 0.5 * (1 - Math.cos((Math.PI * i) / N)));
    for (let i = N; i >= 0; i--) dat.push(`${xs[i].toFixed(6)}  ${nacaYt(xs[i], t).toFixed(6)}`);
    for (let i = 1; i <= N; i++) dat.push(`${xs[i].toFixed(6)}  ${(-nacaYt(xs[i], t)).toFixed(6)}`);
    return [
      f("system/blockMeshDict", blockMesh),
      f(
        "system/controlDict",
        controlDict({
          app: "simpleFoam",
          endTime: p.iters,
          deltaT: 1,
          writeInterval: 500,
          functions: forceCoeffs({
            patches: "airfoil",
            magU: p.U,
            lRef: 1,
            aRef: d,
            lift: `(${num(-Math.sin(ar), 8)} ${num(Math.cos(ar), 8)} 0)`,
            drag: `(${num(Math.cos(ar), 8)} ${num(Math.sin(ar), 8)} 0)`,
            cofr: "(0.25 0 0)",
          }),
        }),
      ),
      f(
        "system/fvSchemes",
        fvSchemes({
          ddt: "steadyState",
          div: `    default         none;
    div(phi,U)      bounded Gauss linearUpwind grad(U);
    div(phi,nuTilda) bounded Gauss linearUpwind grad(nuTilda);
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
        tolerance       1e-08;
        relTol          0.1;
    }

    "(U|nuTilda)"
    {
        solver          smoothSolver;
        smoother        symGaussSeidel;
        tolerance       1e-08;
        relTol          0.1;
    }
}

SIMPLE
{
    nNonOrthogonalCorrectors 1;
    consistent      yes;

    residualControl
    {
        p               1e-6;
        U               1e-6;
        nuTilda         1e-6;
    }
}

relaxationFactors
{
    equations
    {
        U               0.9;
        nuTilda         0.9;
    }
}`,
        ),
      ),
      f("constant/transportProperties", transport(nu)),
      f("constant/turbulenceProperties", turbProps("RAS", "SpalartAllmaras")),
      f(
        "0/U",
        field("vector", "U", D.U, uniV(Ux, Uy, 0), [
          bc("farfield", { type: "freestreamVelocity", freestreamValue: uniV(Ux, Uy, 0), value: uniV(Ux, Uy, 0) }),
          bc("airfoil", { type: "noSlip" }),
        ]),
      ),
      f(
        "0/p",
        field("scalar", "p", D.p, uni(0), [
          bc("farfield", { type: "freestreamPressure", freestreamValue: uni(0), value: uni(0) }),
          bc("airfoil", { type: "zeroGradient" }),
        ]),
      ),
      f(
        "0/nuTilda",
        field("scalar", "nuTilda", D.nu, uni(nuT), [
          bc("farfield", { type: "freestream", freestreamValue: uni(nuT), value: uni(nuT) }),
          bc("airfoil", { type: "fixedValue", value: uni(0) }),
        ]),
      ),
      f(
        "0/nut",
        field("scalar", "nut", D.nu, uni(nutInf), [
          bc("farfield", { type: "freestream", freestreamValue: uni(nutInf), value: uni(nutInf) }),
          bc("airfoil", { type: "nutUSpaldingWallFunction", value: uni(0) }),
        ]),
      ),
      f(
        "Allrun",
        allrun(`
runApplication blockMesh
runApplication checkMesh -allGeometry -allTopology
runApplication simpleFoam
python3 scripts/polar.py
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/polar.py", polar, "python"),
      f("scripts/alpha_sweep.py", sweep, "python"),
      f("geometry/naca00" + String(p.t).padStart(2, "0") + ".dat", dat.join("\n") + "\n", "text"),
    ];
  },
  geometry: {
    description:
      "Symmetric NACA 4-digit section (chord 1) inside a C-shaped domain: semicircular nose region, upper/lower surface blocks, and two wake blocks that continue the mesh from the sharp trailing edge. polyLine edges carry the exact NACA coordinates.",
    model: [
      "A Selig-format coordinate file (geometry/naca00tt.dat) is generated with the case – import it into XFOIL, Gmsh, FreeCAD (Spreadsheet → Sketcher) or OpenVSP to build 3-D wings.",
      "Cambered sections: replace the polyLine y-values by the camber-line formulas (NACA 4-digit: m, p) and shift vertices 0/1/3/4 accordingly; the topology is unchanged.",
      "3-D finite wing: extrude section, create a half-span O-grid or use snappyHexMesh with the extruded STL (see P10 workflow).",
    ],
    notes: [
      "Edge consistency: radial grading (ER) is identical on every shared radial edge; the wake centre-line edge uses grading 15 in both wake blocks, and the wake outlet edge a coarse first cell (edgeGrading).",
      "Local x/y of each hex were chosen to keep (x × y) pointing to +z – the order of vertices in each hex list is therefore not arbitrary.",
      "The far-field is a single 'farfield' patch with freestream BCs, valid for any flow direction (α arbitrary, mesh fixed).",
    ],
    extensions: ["High-lift: add a slat/flap (multi-element, overset or snappyHexMesh)", "Gurney flap / blunt TE (open TE formula, one extra block)", "Cascade: periodic top/bottom (turbomachinery)", "γ–Reθ transition (kOmegaSSTLM) for Re ≈ 10⁶"],
    external: [
      { label: "NASA TMR – NACA 0012 validation data", url: "https://turbmodels.larc.nasa.gov/naca0012_val.html" },
      { label: "UIUC Airfoil Coordinates Database", url: "https://m-selig.ae.illinois.edu/ads/coord_database.html" },
    ],
  },
  steps: [
    { title: "Unpack", text: "", cmd: "unzip airfoil.zip -d airfoil && cd airfoil && chmod +x Allrun Allclean" },
    { title: "Mesh", text: "Expect 'Mesh OK'. If checkMesh reports high aspect ratio (>1000) increase the target y⁺ or reduce the wall-normal growth.", cmd: "blockMesh | tee log.blockMesh\ncheckMesh -allGeometry -allTopology | tee log.checkMesh" },
    { title: "Solve", text: "~1500–3000 SIMPLEC iterations; Cl/Cd converge before residuals.", cmd: "simpleFoam > log.simpleFoam &\ntail -f log.simpleFoam | grep -E '^Time|Solving for Ux'" },
    { title: "Polar point", text: "", cmd: "python3 scripts/polar.py" },
    { title: "α-sweep (parametric)", text: "Clones the case for each α, runs sequentially and writes polar.csv.", cmd: "python3 scripts/alpha_sweep.py 0 4 8 10 12" },
  ],
  post: [
    { title: "Cp distribution", text: "Sample p on the airfoil patch (ParaView: Extract Block → Plot On Sorted Lines) and plot −Cp = −(p)/(½U²) vs x/c. Compare with XFOIL (viscous) for validation." },
    { title: "Wall shear / separation", text: "Run wallShearStress to see Cf; Cf = 0 marks separation on the suction side at high α.", cmd: "postProcess -func wallShearStress -latestTime" },
    { title: "Mesh independence", text: "Triple nN, nTop (coarse/medium/fine), report ΔC_d; use the GCI calculator." },
  ],
  validation: [
    { metric: "Cl (α = 10°, Re = 6×10⁶, fully turbulent SA)", target: "≈ 1.09 (TMR/exp ≈ 1.05–1.10)", source: "Ladson 1988; NASA TMR" },
    { metric: "Cd (α = 0°)", target: "≈ 0.0081 (grid-converged SA)", source: "NASA TMR" },
    { metric: "Linear lift slope", target: "dCl/dα ≈ 0.11 – 0.12 per deg", source: "thin-airfoil theory / Ladson" },
  ],
  pitfalls: [
    "Fully-turbulent SA over-predicts Cd compared to experiments with natural transition at Re < 3×10⁶ – this is a model, not a bug.",
    "Using velocity-direction change (α) with a fixed mesh keeps the mesh quality constant – do not rotate the mesh for sweeps.",
    "freestreamVelocity/freestreamPressure exist in OpenFOAM-ESI ≥ v1812; on Foundation versions use the same names but set 'freestreamBC' accordingly.",
  ],
  refs: ["spalart1994", "ladson1988", "pope2000", "wilcox2006", "roache1994", "menter2003"],
};
export default project;
