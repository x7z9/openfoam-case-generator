import type { Module } from "@/lib/site/types";

export const modules1: Module[] = [
  {
    id: "m1-governing-equations",
    n: 1,
    title: "Governing equations, scaling and the OpenFOAM philosophy",
    level: "Intermediate",
    hours: 6,
    blurb: "From the Reynolds transport theorem to the equation-mimicking C++ syntax that makes OpenFOAM unique.",
    outcomes: [
      "Derive conservation of mass, momentum and energy in integral and differential form.",
      "Select the correct dimensionless groups and non-dimensionalise a problem.",
      "Read an OpenFOAM solver source and map every line to a term of the PDE.",
    ],
    lessons: [
      {
        title: "Conservation laws",
        body: [
          "For a control volume V(t) with surface S, the Reynolds transport theorem relates the rate of change of an extensive property to fluxes through S. Applied to mass, momentum and total energy it yields the Navier–Stokes–Fourier system.",
          "In OpenFOAM all transport equations are written in the generic conservative form ∂(ρφ)/∂t + ∇·(ρuφ) − ∇·(Γ∇φ) = S_φ, discretised with the finite-volume method (Module 2).",
        ],
        math: [
          { label: "Mass", tex: "\\frac{\\partial\\rho}{\\partial t}+\\nabla\\!\\cdot(\\rho\\mathbf u)=0" },
          { label: "Momentum (Newtonian)", tex: "\\frac{\\partial(\\rho\\mathbf u)}{\\partial t}+\\nabla\\!\\cdot(\\rho\\mathbf u\\mathbf u)=-\\nabla p+\\nabla\\!\\cdot\\boldsymbol\\tau+\\rho\\mathbf g,\\quad \\boldsymbol\\tau=\\mu\\left[\\nabla\\mathbf u+(\\nabla\\mathbf u)^T-\\tfrac23(\\nabla\\!\\cdot\\mathbf u)\\mathbf I\\right]" },
          { label: "Total energy", tex: "\\frac{\\partial(\\rho E)}{\\partial t}+\\nabla\\!\\cdot[(\\rho E+p)\\mathbf u]=\\nabla\\!\\cdot(k\\nabla T)+\\nabla\\!\\cdot(\\boldsymbol\\tau\\!\\cdot\\mathbf u)+\\rho\\mathbf g\\!\\cdot\\mathbf u+\\dot q" },
          { label: "Incompressible limit (constant ρ)", tex: "\\nabla\\!\\cdot\\mathbf u=0,\\quad \\frac{\\partial\\mathbf u}{\\partial t}+\\nabla\\!\\cdot(\\mathbf u\\mathbf u)=-\\nabla\\frac p\\rho+\\nu\\nabla^2\\mathbf u" },
        ],
      },
      {
        title: "Dimensionless groups and similarity",
        body: ["Always decide the physics by the non-dimensional numbers before choosing a solver, turbulence model or mesh size. Two flows with equal relevant groups are dynamically similar."],
        math: [
          { label: "Reynolds / Mach / Prandtl", tex: "Re=\\frac{UL}{\\nu},\\quad Ma=\\frac{U}{a},\\quad Pr=\\frac{\\nu}{\\alpha}=\\frac{\\mu c_p}{k}" },
          { label: "Rayleigh / Froude / Weber", tex: "Ra=\\frac{g\\beta\\Delta T L^3}{\\nu\\alpha},\\quad Fr=\\frac{U}{\\sqrt{gL}},\\quad We=\\frac{\\rho U^2L}{\\sigma}" },
          { label: "Strouhal / Courant", tex: "St=\\frac{fL}{U},\\quad Co=\\frac{|\\mathbf u|\\Delta t}{\\Delta x}" },
        ],
        bullets: [
          "Ma < 0.3 → incompressible solver (simpleFoam/pimpleFoam). 0.3 < Ma < 1 → pressure-based compressible (rhoPimpleFoam). Ma > 1 → density-based (rhoCentralFoam).",
          "Re_crit: pipes ≈ 2300, flat plate ≈ 5×10⁵, cylinder wake ≈ 47 (onset) and ≈ 190 (3-D).",
        ],
      },
      {
        title: "OpenFOAM's equation-mimicking syntax",
        body: [
          "A solver is a short C++ program built from library classes. 'fvm::' operators create implicit matrix contributions, 'fvc::' evaluates explicit terms from current fields. The following excerpt from simpleFoam's UEqn.H solves the steady RANS momentum equation exactly as written on paper.",
        ],
        code: {
          title: "applications/solvers/incompressible/simpleFoam/UEqn.H (abridged)",
          lang: "cpp",
          text: `tmp<fvVectorMatrix> tUEqn
(
    fvm::div(phi, U)                 // ∇·(u u)   implicit convection
  + MRF.DDt(U)
  + turbulence->divDevSigma(U)       // −∇·[(ν+ν_t)(∇u+∇uᵀ)]
 ==
    fvOptions(U)                     // source terms (e.g. meanVelocityForce)
);
UEqn.relax();
solve(UEqn == -fvc::grad(p));       // momentum predictor`,
        },
        note: "Tip: reading solver sources (applications/solvers) and the corresponding fvSchemes keys (e.g. div(phi,U)) is the fastest way to understand what a case dictionary controls.",
      },
      {
        title: "Dimensions and kinematic pressure",
        body: [
          "Every field carries a dimensionSet [kg m s K mol A cd]; OpenFOAM refuses to add incompatible fields at runtime. Incompressible solvers use kinematic pressure p/ρ [m²/s²], which is why forceCoeffs needs rhoInf (see P02). Compressible solvers use absolute pressure [kg m⁻¹ s⁻²].",
        ],
      },
    ],
    exercises: [
      "Non-dimensionalise the lid-driven cavity momentum equation using L, U_lid and show that Re is the only parameter.",
      "Compute Re, Ma, Pr and Ra for air flowing over a heated plate (U = 5 m/s, L = 0.2 m, ΔT = 30 K) and decide which OpenFOAM solver applies.",
      "Locate the source of icoFoam and identify the lines that implement (i) the momentum predictor, (ii) the pressure equation, (iii) the velocity corrector.",
      "Show that kinematic pressure is conserved in units m²/s² and derive the factor between p [Pa] and p/ρ for water at 20 °C.",
    ],
    projects: ["cavity"],
    refs: ["versteeg2007", "ferziger2020", "weller1998", "ofguide", "greenshields2022"],
  },
  {
    id: "m2-finite-volume",
    n: 2,
    title: "Finite-volume discretisation and numerical schemes",
    level: "Intermediate",
    hours: 8,
    blurb: "Gauss theorem, flux limiters, non-orthogonal correction and temporal accuracy — what fvSchemes really chooses.",
    outcomes: [
      "Discretise convection–diffusion on arbitrary polyhedral cells and quantify truncation error.",
      "Choose convection, gradient and Laplacian schemes based on boundedness vs. accuracy.",
      "Diagnose mesh-induced errors (non-orthogonality, skewness).",
    ],
    lessons: [
      {
        title: "Cell-centred FV formulation",
        body: ["Integrating the transport equation over a cell P and using Gauss' divergence theorem converts volume integrals of divergences into sums of face fluxes. All variables are stored at cell centres; face values are interpolated."],
        math: [
          { label: "Semi-discrete form", tex: "\\frac{\\partial(\\rho\\phi)_P}{\\partial t}V_P+\\sum_f\\dot m_f\\,\\phi_f-\\sum_f\\Gamma_f(\\nabla\\phi)_f\\!\\cdot\\mathbf S_f=S_\\phi V_P" },
          { label: "Gauss gradient", tex: "(\\nabla\\phi)_P\\approx\\frac1{V_P}\\sum_f\\phi_f\\,\\mathbf S_f" },
          { label: "Mass flux", tex: "\\dot m_f=\\rho_f\\,\\mathbf u_f\\!\\cdot\\mathbf S_f=\\phi\\ \\text{(OpenFOAM field 'phi')}" },
        ],
      },
      {
        title: "Convection schemes",
        body: ["The face value φ_f decides accuracy and boundedness. Godunov's theorem: no linear scheme is both second-order accurate and monotone — hence non-linear limiters (TVD) are used."],
        math: [
          { label: "TVD form", tex: "\\phi_f=\\phi_U+\\tfrac12\\,\\psi(r)\\,(\\phi_D-\\phi_U),\\quad r=\\frac{\\phi_U-\\phi_{UU}}{\\phi_D-\\phi_U}" },
          { label: "van Leer limiter", tex: "\\psi(r)=\\frac{r+|r|}{1+|r|}" },
          { label: "Cell Péclet number", tex: "Pe_\\Delta=\\frac{\\rho u\\Delta x}{\\Gamma}\\;(\\text{central diff. bounded if }Pe_\\Delta\\le2)" },
        ],
        bullets: [
          "upwind: 1st order, bounded, very diffusive — start-up, robustness.",
          "linearUpwind grad(U): 2nd order, slightly unbounded — default for momentum in steady RANS.",
          "limitedLinear 1 / vanLeer / vanAlbada: TVD, bounded — turbulence quantities, scalars, VOF.",
          "LUST: 75 % linear + 25 % linearUpwind — LES/DES.",
          "linear (central): 2nd order, non-dissipative — only for very low Péclet or LES.",
        ],
        code: {
          title: "system/fvSchemes (typical steady RANS)",
          lang: "foam",
          text: `divSchemes
{
    default         none;
    div(phi,U)      bounded Gauss linearUpwind grad(U);
    div(phi,k)      bounded Gauss limitedLinear 1;
    div(phi,omega)  bounded Gauss limitedLinear 1;
    div((nuEff*dev2(T(grad(U))))) Gauss linear;
}`,
        },
      },
      {
        title: "Diffusion and non-orthogonal correction",
        body: ["On non-orthogonal meshes the face gradient is split into an implicit orthogonal part and an explicit correction. OpenFOAM's 'corrected' scheme uses the over-relaxed approach; 'limited <ψ>' blends toward 'uncorrected' to stay bounded on poor meshes."],
        math: [
          { label: "Over-relaxed decomposition", tex: "\\mathbf S_f=\\boldsymbol\\Delta+\\mathbf k,\\quad \\boldsymbol\\Delta=\\frac{\\mathbf d\\,|\\mathbf S_f|^2}{\\mathbf d\\!\\cdot\\!\\mathbf S_f}" },
          { label: "Face gradient", tex: "(\\nabla\\phi)_f\\!\\cdot\\mathbf S_f=|\\boldsymbol\\Delta|\\frac{\\phi_N-\\phi_P}{|\\mathbf d|}+\\mathbf k\\!\\cdot(\\nabla\\phi)_f" },
        ],
        bullets: ["Non-orthogonality < 70° for corrected, 0 – 40° ideal; use nNonOrthogonalCorrectors 1–3 for the pressure equation when > 40°.", "Face skewness > 4 degrades interpolation — fix mesh rather than schemes."],
      },
      {
        title: "Temporal discretisation",
        body: ["Euler (implicit, 1st order) is unconditionally stable and used for steady pseudo-time; backward (BDF2) is 2nd order; CrankNicolson ψ blends Euler and CN and requires care with large Courant numbers."],
        math: [
          { label: "Euler", tex: "\\frac{\\partial\\phi}{\\partial t}\\approx\\frac{\\phi^{n+1}-\\phi^n}{\\Delta t}" },
          { label: "Backward (variable Δt in OpenFOAM)", tex: "\\frac{\\partial\\phi}{\\partial t}\\approx\\frac{1}{\\Delta t}\\left(\\tfrac32\\phi^{n+1}-2\\phi^n+\\tfrac12\\phi^{n-1}\\right)" },
        ],
      },
    ],
    exercises: [
      "Show that central differencing of 1-D convection–diffusion yields negative coefficients for Pe_Δ > 2 and explain the unphysical wiggles.",
      "Run P01 with upwind vs linearUpwind at N = 32, 64, 128, compute the observed order of convergence of u_min.",
      "Derive the over-relaxed non-orthogonal correction and implement it in a 10-line Python 2-D Laplace solver.",
      "Run P02 with Euler vs backward at fixed Co = 0.5 and compare St and ⟨Cd⟩ errors.",
    ],
    projects: ["cavity", "cylinder"],
    refs: ["jasak1996", "moukalled2016", "ferziger2020", "sweby1984", "versteeg2007"],
  },
  {
    id: "m3-pressure-velocity",
    n: 3,
    title: "Pressure–velocity coupling and linear solvers",
    level: "Advanced",
    hours: 7,
    blurb: "SIMPLE, SIMPLEC, PISO and PIMPLE derived from the momentum predictor; Rhie–Chow; solver and tolerance settings.",
    outcomes: ["Derive the pressure equation and the H(u) operator.", "Select the algorithm and relaxation for steady vs. transient problems.", "Tune linear solvers and tolerances for robustness and speed."],
    lessons: [
      {
        title: "Derivation of the pressure equation",
        body: ["Write the discretised momentum equation as a_P u_P = H(u) − ∇p. Solving for u_P and enforcing continuity gives a Poisson-type equation for p. On a collocated grid, naive interpolation produces checkerboard pressure — fixed by the Rhie–Chow (momentum) interpolation."],
        math: [
          { label: "Momentum", tex: "a_P\\mathbf u_P=\\mathbf H(\\mathbf u)-\\nabla p,\\quad \\mathbf H=-\\sum_{nb}a_{nb}\\mathbf u_{nb}+\\mathbf b" },
          { label: "Velocity from pressure", tex: "\\mathbf u_P=\\frac{\\mathbf H(\\mathbf u)}{a_P}-\\frac{1}{a_P}\\nabla p" },
          { label: "Pressure equation", tex: "\\nabla\\!\\cdot\\left(\\frac1{a_P}\\nabla p\\right)=\\nabla\\!\\cdot\\left(\\frac{\\mathbf H}{a_P}\\right)" },
          { label: "Rhie–Chow flux", tex: "\\phi_f=\\left(\\frac{\\mathbf H}{a_P}\\right)_f\\!\\cdot\\mathbf S_f-\\left(\\frac1{a_P}\\right)_f|\\mathbf S_f|\\frac{p_N-p_P}{|\\mathbf d|}" },
        ],
        code: { title: "pEqn.H (simpleFoam, abridged)", lang: "cpp", text: `volScalarField rAU(1.0/UEqn.A());
volVectorField HbyA(constrainHbyA(rAU*UEqn.H(), U, p));
surfaceScalarField phiHbyA("phiHbyA", fvc::flux(HbyA));
adjustPhi(phiHbyA, U, p);
tmp<volScalarField> rAtU(rAU);
if (simple.consistent()) {               // SIMPLEC
    rAtU = 1.0/(1.0/rAU - UEqn.H1());
    phiHbyA += fvc::interpolate(rAtU() - rAU)*fvc::snGrad(p)*mesh.magSf();
    HbyA -= (rAU - rAtU())*fvc::grad(p);
}
fvScalarMatrix pEqn(fvm::laplacian(rAtU(), p) == fvc::div(phiHbyA));
pEqn.solve();
phi = phiHbyA - pEqn.flux();
p.relax();
U = HbyA - rAtU()*fvc::grad(p);` },
      },
      {
        title: "Algorithms and when to use them",
        body: ["SIMPLE(C) iterates a segregated sequence with under-relaxation to reach a steady state. PISO performs a momentum predictor and ≥ 2 pressure correctors per time step without relaxation (Co ≲ 1). PIMPLE merges them: outer correctors with relaxation allow Co ≫ 1 for transient problems."],
        bullets: [
          "Steady RANS: SIMPLEC (consistent yes) with equation relaxation 0.9 (U, k, ω) — fastest for well-behaved meshes.",
          "Steady, low-quality mesh: SIMPLE with p = 0.3, U = 0.7 and nNonOrthogonalCorrectors 2–3.",
          "Transient LES/laminar, Co ≤ 1: PISO / PIMPLE with nOuterCorrectors 1, nCorrectors 2–3.",
          "Large Δt (Co 5–20) or moving mesh / FSI: PIMPLE with nOuterCorrectors 2–10 and relaxation (equations 0.7, 1 for the final iteration).",
        ],
        code: { title: "fvSolution – PIMPLE for strongly coupled problems", lang: "foam", text: `PIMPLE
{
    momentumPredictor   yes;
    nOuterCorrectors    3;
    nCorrectors         2;
    nNonOrthogonalCorrectors 1;
}
relaxationFactors
{
    equations { "U.*" 0.7; ".*Final" 1; }
}` },
      },
      {
        title: "Linear solvers and tolerances",
        body: ["The normalised residual used for convergence is evaluated before and after each solve. relTol controls the reduction per solve (use 0.01–0.1 inside iterations, 0 for the final corrector); tolerance is the absolute floor."],
        math: [{ label: "Normalised residual", tex: "R=\\frac{\\sum|\\mathbf b-A\\mathbf x|}{\\sum\\left(|A\\mathbf x-A\\bar{\\mathbf x}|+|\\mathbf b-A\\bar{\\mathbf x}|\\right)}" }],
        bullets: [
          "Symmetric (p, p_rgh): PCG + DIC, or GAMG (best for > 10⁵ cells).",
          "Asymmetric (U, k, ω, T): smoothSolver + symGaussSeidel, or PBiCGStab + DILU.",
          "GAMG: nCellsInCoarsestLevel ~ 10·√N, agglomerator faceAreaPair, mergeLevels 1.",
          "Consistently stalled p residual → check pRefCell for all-Neumann p, mesh quality, or continuity errors in the log.",
        ],
      },
    ],
    exercises: [
      "Derive the SIMPLEC correction term 1/(a_P − Σ a_nb) and justify why relaxation 0.9 is allowed.",
      "In P03 compare SIMPLE (p 0.3, U 0.7) and SIMPLEC (0.9) – iterations to reach U residual 10⁻⁵.",
      "In P09 vary nOuterCorrectors = 1, 2, 3, 6 for m* = 2 and report stability and the A/D difference.",
      "Quantify GAMG vs PCG wall time for P04 on 1, 2, 4 cores.",
    ],
    projects: ["bfs", "airfoil", "viv-fsi"],
    refs: ["patankar1972", "issa1986", "rhie1983", "ferziger2020", "greenshields2022", "ofguide"],
  },
  {
    id: "m4-preprocessing",
    n: 4,
    title: "Pre-processing: geometry, meshing and boundary conditions",
    level: "Intermediate",
    hours: 8,
    blurb: "From CAD/STL to a validated mesh: blockMesh, snappyHexMesh, Gmsh/SALOME conversion, mesh quality and the BC cookbook.",
    outcomes: ["Choose the right meshing tool for a geometry class.", "Design wall-normal grids from y⁺ targets.", "Set physically consistent boundary conditions for every field."],
    lessons: [
      {
        title: "Anatomy of an OpenFOAM case",
        body: ["A case is a directory of plain-text dictionaries — easy to version-control and script."],
        code: { title: "Case structure", lang: "text", text: `case/
├── 0/                 initial & boundary conditions (U, p, k, omega, nut …)
├── constant/          mesh (polyMesh), physical models, triSurface/*.stl
│   ├── transportProperties | thermophysicalProperties
│   └── turbulenceProperties | dynamicMeshDict | g | fvOptions
├── system/            controlDict, fvSchemes, fvSolution, blockMeshDict,
│                      snappyHexMeshDict, decomposeParDict, functions …
├── Allrun / Allclean  reproducible run scripts (RunFunctions)
└── case.foam          empty file for ParaView` },
      },
      {
        title: "blockMesh and wall-normal grading",
        body: ["blockMesh builds multi-block hexahedral meshes with exact curved edges (arc, spline, polyLine). The grading ratio is last/first cell. For n cells over length L with first cell Δ₁ the growth factor r follows from the geometric series; the course helper computes it numerically."],
        math: [
          { label: "Geometric series", tex: "L=\\Delta_1\\frac{r^{\\,n}-1}{r-1},\\qquad ER=\\frac{\\Delta_n}{\\Delta_1}=r^{\\,n-1}" },
          { label: "First-cell height for target y⁺", tex: "\\Delta_1=\\frac{2\\,y^{+}\\nu}{u_\\tau}\\ (\\text{height})\\;\\text{or}\\; y_P=\\frac{y^+\\nu}{u_\\tau}\\ (\\text{centroid})" },
          { label: "Flat-plate estimate", tex: "u_\\tau=U\\sqrt{C_f/2},\\quad C_f\\approx0.026\\,Re_x^{-1/7}" },
        ],
        bullets: ["Keep growth ratio r < 1.2 (preferably 1.1–1.15).", "Every pair of shared block edges must have identical cell counts AND identical grading direction.", "Vertex ordering: each hex must be right-handed: (0 1 2 3) counter-clockwise, (4 5 6 7) directly above."],
      },
      {
        title: "snappyHexMesh pipeline (CAD → mesh)",
        body: ["STL surfaces plus a background hex mesh are processed in three stages: castellate (refine and remove cells), snap (move points onto the surface, optionally onto feature edges), add layers (inflate prism layers). The refinement level n halves the cell size n times."],
        bullets: [
          "Prepare watertight STL in metres; check with surfaceCheck.",
          "surfaceFeatureExtract → .eMesh for edge snapping.",
          "locationInMesh must be in the fluid and away from faces.",
          "Layers: relativeSizes true, expansionRatio 1.2, finalLayerThickness 0.3–0.5, minThickness 0.05; target > 80 % coverage.",
          "Quality: maxNonOrtho 65, maxInternalSkewness 4, minTetQuality 1e-15; always run checkMesh -allGeometry -allTopology.",
        ],
        code: { title: "Minimal sequence", lang: "bash", text: `surfaceCheck constant/triSurface/body.stl
surfaceFeatureExtract
blockMesh
snappyHexMesh -overwrite
checkMesh -allGeometry -allTopology` },
      },
      {
        title: "Meshing with external tools",
        body: ["Gmsh and SALOME give unstructured or boundary-layer meshes for complex 2-D/3-D geometries; conversion utilities import them. After import, patch types must be fixed (changeDictionary or editing constant/polyMesh/boundary)."],
        bullets: ["gmshToFoam mesh.msh   (use Gmsh format 2 ASCII: -format msh2)", "fluentMeshToFoam, ideasUnvToFoam, plot3dToFoam, cfx4ToFoam", "transformPoints -scale '(0.001 0.001 0.001)' to convert mm → m", "createPatch / changeDictionary to set empty / wall / cyclic types"],
      },
      {
        title: "Boundary-condition cookbook",
        body: ["Boundary conditions must form a well-posed combination across U, p and turbulence fields (never fixValue both U and p at the same face)."],
        bullets: [
          "Incompressible inlet: U fixedValue, p zeroGradient, k/ω/ε fixedValue, nut calculated.",
          "Incompressible outlet: p fixedValue 0, U inletOutlet (or zeroGradient), k/ω inletOutlet.",
          "No-slip wall: U noSlip; p zeroGradient; k kqRWallFunction; ω omegaWallFunction; nut nutkWallFunction / nutUSpaldingWallFunction.",
          "Free-stream external aerodynamics: freestreamVelocity + freestreamPressure.",
          "Open boundary with VOF: p_rgh totalPressure, U pressureInletOutletVelocity, α inletOutlet.",
          "Periodic: cyclic patches (neighbourPatch) – and a mean-force fvOption.",
          "Symmetry: symmetryPlane (geometry must be planar).",
          "2-D: empty on front/back; wedge for axisymmetric.",
        ],
      },
    ],
    exercises: [
      "Create a 2-block mesh for a channel with a 10:1 grading and verify the cell-size ratio with a Python script.",
      "Mesh an STL of a cylinder (FreeCAD) with snappyHexMesh at levels 2, 3, 4; tabulate cell counts, layer coverage and checkMesh results.",
      "Convert a Gmsh .msh mesh to OpenFOAM and fix the boundary types so the case runs with icoFoam.",
      "Prove that BC set {U fixedValue, p fixedValue} on an outlet is ill-posed for incompressible flow.",
    ],
    projects: ["bfs", "airfoil", "ahmed"],
    refs: ["jasak1996", "ofguide", "pope2000", "ferziger2020"],
  },
  {
    id: "m5-turbulence",
    n: 5,
    title: "Turbulence modelling: RANS, wall treatment, LES",
    level: "Advanced",
    hours: 10,
    blurb: "Closure problem, k–ε / k–ω SST / Spalart–Allmaras, wall functions and y⁺, LES filtering and sub-grid models, inlet specification.",
    outcomes: ["Explain the closure problem and model assumptions.", "Select model and wall treatment for a given flow.", "Specify inlet turbulence and evaluate LES resolution quality."],
    lessons: [
      {
        title: "Reynolds averaging and the closure problem",
        body: ["Decomposing u = ū + u′ and averaging the momentum equation introduces the Reynolds stress tensor, which is unknown. The Boussinesq hypothesis models it with an eddy viscosity ν_t; second-moment closures (RSM) solve transport equations for each stress."],
        math: [
          { label: "RANS momentum", tex: "\\frac{\\partial\\bar u_i}{\\partial t}+\\bar u_j\\frac{\\partial\\bar u_i}{\\partial x_j}=-\\frac1\\rho\\frac{\\partial\\bar p}{\\partial x_i}+\\frac{\\partial}{\\partial x_j}\\left[\\nu\\frac{\\partial\\bar u_i}{\\partial x_j}-\\overline{u_i'u_j'}\\right]" },
          { label: "Boussinesq", tex: "-\\overline{u_i'u_j'}=2\\nu_t\\bar S_{ij}-\\tfrac23k\\,\\delta_{ij},\\quad k=\\tfrac12\\overline{u_i'u_i'}" },
        ],
      },
      {
        title: "Two-equation and one-equation models",
        body: ["Choose by flow class: k–ε is robust for fully turbulent free shear and internal flows away from walls; k–ω SST excels for adverse pressure gradients and separation and is the industrial default; Spalart–Allmaras is economical for attached aerodynamics."],
        math: [
          { label: "Standard k–ε", tex: "\\nu_t=C_\\mu\\frac{k^2}{\\varepsilon},\\quad C_\\mu=0.09;\\quad \\frac{D\\varepsilon}{Dt}=C_{\\varepsilon1}\\frac{\\varepsilon}{k}P_k-C_{\\varepsilon2}\\frac{\\varepsilon^2}{k}+\\nabla\\!\\cdot\\!\\left[\\left(\\nu+\\frac{\\nu_t}{\\sigma_\\varepsilon}\\right)\\nabla\\varepsilon\\right]" },
          { label: "SST blending function", tex: "\\phi=F_1\\phi_1+(1-F_1)\\phi_2,\\quad F_1=\\tanh\\left\\{\\left[\\min\\left(\\max\\left(\\frac{\\sqrt k}{\\beta^*\\omega y},\\frac{500\\nu}{y^2\\omega}\\right),\\frac{4\\sigma_{\\omega2}k}{CD_{k\\omega}y^2}\\right)\\right]^4\\right\\}" },
        ],
        bullets: ["Known weaknesses: stagnation-point anomaly (k–ε, SST) → Kato–Launder/realizableKE; poor rotation/curvature sensitivity; isotropic ν_t.", "Compare ≥ 2 models for any design decision and report the spread as model-form uncertainty."],
      },
      {
        title: "Near-wall treatment and y⁺",
        body: ["Wall-resolved (y⁺ ≈ 1) integrates to the wall; wall functions (30 < y⁺ < 300) bridge the log layer. OpenFOAM's blended functions (nutUSpaldingWallFunction, omegaWallFunction) tolerate intermediate y⁺."],
        math: [
          { label: "Law of the wall", tex: "u^+=\\frac1\\kappa\\ln(Ey^+),\\;\\kappa=0.41,\\,E=9.8\\;(y^+>30)" },
          { label: "Spalding (all y⁺)", tex: "y^+=u^++\\frac1E\\left[e^{\\kappa u^+}-1-\\kappa u^+-\\frac{(\\kappa u^+)^2}2-\\frac{(\\kappa u^+)^3}6\\right]" },
        ],
      },
      {
        title: "Large-eddy simulation and hybrid RANS/LES",
        body: ["LES resolves energy-containing eddies and models the sub-grid scales. For an incompressible flow the filtered equations contain τ^sgs which is modelled by an eddy viscosity. Wall-resolved LES costs ∝ Re^{2.4}, wall-modelled ∝ Re."],
        math: [
          { label: "Smagorinsky", tex: "\\nu_{sgs}=(C_s\\Delta)^2|\\bar S|,\\quad |\\bar S|=\\sqrt{2\\bar S_{ij}\\bar S_{ij}},\\;C_s\\approx0.1\\text{–}0.17" },
          { label: "Resolution check (Pope)", tex: "M=\\frac{k_{sgs}}{k_{sgs}+k_{res}}<0.2\\;\\text{(}\\geq 80\\,\\%\\text{ resolved TKE)}" },
          { label: "Wall-resolved LES grid", tex: "\\Delta x^+\\approx50\\text{–}100,\\;\\Delta z^+\\approx15\\text{–}30,\\;y_1^+<1" },
        ],
        bullets: ["Use second-order low-dissipation schemes: LUST / linear; avoid upwind.", "DDES/IDDES (kOmegaSSTDDES) for massively separated external flows.", "Synthetic inlet turbulence (turbulentDigitalFilterInlet / DFSEM) for spatially developing flows."],
      },
      {
        title: "Inlet turbulence specification",
        body: ["For an intensity I and length scale ℓ (≈ 0.07 D_h internal, 0.4 δ BL):"],
        math: [
          { label: "Estimates", tex: "k=\\tfrac32(UI)^2,\\quad \\varepsilon=C_\\mu^{3/4}\\frac{k^{3/2}}{\\ell},\\quad \\omega=\\frac{\\sqrt k}{C_\\mu^{1/4}\\ell},\\quad \\nu_t=\\frac{k}{\\omega}" },
          { label: "SA free-stream", tex: "\\tilde\\nu_\\infty=3\\text{–}5\\,\\nu,\\quad \\nu_t/\\nu\\approx 0.2\\text{–}0.6\\;(\\chi=3\\text{–}5)" },
        ],
      },
    ],
    exercises: [
      "Perform P03 with kEpsilon, realizableKE, kOmegaSST, SpalartAllmaras: compare reattachment lengths and computational cost.",
      "Using P08 data compute the resolved TKE fraction and the Pope criterion M across the channel.",
      "Derive the Spalding relation limits (viscous sublayer and log law).",
      "Implement a 20-line Python script returning k, ε, ω, ν_t from (U, I, ℓ, ν) and validate against the Calculators page.",
    ],
    projects: ["bfs", "airfoil", "les-channel", "ahmed"],
    refs: ["pope2000", "wilcox2006", "launder1974", "menter1994", "spalart1994", "spalding1961", "smagorinsky1963", "nicoud1999", "sagaut2006", "menter2003"],
  },
  {
    id: "m6-postprocessing-vv",
    n: 6,
    title: "Post-processing, verification, validation and uncertainty",
    level: "Advanced",
    hours: 7,
    blurb: "Function objects, ParaView/pvpython, grid-convergence index, Richardson extrapolation and the ASME V&V 20 framework.",
    outcomes: ["Automate data extraction with function objects and scripts.", "Quantify discretisation error with the GCI.", "Report validation with uncertainty."],
    lessons: [
      {
        title: "Function objects",
        body: ["Function objects run inside the solver (or via postProcess) and write time-resolved data without storing full fields."],
        bullets: ["forceCoeffs / forces – aerodynamic coefficients", "sets / probes / surfaces – sampling lines, points and planes", "surfaceFieldValue / volFieldValue – integrals, averages, mass flows", "fieldAverage – time averages and (co)variances (LES/URANS)", "yPlus, wallShearStress, Q, vorticity, MachNo – derived fields", "residuals / solverInfo – convergence monitoring"],
        code: { title: "controlDict – function objects", lang: "foam", text: `functions
{
    #includeFunc residuals(p,U)
    forceCoeffs1
    {
        type            forceCoeffs;
        libs            (forces);
        patches         (wall);
        rho             rhoInf;  rhoInf 1.2;
        liftDir (0 1 0);  dragDir (1 0 0);
        CofR (0 0 0);     pitchAxis (0 0 1);
        magUInf 40;       lRef 1;   Aref 0.112;
        writeControl    timeStep;  writeInterval 1;
    }
}` },
      },
      {
        title: "ParaView and pvpython",
        body: ["Interactive exploration in ParaView, reproducible figures in pvpython (batch, no GUI)."],
        code: { title: "pvbatch script", lang: "python", text: `from paraview.simple import *
r = OpenFOAMReader(FileName='case.foam'); r.UpdatePipeline(max(r.TimestepValues))
s = Slice(Input=r); s.SliceType.Normal = [0, 0, 1]
v = Show(s); ColorBy(v, ('POINTS', 'U', 'Magnitude')); v.RescaleTransferFunctionToDataRange()
Render(); SaveScreenshot('slice.png', ImageResolution=[1600, 900])` },
      },
      {
        title: "Verification: order of accuracy and GCI",
        body: ["Verification asks whether the equations are solved correctly. With three systematically refined grids (ratio r, solutions f₁ fine, f₂ medium, f₃ coarse) the observed order p and the Grid Convergence Index quantify the discretisation uncertainty (Roache 1994)."],
        math: [
          { label: "Observed order", tex: "p=\\frac{\\ln\\left|(f_3-f_2)/(f_2-f_1)\\right|}{\\ln r}" },
          { label: "Richardson extrapolation", tex: "f_{ext}=f_1+\\frac{f_1-f_2}{r^p-1}" },
          { label: "GCI (fine grid)", tex: "GCI_{21}=\\frac{F_s\\,|\\varepsilon_{21}|}{r^p-1},\\quad \\varepsilon_{21}=\\frac{f_2-f_1}{f_1},\\;F_s=1.25" },
          { label: "Asymptotic range check", tex: "\\frac{GCI_{32}}{r^p\\,GCI_{21}}\\approx1" },
        ],
        note: "Use the GCI calculator on the Calculators page with your three-grid results from P01.",
      },
      {
        title: "Validation and uncertainty (ASME V&V 20)",
        body: ["Validation asks whether the right equations are solved. The comparison error E = S − D must be interpreted against the validation uncertainty combining numerical, input-parameter and experimental uncertainties."],
        math: [
          { label: "Validation uncertainty", tex: "u_{val}=\\sqrt{u_{num}^2+u_{input}^2+u_D^2},\\qquad |E|\\le u_{val}\\Rightarrow\\text{model error not resolved}" },
        ],
        bullets: ["Document: mesh, schemes, tolerances, turbulence model, inlet specification, averaging window.", "Report iterative convergence (residuals AND a monitored quantity).", "Never tune model constants to match one validation case and claim predictive capability."],
      },
    ],
    exercises: [
      "Apply the GCI procedure to P01 (N = 32/64/128) for u_min and the vortex centre.",
      "Write a pvbatch script producing Q-criterion iso-surfaces for P08 and an MP4 animation.",
      "For P02 estimate the uncertainty of St due to the averaging window by block-bootstrapping the FFT.",
      "Prepare a one-page V&V report for P03 following ASME V&V 20 headings.",
    ],
    projects: ["cavity", "cylinder", "bfs"],
    refs: ["roache1994", "asme2009", "nasatmr", "ghia1982", "greenshields2022"],
  },
];
