import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, forceCoeffs, fvSchemes, num, uni, uniV, D, fmt, solveGrading, turbProps, transport } from "@/lib/site/foam";

const viv = `#!/usr/bin/env python3
"""FSI response of the elastically-mounted cylinder from the 6-DoF report in the solver log + forceCoeffs.
usage: python3 scripts/viv_response.py <D> <U> <fn>"""
import re, sys, glob
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
D, U, fn = map(float, sys.argv[1:4])
t, y, cur = [], [], None
for line in open("log.pimpleFoam"):
    m = re.match(r"^Time = ([-+0-9.eE]+)\\s*$", line)
    if m: cur = float(m.group(1)); continue
    m = re.search(r"Centre of mass: \\(([-+0-9.eE]+) ([-+0-9.eE]+) ([-+0-9.eE]+)\\)", line)
    if m and cur is not None:
        if t and t[-1] == cur: y[-1] = float(m.group(2))     # keep last outer corrector of the step
        else: t.append(cur); y.append(float(m.group(2)))
t, y = np.array(t), np.array(y) / D
t0 = t[0] + 0.5 * (t[-1] - t[0]); sel = t >= t0
tu = np.linspace(t[sel][0], t[sel][-1], 1 << 14); yu = np.interp(tu, t, y)
sp = np.abs(np.fft.rfft((yu - yu.mean()) * np.hanning(len(tu)), 8 * len(tu)))
fr = np.fft.rfftfreq(8 * len(tu), tu[1] - tu[0]); fy = fr[np.argmax(sp[1:]) + 1]
print(f"A_max/D = {np.abs(yu).max():.3f}   A_rms/D = {yu.std():.3f}")
print(f"f_y = {fy:.4f}   f_y/f_n = {fy/fn:.3f}   (lock-in if ~ 1)   St_y = {fy*D/U:.4f}")
fig, ax = plt.subplots(figsize=(7, 3)); ax.plot(t * U / D, y, lw=.8); ax.set_xlabel("t U / D"); ax.set_ylabel("y / D"); ax.grid(alpha=.3)
plt.tight_layout(); plt.savefig("viv_response.png", dpi=180)
`;

const project: Project = {
  id: "viv-fsi",
  code: "P09",
  title: "Vortex-induced vibration of an elastic cylinder (FSI)",
  subtitle: "Strongly-coupled 1-DoF fluid–structure interaction with sixDoFRigidBodyMotion, deforming O-grid",
  category: "Fluid–structure interaction",
  level: "PhD",
  solver: "pimpleFoam + dynamicMotionSolverFvMesh (6-DoF)",
  hours: "12–16 h",
  cells: "13 k (default)",
  industry: "Offshore risers & mooring lines, heat-exchanger tube banks, chimney stacks, bridge hangers, energy harvesting (VIVACE) — the quintessential FSI problem for fatigue-life assessment.",
  summary:
    "The cylinder of project P02 is mounted on a linear spring-damper that allows motion only in the cross-flow direction. The rigid-body equation of motion is integrated by Newmark inside OpenFOAM every time step, with the pressure/viscous force from the fluid, and the mesh is deformed by SLERP blending between an inner rigid zone and a fixed outer zone. Mass ratio m*, reduced velocity U_r and damping ζ are inputs.",
  objectives: [
    "Formulate partitioned FSI with ALE moving mesh and derive the spring-mass-damper parameters from m*, U_r and ζ.",
    "Configure sixDoFRigidBodyMotion with constraints (line, orientation) and restraints (linearSpring).",
    "Understand added-mass effects and when strong coupling (outer correctors, relaxation) is required.",
    "Extract amplitude and frequency response; identify lock-in and compare with literature.",
  ],
  physics: [
    "When the shedding frequency approaches the natural frequency f_n of the structure the cylinder locks in (f_y/f_n ≈ 1) and large amplitudes (A/D ≈ 0.5–1) occur over a range of reduced velocity.",
    "Added mass lowers the effective natural frequency of light bodies; for m* ≲ 2 explicit coupling becomes unstable (added-mass instability).",
  ],
  equations: [
    { label: "Structural dynamics (1-DoF)", tex: "m\\ddot y+c\\dot y+k\\,y=F_y(t)=\\tfrac12\\rho U^2 D\\,\\ell_z\\,C_l(t)" },
    { label: "Mass ratio, reduced velocity, damping", tex: "m^*=\\frac{m}{\\rho\\pi D^2\\ell_z/4},\\quad U_r=\\frac{U}{f_nD},\\quad \\zeta=\\frac{c}{2\\sqrt{km}}" },
    { label: "Natural frequency / stiffness", tex: "f_n=\\frac{1}{2\\pi}\\sqrt{\\frac{k}{m}},\\quad k=m(2\\pi f_n)^2" },
    { label: "Newmark time integration", tex: "\\dot y^{n+1}=\\dot y^n+\\Delta t[(1-\\gamma)\\ddot y^n+\\gamma\\ddot y^{n+1}],\\;\\;y^{n+1}=y^n+\\Delta t\\dot y^n+\\Delta t^2[(\\tfrac12-\\beta)\\ddot y^n+\\beta\\ddot y^{n+1}]" },
    { label: "ALE momentum", tex: "\\frac{\\partial\\mathbf u}{\\partial t}\\Big|_{\\chi}+\\nabla\\!\\cdot\\big[(\\mathbf u-\\mathbf u_{m})\\mathbf u\\big]=-\\nabla p+\\nu\\nabla^2\\mathbf u" },
    { label: "Geometric conservation law", tex: "\\frac{d}{dt}\\int_{V(t)}dV=\\oint_{\\partial V(t)}\\mathbf u_m\\!\\cdot d\\mathbf S" },
    { label: "Added-mass instability criterion (qualitative)", tex: "\\rho_f/\\rho_s\\;\\gtrsim\\;1\\;\\Rightarrow\\;\\text{explicit coupling diverges (Causin et al. 2005)}" },
  ],
  params: [
    { key: "Re", label: "Reynolds number", value: 100, min: 60, max: 180, step: 5 },
    { key: "D", label: "Diameter", unit: "m", value: 1, min: 0.001, max: 10, step: 0.001 },
    { key: "U", label: "Free-stream velocity", unit: "m/s", value: 1, min: 0.01, max: 100, step: 0.01 },
    { key: "mStar", label: "Mass ratio m*", value: 10, min: 2, max: 50, step: 0.5, group: "Structure", hint: "< 2 needs strong coupling" },
    { key: "Ur", label: "Reduced velocity U_r", value: 5, min: 2, max: 12, step: 0.25, group: "Structure", hint: "lock-in ≈ 4–8 for Re=100" },
    { key: "zeta", label: "Damping ratio ζ", value: 0, min: 0, max: 0.2, step: 0.005, group: "Structure" },
    { key: "Rfar", label: "Far-field radius", unit: "D", value: 20, min: 12, max: 40, step: 1, group: "Mesh" },
    { key: "inner", label: "Rigid-motion zone (innerDistance)", unit: "D", value: 3, min: 1, max: 8, step: 0.5, group: "Mesh" },
    { key: "outer", label: "Fixed zone starts (outerDistance)", unit: "D", value: 12, min: 4, max: 30, step: 0.5, group: "Mesh" },
    { key: "Nr", label: "Radial cells", value: 90, min: 50, max: 200, step: 5, int: true, group: "Mesh" },
    { key: "Nt", label: "Cells per 90° arc", value: 36, min: 20, max: 80, step: 2, int: true, group: "Mesh" },
    { key: "ER", label: "Radial expansion", value: 80, min: 10, max: 300, step: 5, group: "Mesh" },
    { key: "tEnd", label: "End time", unit: "D/U", value: 150, min: 50, max: 500, step: 10 },
    { key: "relax", label: "Acceleration relaxation", value: 0.7, min: 0.3, max: 1, step: 0.05, hint: "lower for small m*" },
  ],
  derived: (p) => {
    const d = 0.1 * p.D,
      fn = p.U / (p.Ur * p.D);
    const m = p.mStar * ((Math.PI * p.D * p.D) / 4) * d;
    const k = m * Math.pow(2 * Math.PI * fn, 2);
    const c = 2 * p.zeta * Math.sqrt(k * m);
    const St = 0.2684 - 1.0356 / Math.sqrt(p.Re);
    const fs = (St * p.U) / p.D;
    return [
      { label: "ν", value: `${fmt((p.U * p.D) / p.Re)} m²/s` },
      { label: "Natural frequency f_n", value: `${fmt(fn)} Hz`, note: `period ${fmt(1 / fn, 3)} s` },
      { label: "Shedding frequency (fixed cyl.)", value: `${fmt(fs)} Hz`, note: `f_s/f_n = ${fmt(fs / fn, 3)}` },
      { label: "Mass of slab m", value: `${fmt(m)} kg` },
      { label: "Spring stiffness k", value: `${fmt(k)} N/m` },
      { label: "Damper c", value: `${fmt(c)} N·s/m` },
      { label: "Mesh-zone check", value: p.outer > p.inner && p.outer < p.Rfar ? "inner < outer < R_far ✓" : "invalid ordering", warn: !(p.outer > p.inner && p.outer < p.Rfar) },
      { label: "Added-mass risk", value: p.mStar < 2 ? "HIGH – strong coupling" : "moderate", warn: p.mStar < 2 },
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
    const fn = p.U / (p.Ur * p.D);
    const m = p.mStar * ((Math.PI * p.D * p.D) / 4) * d;
    const k = m * Math.pow(2 * Math.PI * fn, 2);
    const c = 2 * p.zeta * Math.sqrt(k * m);
    const Iz = 0.5 * m * R * R,
      Ixy = m * (R * R / 4 + (d * d) / 12);
    const V = (x: number, y: number, z: number) => `    (${num(x)} ${num(y)} ${num(z)})`;
    const verts = [[a, -a], [a, a], [-a, a], [-a, -a], [b, -b], [b, b], [-b, b], [-b, -b]];
    const vl = [...verts.map(([x, y]) => V(x, y, zm)), ...verts.map(([x, y]) => V(x, y, zp))].join("\n");
    const arcs = (zz: number, o: number) =>
      [
        `    arc ${o} ${1 + o} (${num(R)} 0 ${num(zz)})`,
        `    arc ${1 + o} ${2 + o} (0 ${num(R)} ${num(zz)})`,
        `    arc ${2 + o} ${3 + o} (${num(-R)} 0 ${num(zz)})`,
        `    arc ${3 + o} ${o} (0 ${num(-R)} ${num(zz)})`,
        `    arc ${4 + o} ${5 + o} (${num(Ro)} 0 ${num(zz)})`,
        `    arc ${5 + o} ${6 + o} (0 ${num(Ro)} ${num(zz)})`,
        `    arc ${6 + o} ${7 + o} (${num(-Ro)} 0 ${num(zz)})`,
        `    arc ${7 + o} ${4 + o} (0 ${num(-Ro)} ${num(zz)})`,
      ].join("\n");
    const blk = (s: string) => `    hex (${s}) (${p.Nr} ${p.Nt} 1) simpleGrading (${num(p.ER)} 1 1)`;
    const gmax = solveGrading(Ro - R, p.Nr, 0.01 * p.D).ER;
    void gmax;
    const blockMesh = dict(
      "blockMeshDict",
      `
// O-grid (same topology as P02). Local x = radial, local y = tangential.
scale   1;

vertices
(
${vl}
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
    const pd = dict(
      "pointDisplacement",
      `
dimensions      ${D.m};

internalField   uniform (0 0 0);

boundaryField
{
    cylinder
    {
        type            calculated;
        value           uniform (0 0 0);
    }
    "(inlet|outlet|top|bottom)"
    {
        type            fixedValue;
        value           uniform (0 0 0);
    }
    #includeEtc "caseDicts/setConstraintTypes"
}`,
      "pointVectorField",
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
          writeInterval: tEnd / 10,
          adjust: true,
          maxCo: 0.5,
          maxDeltaT: 0.02 * tc,
          format: "binary",
          purgeWrite: 3,
          functions: forceCoeffs({ patches: "cylinder", magU: p.U, lRef: p.D, aRef: p.D * d, lift: "(0 1 0)", drag: "(1 0 0)" }),
        }),
      ),
      f(
        "system/fvSchemes",
        fvSchemes({
          ddt: "Euler",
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
    "pcorr.*"
    {
        solver          PCG;
        preconditioner  DIC;
        tolerance       1e-06;
        relTol          0;
    }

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
    nOuterCorrectors    3;
    nCorrectors         2;
    nNonOrthogonalCorrectors 1;
}`,
        ),
      ),
      f("constant/transportProperties", transport(nu)),
      f("constant/turbulenceProperties", turbProps("laminar")),
      f(
        "constant/dynamicMeshDict",
        dict(
          "dynamicMeshDict",
          `
dynamicFvMesh   dynamicMotionSolverFvMesh;

motionSolverLibs ("libsixDoFRigidBodyMotion.so");

motionSolver    sixDoFRigidBodyMotion;

patches         (cylinder);
innerDistance   ${num(p.inner * p.D)};
outerDistance   ${num(p.outer * p.D)};

// slab of the cylinder (thickness ${num(d)} m)
mass            ${num(m)};
centreOfMass    (0 0 0);
momentOfInertia (${num(Ixy)} ${num(Ixy)} ${num(Iz)});
velocity        (0 ${num(0.01 * p.U)} 0);        // small initial cross-flow kick seeds the lock-in

rho             rhoInf;
rhoInf          1;                         // pimpleFoam pressure is kinematic: force = rhoInf * integral(p n dS)
report          on;

accelerationRelaxation ${num(p.relax)};

solver
{
    type            Newmark;
}

constraints
{
    crossFlowOnly
    {
        sixDoFRigidBodyMotionConstraint line;
        direction       (0 1 0);
    }
    noRotation
    {
        sixDoFRigidBodyMotionConstraint orientation;
    }
}

restraints
{
    spring
    {
        sixDoFRigidBodyMotionRestraint linearSpring;
        anchor          (0 0 0);
        refAttachmentPt (0 0 0);
        stiffness       ${num(k)};
        damping         ${num(c)};
        restLength      0;
    }
}`,
        ),
      ),
      f("0/pointDisplacement", pd),
      f(
        "0/U",
        field("vector", "U", D.U, uniV(p.U, 0.05 * p.U, 0), [
          bc("inlet", { type: "fixedValue", value: uniV(p.U, 0, 0) }),
          bc("outlet", { type: "inletOutlet", inletValue: uniV(0, 0, 0), value: uniV(p.U, 0, 0) }),
          bc("\"(top|bottom)\"", { type: "slip" }),
          bc("cylinder", { type: "movingWallVelocity", value: uniV(0, 0, 0) }),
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
pimpleFoam > log.pimpleFoam 2>&1
python3 scripts/viv_response.py ${num(p.D)} ${num(p.U)} ${num(fn)}
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/viv_response.py", viv, "python"),
    ];
  },
  geometry: {
    description: "Same four-block O-grid as P02 (radius Rfar·D). Cells within innerDistance of the cylinder translate rigidly with it; cells beyond outerDistance never move; between them displacement decays smoothly (SLERP blending).",
    model: [
      "2-D slab of an elastically-supported circular cylinder (analytic geometry). Equivalent 3-D industrial model: flexible riser segment with cell zones along the span and a beam FE solver (preCICE + CalculiX).",
      "For FSI with deformable structures (flexible plate/flap) OpenFOAM must be coupled to a structural solver – use preCICE with the OpenFOAM adapter, e.g. the official 'perpendicular-flap' and Turek–Hron FSI3 tutorials (see links).",
    ],
    notes: [
      "The cylinder patch must be listed in 'patches'; pointDisplacement needs type calculated on it.",
      "Mesh quality stays high near the cylinder because the inner zone is rigid. Keep outerDistance < Rfar − 3 D so the outer boundary is not displaced.",
      "pimpleFoam with a dynamic mesh needs 'pcorr' solver entries (flux correction) – included in fvSolution.",
    ],
    extensions: ["Two-DoF (in-line + cross-flow) via second line constraint removal", "Flow-induced rotation (galloping, flutter) with linearAxialAngularSpring", "Tube bundles & array interference", "Partitioned coupling with CalculiX/FEniCS via preCICE for flexible structures"],
    external: [
      { label: "preCICE – multi-physics coupling library", url: "https://precice.org" },
      { label: "preCICE tutorials (perpendicular flap, FSI3)", url: "https://precice.org/tutorials.html" },
    ],
  },
  steps: [
    { title: "Unpack", text: "", cmd: "unzip viv-fsi.zip -d viv-fsi && cd viv-fsi && chmod +x Allrun Allclean" },
    { title: "Mesh & check", text: "Verify first-layer clustering (ParaView, Surface With Edges). Max non-orthogonality < 10°.", cmd: "blockMesh && checkMesh" },
    { title: "Run the FSI simulation", text: "Output includes '6-DoF rigid body motion' blocks (centre of mass, velocity) each step.", cmd: "pimpleFoam > log.pimpleFoam 2>&1 &\ntail -f log.pimpleFoam | grep -E '^Time|Centre of mass|Courant'" },
    { title: "Monitor cross-flow displacement", text: "Wait for the displacement envelope to saturate (typically t > 80 D/U).", cmd: "grep 'Centre of mass' log.pimpleFoam | awk '{print $5}' | tr -d '()' | tail -5" },
    { title: "Response analysis", text: "A/D, frequency ratio from FFT.", cmd: "python3 scripts/viv_response.py 1 1 0.2" },
    { title: "Parameter study", text: "Regenerate the case for U_r = 3 … 10 (Parameters tab) and plot A_max/D and f_y/f_n versus U_r → VIV response branches." },
  ],
  post: [
    { title: "Mesh motion visualisation", text: "ParaView: Warp By Vector is not required – the mesh itself moves; show 'Surface With Edges' and step through time." },
    { title: "Phase lag Cl vs y", text: "Cross-correlate y(t) and Cl(t): phase jump of ≈ 180° marks the end of lock-in (Govardhan & Williamson 2000, Shiels et al. 2001)." },
    { title: "Energy balance", text: "Mean power input P = ⟨F_y · ẏ⟩ must equal damper dissipation c⟨ẏ²⟩ at steady state – good check of coupling quality." },
  ],
  validation: [
    { metric: "Lock-in: f_y/f_n", target: "≈ 1 (0.9–1.2) for U_r 4–8 (low m*)", source: "Anagnostopoulos & Bearman 1992; Williamson & Govardhan 2004" },
    { metric: "Peak amplitude A_max/D (Re ≈ 100, low damping)", target: "0.4 – 0.7", source: "Shiels, Leonard & Roshko 2001; Singh & Mittal 2005" },
    { metric: "Energy-balance residual", target: "< 5 %", source: "course criterion" },
  ],
  pitfalls: [
    "Too small outerDistance forces large cell distortion in the outer region – negative volumes. Keep the ratio outer/inner ≥ 3.",
    "Initial displacement is exactly zero and the flow symmetric: without the initial velocity (0.01 U) and the transverse 5 % in 0/U the cylinder stays still for a long time.",
    "Strong added mass (m* ≲ 2) diverges with weak coupling – raise nOuterCorrectors to 6–10 and lower accelerationRelaxation to 0.4.",
  ],
  refs: ["williamson2004", "anagnostopoulos1992", "shiels2001", "causin2005", "bungartz2016", "jasak2006", "hron2006"],
};
export default project;
