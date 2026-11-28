import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, fvSchemes, num, uni, uniV, D, fmt } from "@/lib/site/foam";

const project: Project = {
  id: "forwardstep",
  code: "P07",
  title: "Supersonic flow over a forward-facing step",
  subtitle: "Density-based compressible solver (rhoCentralFoam), Kurganov–Tadmor flux, shock physics",
  category: "Compressible",
  level: "Advanced",
  solver: "rhoCentralFoam",
  hours: "4–6 h",
  cells: "7.6 k × factor²",
  industry: "Supersonic inlets and intakes, rocket-nozzle exhaust plumes, blast-wave loading, shock-boundary-layer interaction on hypersonic vehicles and wind-tunnel design.",
  summary:
    "The Woodward–Colella Mach-3 benchmark in a normalised-gas set-up where the speed of sound is exactly 1 m/s at 1 K. Mach number, γ and mesh multiplier are inputs; analytical normal-shock and Rayleigh pitot relations are displayed as reference values for verification.",
  objectives: [
    "Use a central-upwind, density-based solver with flux limiters and understand the CFL-acoustic time-step restriction.",
    "Set up thermophysical models (hePsiThermo, perfectGas, hConst) and non-dimensional gas properties.",
    "Verify against Rankine–Hugoniot and Rayleigh pitot-tube relations.",
    "Interpret shock structures: bow shock, Mach stem, reflected shocks, slip line.",
  ],
  physics: [
    "Inviscid compressible Euler flow with strong shocks; self-similar start-up with shock reflection from the step corner.",
    "Downstream of the corner a rarefaction fan forms; the Mach stem and slip line evolve unsteadily (t ≈ 2–4 flow-throughs).",
  ],
  equations: [
    { label: "Euler (conservative form)", tex: "\\frac{\\partial}{\\partial t}\\begin{pmatrix}\\rho\\\\\\rho\\mathbf u\\\\\\rho E\\end{pmatrix}+\\nabla\\!\\cdot\\begin{pmatrix}\\rho\\mathbf u\\\\\\rho\\mathbf u\\mathbf u+p\\mathbf I\\\\(\\rho E+p)\\mathbf u\\end{pmatrix}=0" },
    { label: "Kurganov–Tadmor flux", tex: "\\mathbf F_f=\\frac{a^{+}\\mathbf F_f^{+}-a^{-}\\mathbf F_f^{-}}{a^{+}-a^{-}}+\\frac{a^{+}a^{-}}{a^{+}-a^{-}}\\left(\\mathbf U^{-}-\\mathbf U^{+}\\right)" },
    { label: "Normal shock p-ratio", tex: "\\frac{p_2}{p_1}=1+\\frac{2\\gamma}{\\gamma+1}(M_1^2-1)" },
    { label: "Rayleigh pitot formula", tex: "\\frac{p_{02}}{p_1}=\\left[\\frac{(\\gamma+1)^2M^2}{4\\gamma M^2-2(\\gamma-1)}\\right]^{\\frac{\\gamma}{\\gamma-1}}\\frac{1-\\gamma+2\\gamma M^2}{\\gamma+1}" },
    { label: "Acoustic CFL", tex: "Co=\\frac{(|\\mathbf u|+a)\\,\\Delta t}{\\Delta x}\\le 0.2\\text{–}0.5" },
    { label: "Perfect gas", tex: "p=\\rho R T,\\quad R=C_p\\frac{\\gamma-1}{\\gamma},\\quad a=\\sqrt{\\gamma R T}" },
  ],
  params: [
    { key: "Ma", label: "Free-stream Mach number", value: 3, min: 1.5, max: 6, step: 0.1 },
    { key: "gamma", label: "Specific-heat ratio γ", value: 1.4, min: 1.1, max: 1.67, step: 0.01 },
    { key: "fac", label: "Mesh multiplier", value: 1, min: 1, max: 4, step: 1, int: true, hint: "cells × fac² (finer ⇒ crisper shocks)" },
    { key: "tEnd", label: "End time", unit: "s", value: 4, min: 1, max: 10, step: 0.5, hint: "domain length 3 m ⇒ 3/U per flow-through" },
    { key: "maxCo", label: "Max Courant", value: 0.2, min: 0.05, max: 0.5, step: 0.05 },
  ],
  derived: (p) => {
    const Cp = 2.5,
      R = (Cp * (p.gamma - 1)) / p.gamma,
      a = Math.sqrt(p.gamma * R),
      U = p.Ma * a;
    const g = p.gamma,
      M2 = p.Ma * p.Ma;
    const p2p1 = 1 + ((2 * g) / (g + 1)) * (M2 - 1);
    const p02 = Math.pow(((g + 1) * (g + 1) * M2) / (4 * g * M2 - 2 * (g - 1)), g / (g - 1)) * ((1 - g + 2 * g * M2) / (g + 1));
    return [
      { label: "R (gas constant)", value: fmt(R, 5), note: `W = ${fmt(8314.47 / R, 6)} kg/kmol` },
      { label: "Speed of sound a (T=1 K)", value: fmt(a, 5) },
      { label: "Inlet velocity U", value: fmt(U, 5), note: "= Ma · a" },
      { label: "Inlet density ρ", value: fmt(1 / (R * 1), 5), note: "p = 1, T = 1" },
      { label: "Cells", value: String((48 * 16 + 48 * 64 + 192 * 64) * p.fac * p.fac) },
      { label: "Normal-shock p₂/p₁", value: fmt(p2p1, 4), note: "Rankine–Hugoniot" },
      { label: "Max p on step face (p₀₂/p₁)", value: fmt(p02, 4), note: "Rayleigh pitot (stagnation)" },
      { label: "Flow-through time", value: `${fmt(3 / U, 3)} s`, note: `${fmt(p.tEnd / (3 / U), 3)} flow-throughs` },
    ];
  },
  files: (p) => {
    const Cp = 2.5,
      R = (Cp * (p.gamma - 1)) / p.gamma,
      a = Math.sqrt(p.gamma * R),
      U = p.Ma * a,
      W = 8314.47 / R,
      k = p.fac;
    const c = (a: number, b: number) => `${a * k} ${b * k} 1`;
    const pf = field("scalar", "p", D.pAbs, uni(1), [
      bc("inlet", { type: "fixedValue", value: uni(1) }),
      bc("outlet", { type: "inletOutlet", inletValue: uni(1), value: uni(1) }),
      bc("obstacle", { type: "zeroGradient" }),
    ]);
    return [
      f(
        "system/blockMeshDict",
        dict(
          "blockMeshDict",
          `
scale   1;

vertices
(
    (0 0 -0.05)
    (0.6 0 -0.05)
    (0 0.2 -0.05)
    (0.6 0.2 -0.05)
    (3 0.2 -0.05)
    (0 1 -0.05)
    (0.6 1 -0.05)
    (3 1 -0.05)
    (0 0 0.05)
    (0.6 0 0.05)
    (0 0.2 0.05)
    (0.6 0.2 0.05)
    (3 0.2 0.05)
    (0 1 0.05)
    (0.6 1 0.05)
    (3 1 0.05)
);

blocks
(
    hex (0 1 3 2 8 9 11 10) (${c(48, 16)}) simpleGrading (1 1 1)
    hex (2 3 6 5 10 11 14 13) (${c(48, 64)}) simpleGrading (1 1 1)
    hex (3 4 7 6 11 12 15 14) (${c(192, 64)}) simpleGrading (1 1 1)
);

edges
(
);

boundary
(
    inlet
    {
        type patch;
        faces ((0 8 10 2) (2 10 13 5));
    }
    outlet
    {
        type patch;
        faces ((4 7 15 12));
    }
    bottom
    {
        type symmetryPlane;
        faces ((0 1 9 8));
    }
    top
    {
        type symmetryPlane;
        faces ((5 13 14 6) (6 14 15 7));
    }
    obstacle
    {
        type patch;
        faces ((1 3 11 9) (3 4 12 11));
    }
    frontAndBack
    {
        type empty;
        faces
        (
            (0 1 3 2) (2 3 6 5) (3 4 7 6)
            (8 9 11 10) (10 11 14 13) (11 12 15 14)
        );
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
          app: "rhoCentralFoam",
          endTime: p.tEnd,
          deltaT: 0.002 / k,
          writeControl: "adjustableRunTime",
          writeInterval: p.tEnd / 16,
          adjust: true,
          maxCo: p.maxCo,
          maxDeltaT: 1,
        }),
      ),
      f(
        "system/fvSchemes",
        fvSchemes({
          ddt: "Euler",
          div: `    default         none;
    div(tauMC)      Gauss linear;`,
          interp: `    default         linear;
    reconstruct(rho) vanLeer;
    reconstruct(U)  vanLeerV;
    reconstruct(T)  vanLeer;`,
          extra: `\nfluxScheme      Kurganov;`,
        }),
      ),
      f(
        "system/fvSolution",
        dict(
          "fvSolution",
          `
solvers
{
    "(rho|rhoU|rhoE)"
    {
        solver          diagonal;
    }

    U
    {
        solver          smoothSolver;
        smoother        GaussSeidel;
        nSweeps         2;
        tolerance       1e-09;
        relTol          0.01;
    }

    h
    {
        $U;
        tolerance       1e-10;
        relTol          0;
    }
}`,
        ),
      ),
      f(
        "constant/thermophysicalProperties",
        dict(
          "thermophysicalProperties",
          `
thermoType
{
    type            hePsiThermo;
    mixture         pureMixture;
    transport       const;
    thermo          hConst;
    equationOfState perfectGas;
    specie          specie;
    energy          sensibleInternalEnergy;
}

// "normalised" inviscid gas: speed of sound a = sqrt(gamma R T) = ${num(a, 6)} m/s at T = 1 K
mixture
{
    specie
    {
        molWeight       ${num(W, 7)};
    }
    thermodynamics
    {
        Cp              ${Cp};
        Hf              0;
    }
    transport
    {
        mu              0;
        Pr              1;
    }
}`,
        ),
      ),
      f("constant/turbulenceProperties", dict("turbulenceProperties", "simulationType  laminar;")),
      f("0/p", pf),
      f(
        "0/T",
        field("scalar", "T", D.T, uni(1), [
          bc("inlet", { type: "fixedValue", value: uni(1) }),
          bc("outlet", { type: "inletOutlet", inletValue: uni(1), value: uni(1) }),
          bc("obstacle", { type: "zeroGradient" }),
        ]),
      ),
      f(
        "0/U",
        field("vector", "U", D.U, uniV(U, 0, 0), [
          bc("inlet", { type: "fixedValue", value: uniV(U, 0, 0) }),
          bc("outlet", { type: "inletOutlet", inletValue: uniV(U, 0, 0), value: uniV(U, 0, 0) }),
          bc("obstacle", { type: "slip" }),
        ]),
      ),
      f(
        "Allrun",
        allrun(`
runApplication blockMesh
runApplication checkMesh
runApplication rhoCentralFoam
runApplication postProcess -func MachNo -latestTime
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
    ];
  },
  geometry: {
    description: "Wind-tunnel 3 m × 1 m with a step 0.2 m high starting at x = 0.6 m (Woodward & Colella 1984). Three hex blocks; bottom and top are symmetry planes; the step is a slip wall (inviscid).",
    model: [
      "2-D benchmark geometry (analytic).",
      "Industry design suggestion: supersonic intake ramp – replace the step by a 10°/20° wedge ramp (move vertices 1/3 → ramp apex) and add a cowl lip; use symmetryPlane for the centre-line.",
      "Adding viscosity (mu ≠ 0 and RAS/LES) transforms it into a shock/boundary-layer interaction case; use wall-resolved layers.",
    ],
    notes: [
      "The 'normalised gas' trick makes Mach number equal to inlet speed when T = 1 K, p = 1 Pa (γ = 1.4).",
      "inletOutlet at the outlet is used because the flow is supersonic: all information leaves, no backflow expected.",
    ],
    extensions: ["Oblique shock on 15° wedge (tutorial wedge15Ma5)", "Shock tube with exact Riemann solution (shockTube tutorial)", "Hypersonic cone with real-gas (janaf) thermo", "Add AMR (rhoCentralFoam + dynamicRefineFvMesh)"],
    external: [{ label: "Woodward & Colella 1984 (original benchmark)", url: "https://doi.org/10.1016/0021-9991(84)90142-6" }],
  },
  steps: [
    { title: "Unpack", text: "", cmd: "unzip forwardstep.zip -d forwardstep && cd forwardstep && chmod +x Allrun Allclean" },
    { title: "Mesh", text: "", cmd: "blockMesh && checkMesh" },
    { title: "Solve", text: "Density-based explicit solver – time step is tiny; Co limit 0.2 recommended with vanLeer reconstruction.", cmd: "rhoCentralFoam | tee log.rhoCentralFoam" },
    { title: "Mach number field", text: "", cmd: "postProcess -func MachNo -latestTime" },
    { title: "Peak pressure on the step", text: "Compare with Rayleigh pitot value shown in the Parameters tab.", cmd: "postProcess -func 'patchAverage(name=obstacle, fields=(p))' -latestTime" },
  ],
  post: [
    { title: "Shadowgraph-like visualisation", text: "In ParaView apply Gradient Of Unstructured DataSet on rho, then colour |∇ρ| with a log scale – mimics a schlieren image." },
    { title: "Shock stand-off & Mach-stem height", text: "Plot rho along a vertical line at x = 2.5 m. Mesh-converge the Mach-stem height with fac = 1, 2, 4." },
    { title: "Scheme study", text: "Switch fluxScheme to Tadmor or limiter vanLeer→vanAlbada and compare shock thickness (expected ≈ 2–3 cells)." },
  ],
  validation: [
    { metric: "Stagnation pressure at step corner (Ma = 3)", target: "p ≈ 12.06 · p∞ (exact pitot)", source: "Rayleigh pitot / NACA Report 1135" },
    { metric: "Mass flux conservation", target: "< 0.1 %", source: "continuity check (patchIntegrate rho·U)" },
    { metric: "Qualitative shock pattern", target: "bow shock, Mach stem, slip line", source: "Woodward & Colella 1984" },
  ],
  pitfalls: [
    "Using a pressure-based incompressible solver (simpleFoam) for Ma > 0.3 will not capture shocks.",
    "Do not use maxCo > 0.5 with vanLeer reconstruction – oscillations/negative T crash the run.",
    "If T or p becomes negative at start-up reduce deltaT initial value and verify BCs.",
  ],
  refs: ["woodward1984", "kurganov2000", "versteeg2007", "greenshields2022"],
};
export default project;
