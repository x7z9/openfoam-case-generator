import type { Project } from "@/lib/site/types";
import { ALLCLEAN, allrun, bc, controlDict, dict, f, field, forceCoeffs, num, uni, uniV, D, fmt, turbProps, transport } from "@/lib/site/foam";

/** Side-view polygon (x,z) of the Ahmed-type body: rounded nose (R) in elevation, slanted rear. CCW, convex. */
export function ahmedPolygon(L: number, H: number, c: number, ell: number, phiDeg: number, R: number): [number, number][] {
  const ph = (phiDeg * Math.PI) / 180;
  const pts: [number, number][] = [
    [R, c],
    [L, c],
    [L, c + H - ell * Math.sin(ph)],
    [L - ell * Math.cos(ph), c + H],
    [R, c + H],
  ];
  const n = 10;
  for (let i = 1; i < n; i++) {
    const a = ((90 + (90 * i) / n) * Math.PI) / 180;
    pts.push([R + R * Math.cos(a), c + H - R + R * Math.sin(a)]);
  }
  pts.push([0, c + H - R], [0, c + R]);
  for (let i = 1; i < n; i++) {
    const a = ((180 + (90 * i) / n) * Math.PI) / 180;
    pts.push([R + R * Math.cos(a), c + R + R * Math.sin(a)]);
  }
  return pts;
}

export function ahmedStl(L: number, W: number, H: number, c: number, ell: number, phi: number, R: number): string {
  const poly = ahmedPolygon(L, H, c, ell, phi, R);
  const n = poly.length;
  const cx = poly.reduce((s, p) => s + p[0], 0) / n,
    cz = poly.reduce((s, p) => s + p[1], 0) / n;
  const y0 = -W / 2,
    y1 = W / 2;
  type V3 = [number, number, number];
  const tris: [V3, V3, V3][] = [];
  const add = (a: V3, b: V3, d: V3) => {
    const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v: V3 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const nrm: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const g: V3 = [(a[0] + b[0] + d[0]) / 3 - cx, (a[1] + b[1] + d[1]) / 3, (a[2] + b[2] + d[2]) / 3 - cz];
    const dot = nrm[0] * g[0] + nrm[1] * g[1] + nrm[2] * g[2];
    tris.push(dot >= 0 ? [a, b, d] : [a, d, b]);
  };
  for (let i = 0; i < n; i++) {
    const p = poly[i],
      q = poly[(i + 1) % n];
    add([cx, y1, cz], [p[0], y1, p[1]], [q[0], y1, q[1]]);
    add([cx, y0, cz], [q[0], y0, q[1]], [p[0], y0, p[1]]);
    add([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]]);
    add([p[0], y0, p[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]);
  }
  const fm = (x: number) => x.toExponential(6);
  let s = "solid ahmed\n";
  for (const [a, b, d] of tris) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = Math.hypot(nn[0], nn[1], nn[2]) || 1;
    nn = nn.map((x) => x / m);
    s += `  facet normal ${fm(nn[0])} ${fm(nn[1])} ${fm(nn[2])}\n    outer loop\n`;
    for (const w of [a, b, d]) s += `      vertex ${fm(w[0])} ${fm(w[1])} ${fm(w[2])}\n`;
    s += "    endloop\n  endfacet\n";
  }
  return s + "endsolid ahmed\n";
}

const cdcl = `#!/usr/bin/env python3
"""Mean drag/lift coefficients over the last 20 % of iterations.   usage: python3 scripts/cd_cl.py"""
import glob
import numpy as np
fn = sorted(glob.glob("postProcessing/forceCoeffs1/*/coefficient.dat"))[-1]
names = [l for l in open(fn) if l.startswith("#")][-1].lstrip("#").split()
d = np.loadtxt(fn, comments="#")
n = max(10, len(d) // 5)
for key in ("Cd", "Cl", "Cd(f)", "Cd(r)"):
    if key in names:
        v = d[-n:, names.index(key)]
        print(f"{key:6s} = {v.mean():+.4f}   (std {v.std():.1e})")
print("iterations:", int(d[-1, 0]))
`;

const project: Project = {
  id: "ahmed",
  code: "P10",
  title: "Automotive aerodynamics — Ahmed body with snappyHexMesh",
  subtitle: "STL → feature extraction → castellated/snapped/layered mesh → steady RANS (k–ω SST), slant-angle study",
  category: "Industrial workflow (CAD → CFD)",
  level: "PhD",
  solver: "simpleFoam + snappyHexMesh",
  hours: "10–14 h",
  cells: "≈ 0.4 M (level 3) – 3 M (level 4)",
  industry: "Passenger-car & truck drag reduction, rail and bus aerodynamics, wind loads on buildings; the standard industrial pipeline (CAD/STL → hex-dominant mesh → RANS → force coefficients).",
  summary:
    "The geometry (Ahmed-type bluff body with rounded nose and variable rear-slant angle) is generated parametrically as a closed ASCII STL and shipped inside the case. The full automotive workflow follows: surfaceFeatureExtract, blockMesh background, snappyHexMesh with surface/distance/wake refinement and prism layers, a moving-ground boundary and drag/lift coefficients with forceCoeffs. A slant-angle study (25° vs 35°) reproduces the famous drag-crisis trend qualitatively.",
  objectives: [
    "Execute the complete CAD → STL → snappyHexMesh → solver workflow and understand each stage's control dictionary.",
    "Set refinement levels from the target cell size and estimate cell count and y⁺ before meshing.",
    "Use a moving ground, symmetry-like far-field and wall functions for external vehicle aerodynamics.",
    "Run in parallel (scotch) and post-process drag/lift and wake structures; relate slant angle to the rear-wake topology.",
  ],
  physics: [
    "Massive separation at the rear: for φ < 30° the roof flow stays attached and forms C-pillar vortices (high drag); for φ > 30° the slant flow separates fully (lower drag): the 'drag crisis' of the Ahmed body.",
    "Re_L = 2.8×10⁶ at 40 m/s: fully turbulent boundary layers, steady RANS gives engineering accuracy (± 10 % for Cd) but cannot resolve the unsteady wake.",
  ],
  equations: [
    { label: "Drag coefficient", tex: "C_d=\\frac{F_x}{\\tfrac12\\rho U_\\infty^2 A_{ref}},\\quad A_{ref}=W\\,H\\approx0.112\\,\\text{m}^2" },
    { label: "Slant geometry", tex: "\\Delta x=\\ell\\cos\\varphi,\\quad \\Delta z=\\ell\\sin\\varphi,\\quad \\ell=0.222\\,\\text{m}" },
    { label: "Cell size at refinement level n", tex: "\\Delta_n=\\frac{\\Delta_0}{2^{\\,n}}" },
    { label: "Layer thickness (geometric)", tex: "t_i=t_1\\,r^{\\,i-1},\\quad t_{total}=t_1\\frac{r^{N}-1}{r-1},\\quad r=1.2" },
    { label: "Turbulence inlet (SST)", tex: "k=\\tfrac32(UI)^2,\\quad \\omega=\\frac{k}{\\nu\\,(\\nu_t/\\nu)}" },
    { label: "SIMPLEC consistency", tex: "\\mathbf u'=-\\frac{1}{a_P-\\sum_{nb}a_{nb}}\\nabla p'" },
  ],
  params: [
    { key: "phi", label: "Rear slant angle φ", unit: "deg", value: 25, min: 0, max: 40, step: 1, hint: "25° (attached) vs 35° (separated)" },
    { key: "U", label: "Free-stream velocity", unit: "m/s", value: 40, min: 5, max: 80, step: 1 },
    { key: "nu", label: "Kinematic viscosity", unit: "m²/s", value: 1.5e-5, min: 1e-6, max: 1e-4, step: 1e-6 },
    { key: "TI", label: "Inlet turbulence intensity", unit: "%", value: 1, min: 0.1, max: 5, step: 0.1 },
    { key: "clear", label: "Ground clearance", unit: "m", value: 0.05, min: 0.02, max: 0.15, step: 0.005, group: "Geometry" },
    { key: "Lup", label: "Upstream length", unit: "L", value: 2, min: 1, max: 4, step: 0.5, group: "Domain" },
    { key: "Ldn", label: "Downstream length", unit: "L", value: 5, min: 3, max: 10, step: 0.5, group: "Domain" },
    { key: "Wd", label: "Half-width of domain", unit: "m", value: 1, min: 0.6, max: 3, step: 0.1, group: "Domain" },
    { key: "Hd", label: "Domain height", unit: "m", value: 1.2, min: 0.8, max: 3, step: 0.1, group: "Domain" },
    { key: "dx0", label: "Background cell size", unit: "m", value: 0.1, min: 0.05, max: 0.25, step: 0.01, group: "Mesh" },
    { key: "lv", label: "Surface refinement level", value: 3, min: 2, max: 5, step: 1, int: true, group: "Mesh", hint: "3 ≈ 12.5 mm, 4 ≈ 6 mm" },
    { key: "nLay", label: "Prism layers", value: 3, min: 0, max: 8, step: 1, int: true, group: "Mesh" },
    { key: "iters", label: "Iterations", value: 1500, min: 300, max: 6000, step: 100 },
    { key: "np", label: "MPI ranks (parallel run)", value: 4, min: 1, max: 128, step: 1, int: true },
  ],
  derived: (p) => {
    const L = 1.044,
      W = 0.389,
      H = 0.288,
      ell = 0.222,
      ph = (p.phi * Math.PI) / 180;
    const k = 1.5 * Math.pow((p.U * p.TI) / 100, 2);
    const h = p.dx0 / Math.pow(2, p.lv);
    const Re = (p.U * L) / p.nu;
    const cf = 0.026 * Math.pow(Re, -1 / 7),
      ut = p.U * Math.sqrt(cf / 2);
    const n = Math.max(p.nLay, 1);
    const fin = 0.5 * h;
    const t1 = fin / Math.pow(1.2, n - 1);
    const yp = p.nLay > 0 ? (ut * t1 * 0.5) / p.nu : (ut * h * 0.5) / p.nu;
    const S = 2 * (L * W + L * H) + 2 * W * H;
    const est = (S / (h * h)) * 7 + (0.45 / Math.pow(p.dx0 / Math.pow(2, p.lv - 1), 3)) + ((p.Lup + p.Ldn + 1) * L * 2 * p.Wd * p.Hd) / Math.pow(p.dx0, 3);
    return [
      { label: "Body (L × W × H)", value: `${L} × ${W} × ${H} m` },
      { label: "Slant Δx / Δz", value: `${fmt(ell * Math.cos(ph), 4)} / ${fmt(ell * Math.sin(ph), 4)} m` },
      { label: "Re_L", value: fmt(Re, 4) },
      { label: "Surface cell size", value: `${fmt(h * 1000, 3)} mm` },
      { label: "Estimated cells", value: `~ ${(est / 1e6).toFixed(2)} M`, note: "order of magnitude", warn: est > 6e6 },
      { label: "u_τ (flat-plate est.)", value: `${fmt(ut)} m/s` },
      { label: "y⁺ at first prism-cell centre", value: fmt(yp, 3), warn: yp > 300 || yp < 20, note: "wall functions: 30–300 is acceptable for ω-wall function blending" },
      { label: "Inlet k / ω (νt/ν = 10)", value: `${fmt(k)} / ${fmt(k / (p.nu * 10))}` },
      { label: "Blockage", value: `${fmt(((W * H) / (2 * p.Wd * p.Hd)) * 100, 3)} %`, warn: (W * H) / (2 * p.Wd * p.Hd) > 0.05 },
    ];
  },
  files: (p) => {
    const L = 1.044,
      W = 0.389,
      H = 0.288,
      ell = 0.222,
      Rn = 0.1;
    const xmin = -p.Lup * L,
      xmax = (1 + p.Ldn) * L;
    const nx = Math.round((xmax - xmin) / p.dx0),
      ny = Math.round((2 * p.Wd) / p.dx0),
      nz = Math.round(p.Hd / p.dx0);
    const k = 1.5 * Math.pow((p.U * p.TI) / 100, 2);
    const om = k / (p.nu * 10);
    const lv = p.lv;
    const loc = `(${num(xmin + 0.4 * L + 0.0123)} 0.0123 ${num(p.Hd * 0.5 + 0.0123)})`;
    const wallP = "\"(ahmed.*|ground)\"";
    const stl = ahmedStl(L, W, H, p.clear, ell, p.phi, Rn);
    const layers = p.nLay > 0;
    const snappy = dict(
      "snappyHexMeshDict",
      `
castellatedMesh true;
snap            true;
addLayers       ${layers ? "true" : "false"};

geometry
{
    ahmed.stl
    {
        type triSurfaceMesh;
        name ahmed;
    }
    wake
    {
        type searchableBox;
        min (${num(L - 0.1)} -0.35 0);
        max (${num(L + 1.3)} 0.35 ${num(Math.min(p.Hd, 0.6))});
    }
}

castellatedMeshControls
{
    maxLocalCells       3000000;
    maxGlobalCells      20000000;
    minRefinementCells  10;
    maxLoadUnbalance    0.10;
    nCellsBetweenLevels 3;

    features
    (
        {
            file "ahmed.eMesh";
            level ${lv};
        }
    );

    refinementSurfaces
    {
        ahmed
        {
            level (${lv} ${lv});
            patchInfo
            {
                type wall;
            }
        }
    }

    resolveFeatureAngle 30;

    refinementRegions
    {
        ahmed
        {
            mode distance;
            levels ((0.04 ${lv}) (0.12 ${Math.max(lv - 1, 1)}));
        }
        wake
        {
            mode inside;
            levels ((1E15 ${Math.max(lv - 1, 1)}));
        }
    }

    locationInMesh ${loc};

    allowFreeStandingZoneFaces true;
}

snapControls
{
    nSmoothPatch    3;
    tolerance       2.0;
    nSolveIter      50;
    nRelaxIter      5;
    nFeatureSnapIter 10;
    implicitFeatureSnap false;
    explicitFeatureSnap true;
    multiRegionFeatureSnap false;
}

addLayersControls
{
    relativeSizes   true;

    layers
    {
        "ahmed.*"
        {
            nSurfaceLayers ${Math.max(p.nLay, 1)};
        }
    }

    expansionRatio      1.2;
    finalLayerThickness 0.5;
    minThickness        0.05;
    nGrow               0;
    featureAngle        130;
    slipFeatureAngle    30;
    nRelaxIter          3;
    nSmoothSurfaceNormals 1;
    nSmoothNormals      3;
    nSmoothThickness    10;
    maxFaceThicknessRatio 0.5;
    maxThicknessToMedialRatio 0.3;
    minMedialAxisAngle  90;
    nBufferCellsNoExtrude 0;
    nLayerIter          50;
    nRelaxedIter        20;
}

meshQualityControls
{
    maxNonOrtho         65;
    maxBoundarySkewness 20;
    maxInternalSkewness 4;
    maxConcave          80;
    minVol              1e-13;
    minTetQuality       1e-15;
    minArea             -1;
    minTwist            0.02;
    minDeterminant      0.001;
    minFaceWeight       0.05;
    minVolRatio         0.01;
    minTriangleTwist    -1;
    nSmoothScale        4;
    errorReduction      0.75;

    relaxed
    {
        maxNonOrtho     75;
    }
}

mergeTolerance  1e-6;`,
    );
    return [
      f("constant/triSurface/ahmed.stl", stl, "text"),
      f(
        "system/blockMeshDict",
        dict(
          "blockMeshDict",
          `
// background mesh: x streamwise (nose at x = 0), y lateral, z up (ground at z = 0)
scale   1;

vertices
(
    (${num(xmin)} ${num(-p.Wd)} 0) (${num(xmax)} ${num(-p.Wd)} 0) (${num(xmax)} ${num(p.Wd)} 0) (${num(xmin)} ${num(p.Wd)} 0)
    (${num(xmin)} ${num(-p.Wd)} ${num(p.Hd)}) (${num(xmax)} ${num(-p.Wd)} ${num(p.Hd)}) (${num(xmax)} ${num(p.Wd)} ${num(p.Hd)}) (${num(xmin)} ${num(p.Wd)} ${num(p.Hd)})
);

blocks
(
    hex (0 1 2 3 4 5 6 7) (${nx} ${ny} ${nz}) simpleGrading (1 1 1)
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
    ground
    {
        type wall;
        faces ((0 3 2 1));
    }
    top
    {
        type patch;
        faces ((4 5 6 7));
    }
    sides
    {
        type patch;
        faces ((0 1 5 4) (3 7 6 2));
    }
);

mergePatchPairs
(
);`,
        ),
      ),
      f("system/snappyHexMeshDict", snappy),
      f(
        "system/surfaceFeatureExtractDict",
        dict(
          "surfaceFeatureExtractDict",
          `
ahmed.stl
{
    extractionMethod    extractFromSurface;
    includedAngle       150;
    subsetFeatures
    {
        nonManifoldEdges no;
        openEdges       yes;
    }
    writeObj            yes;
}`,
        ),
      ),
      f(
        "system/surfaceFeaturesDict",
        dict(
          "surfaceFeaturesDict",
          `
surfaces        ("ahmed.stl");
includedAngle   150;
subsetFeatures
{
    nonManifoldEdges no;
    openEdges       yes;
}
writeObj        yes;`,
        ),
      ),
      f(
        "system/controlDict",
        controlDict({
          app: "simpleFoam",
          endTime: p.iters,
          deltaT: 1,
          writeInterval: 250,
          format: "binary",
          purgeWrite: 2,
          functions:
            `    #includeFunc yPlus\n` +
            forceCoeffs({
              patches: "\"ahmed.*\"",
              magU: p.U,
              lRef: L,
              aRef: Number((W * H).toPrecision(4)),
              lift: "(0 0 1)",
              drag: "(1 0 0)",
              cofr: `(${num(L / 2)} 0 ${num(p.clear + H / 2)})`,
              pitch: "(0 1 0)",
            }),
        }),
      ),
      f(
        "system/fvSchemes",
        dict(
          "fvSchemes",
          `
ddtSchemes
{
    default         steadyState;
}

gradSchemes
{
    default         Gauss linear;
    limited         cellLimited Gauss linear 1;
    grad(U)         $limited;
    grad(k)         $limited;
    grad(omega)     $limited;
}

divSchemes
{
    default         none;
    div(phi,U)      bounded Gauss linearUpwind limited;
    turbulence      bounded Gauss limitedLinear 1;
    div(phi,k)      $turbulence;
    div(phi,omega)  $turbulence;
    div(nonlinearStress) Gauss linear;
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
}

wallDist
{
    method          meshWave;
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
        tolerance       1e-10;
        relTol          0.1;
    }

    "(U|k|omega)"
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
        p               1e-3;
        U               1e-4;
        "(k|omega)"     1e-4;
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
      f("system/decomposeParDict", dict("decomposeParDict", `numberOfSubdomains ${p.np};\nmethod          scotch;`)),
      f("constant/transportProperties", transport(p.nu)),
      f("constant/turbulenceProperties", turbProps("RAS", "kOmegaSST")),
      f(
        "0/U",
        field("vector", "U", D.U, uniV(p.U, 0, 0), [
          bc("inlet", { type: "fixedValue", value: uniV(p.U, 0, 0) }),
          bc("outlet", { type: "inletOutlet", inletValue: uniV(0, 0, 0), value: uniV(p.U, 0, 0) }),
          bc("ground", { type: "fixedValue", value: uniV(p.U, 0, 0) }),
          bc("\"(top|sides)\"", { type: "slip" }),
          bc("\"ahmed.*\"", { type: "noSlip" }),
        ]),
      ),
      f(
        "0/p",
        field("scalar", "p", D.p, uni(0), [
          bc("inlet", { type: "zeroGradient" }),
          bc("outlet", { type: "fixedValue", value: uni(0) }),
          bc("\"(ground|top|sides|ahmed.*)\"", { type: "zeroGradient" }),
        ]),
      ),
      f(
        "0/k",
        field("scalar", "k", D.k, uni(k), [
          bc("inlet", { type: "fixedValue", value: uni(k) }),
          bc("outlet", { type: "inletOutlet", inletValue: uni(k), value: uni(k) }),
          bc("\"(top|sides)\"", { type: "zeroGradient" }),
          bc(wallP, { type: "kqRWallFunction", value: uni(k) }),
        ]),
      ),
      f(
        "0/omega",
        field("scalar", "omega", D.omega, uni(om), [
          bc("inlet", { type: "fixedValue", value: uni(om) }),
          bc("outlet", { type: "inletOutlet", inletValue: uni(om), value: uni(om) }),
          bc("\"(top|sides)\"", { type: "zeroGradient" }),
          bc(wallP, { type: "omegaWallFunction", value: uni(om) }),
        ]),
      ),
      f(
        "0/nut",
        field("scalar", "nut", D.nu, uni(0), [
          bc("\"(inlet|outlet|top|sides)\"", { type: "calculated", value: uni(0) }),
          bc(wallP, { type: "nutkWallFunction", value: uni(0) }),
        ]),
      ),
      f(
        "Allrun",
        allrun(`
runApplication surfaceCheck constant/triSurface/ahmed.stl
if command -v surfaceFeatureExtract >/dev/null 2>&1; then
    runApplication surfaceFeatureExtract
else
    runApplication surfaceFeatures
fi
runApplication blockMesh
runApplication snappyHexMesh -overwrite
runApplication checkMesh -allGeometry -allTopology
runApplication simpleFoam
python3 scripts/cd_cl.py
`),
        "bash",
      ),
      f(
        "Allrun.parallel",
        allrun(`
runApplication surfaceCheck constant/triSurface/ahmed.stl
if command -v surfaceFeatureExtract >/dev/null 2>&1; then
    runApplication surfaceFeatureExtract
else
    runApplication surfaceFeatures
fi
runApplication blockMesh
runApplication decomposePar -copyZero
runParallel snappyHexMesh -overwrite
runApplication reconstructParMesh -constant
rm -rf processor* log.decomposePar
runApplication decomposePar
runParallel simpleFoam
runApplication reconstructPar -latestTime
python3 scripts/cd_cl.py
`),
        "bash",
      ),
      f("Allclean", ALLCLEAN, "bash"),
      f("scripts/cd_cl.py", cdcl, "python"),
    ];
  },
  geometry: {
    description:
      "Ahmed-type body L = 1.044 m, W = 0.389 m, H = 0.288 m on a ground clearance of 0.05 m with rounded nose (R = 0.1 m in elevation) and rear slant of length 0.222 m at angle φ. The closed STL (≈ 250 triangles) is generated for your φ and clearance and delivered as constant/triSurface/ahmed.stl.",
    model: [
      "Included OpenFOAM-ready model: ASCII STL 'ahmed.stl' (single closed solid named 'ahmed', metres, nose at x = 0, ground z = 0). Run 'surfaceCheck' to verify watertightness.",
      "Simplifications vs. the original body: no stilts (legs), nose rounded only in the x–z plane. For validation-grade work add the four 30 mm cylindrical stilts and the plan-form radius in FreeCAD/Blender (boolean union → STL export).",
      "Open-source CAD route: FreeCAD (Part Design: Pad + Fillet) → Mesh Design → Export STL; or Blender (box + Bevel modifier) → export STL with 'Apply Modifiers'.",
      "Other industry bodies using the same workflow: DrivAer, SAE reference body, truck-trailer models (replace the STL and adjust refinement boxes, locationInMesh, forceCoeffs Aref).",
    ],
    notes: [
      "locationInMesh must be strictly in fluid (outside the body) and not on a cell face – the default is upstream of the nose.",
      "Patch name: a single-region STL named 'ahmed' becomes patch 'ahmed'; all BCs and forceCoeffs use the regex \"ahmed.*\" so either naming works.",
      "Allrun auto-detects whether your install provides surfaceFeatureExtract (classic) or surfaceFeatures (new) and both dictionaries are shipped.",
    ],
    extensions: ["Add stilts and plan-form fillets (original Ahmed body)", "Rear spoiler / boat-tail / diffuser drag-reduction devices", "Transient DDES (pimpleFoam + kOmegaSSTDES) for wake dynamics", "Rotating wheels with MRF (DrivAer)", "Sensitivity study + adjoint (adjointOptimisationFoam in ESI) for shape optimisation"],
    external: [
      { label: "OpenFOAM motorBike tutorial (same pipeline)", url: "https://www.openfoam.com/documentation/guides/latest/doc/tutorial-incompressible-simpleFoam-motorBike.html" },
      { label: "FreeCAD", url: "https://www.freecad.org" },
      { label: "Blender", url: "https://www.blender.org" },
    ],
  },
  steps: [
    { title: "Unpack and inspect the STL", text: "Open constant/triSurface/ahmed.stl in ParaView to verify the geometry.", cmd: "unzip ahmed.zip -d ahmed && cd ahmed && chmod +x Allrun Allrun.parallel Allclean\nsurfaceCheck constant/triSurface/ahmed.stl" },
    { title: "Extract feature edges", text: "Creates constant/extendedFeatureEdgeMesh/ahmed.eMesh used to snap to the sharp corners.", cmd: "surfaceFeatureExtract   # or: surfaceFeatures" },
    { title: "Background mesh + snappyHexMesh", text: "Takes minutes (serial) – watch the 'Layer addition' statistics; ≥ 80 % layer coverage is acceptable.", cmd: "blockMesh\nsnappyHexMesh -overwrite | tee log.snappyHexMesh\ncheckMesh -allGeometry -allTopology | tee log.checkMesh" },
    { title: "Run the solver (parallel recommended)", text: "Allrun.parallel does decomposition, meshing in parallel, reconstruction, re-decomposition and the solve.", cmd: "./Allrun.parallel\n# serial alternative: ./Allrun" },
    { title: "Monitor Cd / Cl", text: "Cd must converge to ± 0.001; if it oscillates, lower relaxation to 0.8 or use bounded upwind for turbulence.", cmd: "gnuplot -persist -e \"plot 'postProcessing/forceCoeffs1/0/coefficient.dat' u 1:3 w l\"" },
    { title: "Slant-angle study", text: "Regenerate the case for φ = 25° and 35° (Parameters tab) and compare Cd and the rear-wake topology." },
  ],
  post: [
    { title: "Wake structure", text: "ParaView: Contour on Q-criterion / total-pressure coefficient Cp0 = 0 iso-surface; Slice y = 0 coloured by U_x to see the recirculation bubble.", cmd: "postProcess -func 'totalPressure' -latestTime\npostProcess -func Q -latestTime" },
    { title: "Surface pressure and skin friction", text: "Plot Cp along the top centre-line (x/L) and compare with Lienhart & Becker (2003) trends: strong suction on the roof, separation at the slant for 35°." },
    { title: "Mesh sensitivity", text: "Change the surface level lv = 3 → 4 and compare ΔCd; expect ≈ 3–5 % variation. Report with GCI." },
  ],
  validation: [
    { metric: "Cd (φ = 25°, with stilts, experiment)", target: "≈ 0.285 – 0.30 (no-stilt model typically 5–15 % lower)", source: "Ahmed et al. 1984; Lienhart & Becker 2003" },
    { metric: "Cd (φ = 35°, with stilts)", target: "≈ 0.26 – 0.27", source: "Ahmed et al. 1984" },
    { metric: "Trend", target: "Cd(35°) < Cd(25°) in the experiment; RANS predictions are known to be sensitive here", source: "Ahmed et al. 1984" },
    { metric: "Layer coverage", target: "> 80 % of ahmed patch area", source: "snappyHexMesh log" },
  ],
  pitfalls: [
    "Surface STL not watertight or with wrong scale (mm vs m) → snappyHexMesh produces empty mesh – always run surfaceCheck and verify the bounding box.",
    "Forgetting to move the ground (U = free-stream) makes a thick artificial boundary layer under the body and increases Cd.",
    "Domain blockage > 5 % raises Cd: enlarge Wd/Hd if the 'Blockage' derived value warns.",
    "Wall-function y⁺ below 30 with kOmegaSST is fine; between 5–30 is the weakest range for older wall-function implementations.",
  ],
  refs: ["ahmed1984", "lienhart2003", "menter1994", "roache1994", "greenshields2022", "pope2000"],
};
export default project;
