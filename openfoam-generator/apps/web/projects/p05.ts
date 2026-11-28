import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, fvSchemes, num, setsFO, uni, uniV, D, fmt, turbProps } from "@/lib/site/foam";

const nuss = `#!/usr/bin/env python3
"""Nusselt number & max velocities vs. de Vahl Davis (1983) benchmark.
usage: python3 scripts/nusselt.py <H> <alpha> <dT> <Ra>"""
import sys, glob, re
import numpy as np
H, alpha, dT, Ra = map(float, sys.argv[1:5])

def last_vec(name):
    fn = sorted(glob.glob(f"postProcessing/{name}/*/surfaceFieldValue.dat"), key=lambda s: float(s.split("/")[-2]))[-1]
    line = [l for l in open(fn) if l.strip() and not l.startswith("#")][-1]
    return [float(v) for v in re.findall(r"[-+]?\\d*\\.?\\d+(?:[eE][-+]?\\d+)?", line)]

t, gx, gy, gz = last_vec("hotWallGrad")
Nu_h = -H * gx / dT
t, gx, gy, gz = last_vec("coldWallGrad")
Nu_c = -H * gx / dT
print(f"Nu_hot = {Nu_h:.4f}   Nu_cold = {Nu_c:.4f}   (should be equal: energy balance error {abs(Nu_h-Nu_c)/Nu_h*100:.2f} %)")

def prof(name, col):
    tdir = sorted(glob.glob(f"postProcessing/{name}/*"), key=lambda s: float(s.split("/")[-1]))[-1]
    d = np.loadtxt(glob.glob(tdir + f"/{name}*.xy")[0])  # x y z Ux Uy Uz T
    return d
v = prof("vertLine", 3)
h = prof("horizLine", 3)
umax = v[:, 3].max() * H / alpha
vmax = h[:, 4].max() * H / alpha
print(f"u_max H/alpha = {umax:.3f}  at y/H = {v[np.argmax(v[:,3]),1]/H:.3f}")
print(f"v_max H/alpha = {vmax:.3f}  at x/H = {h[np.argmax(h[:,4]),0]/H:.3f}")
ref = {1e3: (1.118, 3.649, 3.697), 1e4: (2.243, 16.178, 19.617), 1e5: (4.519, 34.73, 68.59), 1e6: (8.800, 64.63, 219.36)}
if Ra in ref:
    r = ref[Ra]
    print(f"de Vahl Davis: Nu = {r[0]}, u_max = {r[1]}, v_max = {r[2]}")
    print(f"errors: Nu {100*(Nu_h-r[0])/r[0]:+.2f} %, u_max {100*(umax-r[1])/r[1]:+.2f} %, v_max {100*(vmax-r[2])/r[2]:+.2f} %")
`;

const project: Project = {
  id: "natconv",
  code: "P05",
  title: "Natural convection in a differentially heated cavity",
  subtitle: "Boussinesq buoyant flow, Rayleigh-number-driven parameterisation, Nusselt-number benchmark",
  category: "Heat transfer",
  level: "Intermediate",
  solver: "buoyantBoussinesqPimpleFoam",
  hours: "5–6 h",
  cells: "6.4 k (default)",
  industry: "Electronics cooling, building envelopes & glazing, nuclear-reactor cavity cooling, solar collectors, battery-pack thermal management.",
  summary:
    "The physical properties (ν, α, β) are derived from a prescribed Rayleigh and Prandtl number so you simulate a non-dimensionally exact benchmark. Function objects compute the wall temperature gradients and a Python script evaluates the Nusselt number and peak velocities against de Vahl Davis (1983).",
  objectives: [
    "Understand the Boussinesq approximation and the reduced pressure p_rgh formulation.",
    "Parameterise a buoyant case by Ra and Pr and design a mesh that resolves the thermal boundary layer.",
    "Compute wall heat flux through the grad(T) function object and verify the global energy balance.",
    "Compare transient-to-steady pseudo-time stepping with a steady solver.",
  ],
  physics: [
    "Laminar steady natural convection for Ra ≤ 10⁶ (unsteady for Ra ≳ 2×10⁸ in a square cavity).",
    "Thermal boundary layer thickness δ_T ≈ H/Nu; at least 8–10 cells in δ_T are required.",
  ],
  equations: [
    { label: "Boussinesq momentum", tex: "\\frac{D\\mathbf u}{Dt}=-\\nabla p_{rgh}-\\mathbf g\\cdot\\mathbf h\\,\\nabla\\rho_k\\;+\\;\\nu\\nabla^2\\mathbf u,\\quad \\rho_k=1-\\beta(T-T_{ref})" },
    { label: "Energy", tex: "\\frac{DT}{Dt}=\\alpha\\nabla^2T,\\quad \\alpha=\\frac{\\nu}{Pr}" },
    { label: "Rayleigh number", tex: "Ra=\\frac{g\\,\\beta\\,\\Delta T\\,H^{3}}{\\nu\\,\\alpha}" },
    { label: "Derived viscosity", tex: "\\nu=\\sqrt{\\frac{g\\beta\\Delta T H^3\\,Pr}{Ra}}" },
    { label: "Average Nusselt number", tex: "\\overline{Nu}=\\frac{1}{\\Delta T}\\int_0^{H}\\left(-\\frac{\\partial T}{\\partial x}\\right)_{wall}dy" },
    { label: "Velocity scale", tex: "U_{ref}=\\frac{\\alpha}{H}\\sqrt{Ra}" },
  ],
  params: [
    { key: "Ra", label: "Rayleigh number", value: 1e5, min: 1e3, max: 1e6, step: 1e3, hint: "benchmarks: 10³, 10⁴, 10⁵, 10⁶" },
    { key: "Pr", label: "Prandtl number", value: 0.71, min: 0.1, max: 10, step: 0.01 },
    { key: "H", label: "Cavity size", unit: "m", value: 1, min: 0.05, max: 5, step: 0.05 },
    { key: "dT", label: "Temperature difference", unit: "K", value: 10, min: 1, max: 50, step: 1 },
    { key: "TRef", label: "Mean temperature", unit: "K", value: 300, min: 250, max: 400, step: 5 },
    { key: "N", label: "Cells per direction", value: 80, min: 20, max: 200, step: 2, int: true, group: "Mesh" },
    { key: "ER", label: "Wall clustering (last/first)", value: 6, min: 1, max: 20, step: 0.5, group: "Mesh" },
    { key: "tF", label: "Run length factor", value: 400, min: 100, max: 2000, step: 50, hint: "t_end = tF · H²/(α√Ra)" },
    { key: "maxCo", label: "Max Courant", value: 0.5, min: 0.1, max: 1, step: 0.05 },
  ],
  derived: (p) => {
    const g = 9.81;
    const beta = 1 / p.TRef;
    const nu = Math.sqrt((g * beta * p.dT * Math.pow(p.H, 3) * p.Pr) / p.Ra);
    const alpha = nu / p.Pr;
    const tEnd = (p.tF * p.H * p.H) / (alpha * Math.sqrt(p.Ra));
    const Nu = 0.142 * Math.pow(p.Ra, 0.299);
    const r = Math.pow(p.ER, 1 / (p.N / 2 - 1));
    const h1 = ((p.H / 2) * (r - 1)) / (Math.pow(r, p.N / 2) - 1);
    const dT = p.H / Nu;
    const nBL = r > 1.0001 ? Math.log(1 + (dT * (r - 1)) / h1) / Math.log(r) : dT / h1;
    return [
      { label: "β = 1/T_ref", value: `${fmt(beta)} 1/K` },
      { label: "ν (derived)", value: `${fmt(nu)} m²/s` },
      { label: "α = ν/Pr", value: `${fmt(alpha)} m²/s` },
      { label: "Reference velocity", value: `${fmt((alpha / p.H) * Math.sqrt(p.Ra))} m/s` },
      { label: "End time", value: `${fmt(tEnd, 4)} s` },
      { label: "Expected Nu (fit)", value: fmt(Nu, 3), note: "Nu ≈ 0.142 Ra^0.299" },
      { label: "Cells in thermal BL", value: fmt(nBL, 3), warn: nBL < 8, note: nBL < 8 ? "refine or raise ER" : "OK (≥ 8)" },
      { label: "Resolved Ra", value: p.Ra > 1e6 ? "unsteady regime" : "steady laminar", warn: p.Ra > 1e6 },
    ];
  },
  files: (p) => {
    const g = 9.81,
      beta = 1 / p.TRef;
    const nu = Math.sqrt((g * beta * p.dT * Math.pow(p.H, 3) * p.Pr) / p.Ra);
    const alpha = nu / p.Pr;
    const tEnd = (p.tF * p.H * p.H) / (alpha * Math.sqrt(p.Ra));
    const Uref = (alpha / p.H) * Math.sqrt(p.Ra);
    const dx = p.H / p.N;
    const dt0 = (0.2 * dx) / Uref;
    const th = p.TRef + p.dT / 2,
      tc = p.TRef - p.dT / 2;
    const H = p.H,
      d = 0.1 * H;
    const gr = `((0.5 0.5 ${num(p.ER)}) (0.5 0.5 ${num(1 / p.ER)}))`;
    const T = field("scalar", "T", D.T, uni(p.TRef), [
      bc("hotWall", { type: "fixedValue", value: uni(th) }),
      bc("coldWall", { type: "fixedValue", value: uni(tc) }),
      bc("adiabatic", { type: "zeroGradient" }),
    ]);
    const walls = "\"(hotWall|coldWall|adiabatic)\"";
    return [
      f(
        "system/blockMeshDict",
        dict(
          "blockMeshDict",
          `
scale   1;

vertices
(
    (0 0 0) (${num(H)} 0 0) (${num(H)} ${num(H)} 0) (0 ${num(H)} 0)
    (0 0 ${num(d)}) (${num(H)} 0 ${num(d)}) (${num(H)} ${num(H)} ${num(d)}) (0 ${num(H)} ${num(d)})
);

blocks
(
    hex (0 1 2 3 4 5 6 7) (${p.N} ${p.N} 1) simpleGrading (${gr} ${gr} 1)
);

edges
(
);

boundary
(
    hotWall
    {
        type wall;
        faces ((0 4 7 3));
    }
    coldWall
    {
        type wall;
        faces ((1 2 6 5));
    }
    adiabatic
    {
        type wall;
        faces ((0 1 5 4) (3 7 6 2));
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
          app: "buoyantBoussinesqPimpleFoam",
          endTime: tEnd,
          deltaT: dt0,
          writeControl: "adjustableRunTime",
          writeInterval: tEnd / 10,
          adjust: true,
          maxCo: p.maxCo,
          maxDeltaT: tEnd / 200,
          functions: `
    gradT
    {
        type            grad;
        libs            (fieldFunctionObjects);
        field           T;
        result          gradT;
        executeControl  writeTime;
        writeControl    writeTime;
    }
    hotWallGrad
    {
        type            surfaceFieldValue;
        libs            (fieldFunctionObjects);
        writeControl    writeTime;
        writeFields     no;
        log             no;
        regionType      patch;
        name            hotWall;
        operation       areaAverage;
        fields          (gradT);
    }
    coldWallGrad
    {
        type            surfaceFieldValue;
        libs            (fieldFunctionObjects);
        writeControl    writeTime;
        writeFields     no;
        log             no;
        regionType      patch;
        name            coldWall;
        operation       areaAverage;
        fields          (gradT);
    }
${setsFO({
  name: "vertLine",
  fields: "U T",
  sets: [{ name: "vertLine", start: `(${num(H / 2)} 0 ${num(d / 2)})`, end: `(${num(H / 2)} ${num(H)} ${num(d / 2)})`, n: 201 }],
})}${setsFO({
  name: "horizLine",
  fields: "U T",
  sets: [{ name: "horizLine", start: `(0 ${num(H / 2)} ${num(d / 2)})`, end: `(${num(H)} ${num(H / 2)} ${num(d / 2)})`, n: 201 }],
})}`,
        }),
      ),
      f(
        "system/fvSchemes",
        fvSchemes({
          ddt: "Euler",
          div: `    default         none;
    div(phi,U)      Gauss linearUpwind grad(U);
    div(phi,T)      Gauss limitedLinear 1;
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
    p_rgh
    {
        solver          GAMG;
        smoother        DIC;
        tolerance       1e-8;
        relTol          0.01;
    }

    p_rghFinal
    {
        $p_rgh;
        relTol          0;
    }

    "(U|T)"
    {
        solver          PBiCGStab;
        preconditioner  DILU;
        tolerance       1e-8;
        relTol          0.01;
    }

    "(U|T)Final"
    {
        solver          PBiCGStab;
        preconditioner  DILU;
        tolerance       1e-8;
        relTol          0;
    }
}

PIMPLE
{
    momentumPredictor no;
    nOuterCorrectors 1;
    nCorrectors     2;
    nNonOrthogonalCorrectors 0;
    pRefCell        0;
    pRefValue       0;
}

relaxationFactors
{
    equations
    {
        ".*"            1;
    }
}`,
        ),
      ),
      f("constant/g", dict("g", `dimensions      [0 1 -2 0 0 0 0];\nvalue           (0 ${num(-g)} 0);`, "uniformDimensionedVectorField")),
      f(
        "constant/transportProperties",
        dict(
          "transportProperties",
          `
transportModel  Newtonian;

// laminar viscosity
nu              ${num(nu)};

// thermal expansion coefficient
beta            ${num(beta)};

// reference temperature
TRef            ${num(p.TRef)};

// laminar and turbulent Prandtl numbers
Pr              ${num(p.Pr)};
Prt             0.85;`,
        ),
      ),
      f("constant/turbulenceProperties", turbProps("laminar")),
      f("0/T", T),
      f(
        "0/U",
        field("vector", "U", D.U, uniV(0, 0, 0), [bc(walls, { type: "noSlip" })]),
      ),
      f(
        "0/p_rgh",
        field("scalar", "p_rgh", D.p, uni(0), [bc(walls, { type: "fixedFluxPressure", rho: "rhok", value: uni(0) })]),
      ),
      f("0/p", field("scalar", "p", D.p, uni(0), [bc(walls, { type: "calculated", value: uni(0) })])),
      f("0/alphat", field("scalar", "alphat", D.nu, uni(0), [bc(walls, { type: "alphatJayatillekeWallFunction", Prt: 0.85, value: uni(0) })])),
      f("0/nut", field("scalar", "nut", D.nu, uni(0), [bc(walls, { type: "nutkWallFunction", value: uni(0) })])),
      f(
        "Allrun",
        allrun(`
runApplication blockMesh
runApplication checkMesh
runApplication buoyantBoussinesqPimpleFoam
python3 scripts/nusselt.py ${num(H)} ${num(alpha)} ${num(p.dT)} ${num(p.Ra)}
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/nusselt.py", nuss, "python"),
    ];
  },
  geometry: {
    description: "Square cavity (2-D, one cell thick). Left wall hot (T_ref + ΔT/2), right wall cold (T_ref − ΔT/2), top and bottom adiabatic. Gravity acts in −y. One block with two-sided wall clustering in x and y.",
    model: [
      "2-D analytic geometry. For design-oriented work (industry): replace the square with an enclosure containing a heat source (PCB with chips) – create with blockMesh multi-block or snappyHexMesh + STL from FreeCAD.",
      "3-D cavity: set depth = H, 40 cells in z, replace front/back with adiabatic walls (Ra ≥ 10⁶ shows 3-D effects).",
    ],
    notes: [
      "Choose β = 1/T_ref (ideal gas) so that the Boussinesq approximation is consistent; keep ΔT/T_ref ≲ 0.1 (here 10/300).",
      "pRefCell/pRefValue is required: all walls are closed so p_rgh is determined only up to a constant.",
    ],
    extensions: ["Tilted cavity (rotate g)", "Heated obstacle in enclosure; conjugate solid wall via chtMultiRegionFoam", "Ra = 10⁸–10¹⁰ with LES/URANS (Module 5 & 8)", "Compressible buoyantPimpleFoam with thermophysical models for large ΔT"],
  },
  steps: [
    { title: "Unpack", text: "", cmd: "unzip natconv.zip -d natconv && cd natconv && chmod +x Allrun Allclean" },
    { title: "Mesh and check", text: "", cmd: "blockMesh | tee log.blockMesh\ncheckMesh | tee log.checkMesh" },
    { title: "Run buoyant solver", text: "Time step adapts to Co; verify T stays within [T_c, T_h] (bounded) in the log.", cmd: "buoyantBoussinesqPimpleFoam | tee log.buoyantBoussinesqPimpleFoam" },
    { title: "Benchmark comparison", text: "Writes Nu (hot/cold) and u_max, v_max errors.", cmd: "python3 scripts/nusselt.py 1 0.002146 10 1e5   # args: H  alpha=nu/Pr  dT  Ra (Allrun passes the exact values for your parameters)" },
    { title: "Steady-state check", text: "Nu_hot and Nu_cold must agree to < 0.5 %. If not, run longer (increase tF).", cmd: "grep -A2 areaAverage postProcessing/hotWallGrad/*/surfaceFieldValue.dat | tail -4" },
  ],
  post: [
    { title: "Isotherms & streamlines", text: "ParaView: Contour on T (11 levels) and Stream Tracer on U.", cmd: "paraview case.foam" },
    { title: "Local Nu(y)", text: "Plot −H/ΔT · ∂T/∂x along hotWall using the gradT field (Plot On Sorted Lines)." },
    { title: "Ra sweep", text: "Re-generate the case for Ra = 10³…10⁶; plot Nu(Ra) in log–log and fit the exponent (≈ 0.3)." },
  ],
  validation: [
    { metric: "Nu_avg (Ra = 10⁵)", target: "4.519", source: "de Vahl Davis 1983" },
    { metric: "u_max·H/α (Ra = 10⁵)", target: "34.73 at y/H = 0.855", source: "de Vahl Davis 1983" },
    { metric: "Nu_avg (Ra = 10⁶)", target: "8.800", source: "de Vahl Davis 1983" },
  ],
  pitfalls: [
    "buoyantFoam does not exist in OpenFOAM-ESI v2312 – the Boussinesq variant used here is buoyantBoussinesqPimpleFoam (compressible: buoyantPimpleFoam).",
    "Do not use steadyState ddt with this solver; pseudo-time stepping with PIMPLE is used.",
    "Too few cells in the thermal boundary layer under-predicts Nu by ≥ 5 %.",
  ],
  refs: ["devahl1983", "versteeg2007", "moukalled2016", "greenshields2022"],
};
export default project;
