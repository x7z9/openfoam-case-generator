/**
 * Structured mathematical & physical knowledge base.
 * Equations are stored with symbols, units, assumptions, and applicability.
 */

export interface EquationEntry {
  id: string;
  title: string;
  category: "continuum" | "turbulence" | "nondimensional" | "fea" | "fsi" | "ml";
  latex: string;
  plainLanguage: string;
  assumptions: string[];
  variables: Array<{ symbol: string; meaning: string; unit: string }>;
  applicableWhen: string[];
}

export const EQUATION_LIBRARY: EquationEntry[] = [
  {
    id: "continuity-incompressible",
    title: "Incompressible Continuity Equation",
    category: "continuum",
    latex: "\\nabla \\cdot \\mathbf{U} = 0",
    plainLanguage: "Mass conservation for constant-density flow: net volume flux into any control volume is zero.",
    assumptions: ["Constant fluid density (rho = const)", "Single-phase continuum"],
    variables: [{ symbol: "\\mathbf{U}", meaning: "Velocity vector", unit: "m/s" }],
    applicableWhen: ["incompressible"],
  },
  {
    id: "momentum-incompressible",
    title: "Incompressible Navier-Stokes Momentum",
    category: "continuum",
    latex: "\\frac{\\partial \\mathbf{U}}{\\partial t} + \\nabla \\cdot (\\mathbf{U} \\otimes \\mathbf{U}) = -\\nabla (p/\\rho) + \\nu \\nabla^2 \\mathbf{U}",
    plainLanguage: "Momentum balance using kinematic pressure p/rho and kinematic viscosity nu.",
    assumptions: ["Newtonian fluid", "Constant density and viscosity", "No body forces"],
    variables: [
      { symbol: "p/\\rho", meaning: "Kinematic pressure", unit: "m^2/s^2" },
      { symbol: "\\nu", meaning: "Kinematic viscosity", unit: "m^2/s" },
    ],
    applicableWhen: ["incompressible", "laminar"],
  },
  {
    id: "reynolds-number",
    title: "Reynolds Number",
    category: "nondimensional",
    latex: "Re = \\frac{U L}{\\nu} = \\frac{\\rho U L}{\\mu}",
    plainLanguage: "Ratio of inertial forces to viscous forces; governs laminar-to-turbulent transition.",
    assumptions: ["Characteristic velocity U and length L are well-defined"],
    variables: [
      { symbol: "U", meaning: "Reference velocity", unit: "m/s" },
      { symbol: "L", meaning: "Characteristic length", unit: "m" },
      { symbol: "\\nu", meaning: "Kinematic viscosity", unit: "m^2/s" },
    ],
    applicableWhen: ["incompressible", "compressible"],
  },
  {
    id: "courant-number",
    title: "Courant-Friedrichs-Lewy (CFL) Number",
    category: "nondimensional",
    latex: "Co = \\frac{|\\mathbf{U}| \\Delta t}{\\Delta x}",
    plainLanguage: "Fraction of a grid cell traversed by flow in one time step; kept <= 1 for explicit stability.",
    assumptions: ["Uniform representative cell size Delta x"],
    variables: [
      { symbol: "\\Delta t", meaning: "Time step", unit: "s" },
      { symbol: "\\Delta x", meaning: "Cell size", unit: "m" },
    ],
    applicableWhen: ["transient"],
  },
  {
    id: "boussinesq-rans",
    title: "Boussinesq Eddy-Viscosity Closure",
    category: "turbulence",
    latex: "-\\rho \\overline{u_i' u_j'} = 2\\mu_t S_{ij} - \\frac{2}{3}\\rho k \\delta_{ij}",
    plainLanguage: "Models Reynolds stresses as proportional to mean strain rate via turbulent viscosity mu_t.",
    assumptions: ["Isotropic eddy viscosity", "Linear stress-strain relation"],
    variables: [
      { symbol: "\\mu_t", meaning: "Turbulent dynamic viscosity", unit: "Pa*s" },
      { symbol: "k", meaning: "Turbulent kinetic energy", unit: "m^2/s^2" },
    ],
    applicableWhen: ["rans"],
  },
  {
    id: "gci-richardson",
    title: "Grid Convergence Index (GCI)",
    category: "nondimensional",
    latex: "GCI_{21} = F_s \\frac{|(\\phi_1 - \\phi_2)/\\phi_1|}{r^p - 1} \\times 100\\%",
    plainLanguage: "Estimates discretization uncertainty from systematic grid refinement.",
    assumptions: ["Asymptotic range reached", "Uniform refinement ratio r = h2/h1 > 1"],
    variables: [
      { symbol: "\\phi_1, \\phi_2", meaning: "Fine and coarse grid quantities", unit: "-" },
      { symbol: "F_s", meaning: "Safety factor (typically 1.25 for 3+ grids)", unit: "-" },
    ],
    applicableWhen: ["incompressible", "compressible"],
  },
];
