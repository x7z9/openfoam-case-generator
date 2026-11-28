/**
 * Application-wide constants.
 * All units in SI base unless noted.
 */

export const APP_NAME = "OpenFOAM Research Project Generator";
export const APP_VERSION = "1.0.0";
export const APP_DESCRIPTION =
  "Build a reproducible, version-specific simulation project. Configure the physics, generate the files, inspect the checks, and run it in your installed solver environment.";
export const APP_URL = "https://openfoam-case-generator.vercel.app";

/** Maximum geometry file size in bytes (50 MB) */
export const MAX_GEOMETRY_FILE_SIZE = 50 * 1024 * 1024;

/** Allowed geometry file extensions */
export const ALLOWED_GEOMETRY_EXTENSIONS = [".stl", ".obj", ".vtk", ".vtu"];

/** Maximum ZIP size in bytes (200 MB) */
export const MAX_ZIP_SIZE = 200 * 1024 * 1024;

/** Supported OpenFOAM families */
export const OF_FAMILIES = ["foundation", "opencfd", "foam_extend", "custom_build"] as const;

/** Supported software profile IDs */
export const SUPPORTED_PROFILE_IDS = ["foundation-14", "opencfd-2606"] as const;

/** Project wizard step count */
export const WIZARD_STEP_COUNT = 13;

/** Local storage key for project drafts */
export const INDEXEDDB_NAME = "openfoam_gen_v1";
export const INDEXEDDB_STORE = "projects";

/** SI dimension order: [M, L, T, Θ, N, I, J] */
export const SI_DIMENSIONS = ["M", "L", "T", "Θ", "N", "I", "J"] as const;

/**
 * Common physical constants (SI)
 */
export const PHYSICAL_CONSTANTS = {
  g: 9.80665,                 // m/s² gravitational acceleration
  R_universal: 8.314462618,   // J/(mol·K) universal gas constant
  stefan_boltzmann: 5.670374419e-8, // W/(m²·K⁴)
  T_ref_standard: 293.15,    // K (20°C)
  p_ref_standard: 101325,    // Pa (1 atm)
  rho_air_standard: 1.204,   // kg/m³ at 20°C, 1 atm
  mu_air_standard: 1.825e-5, // Pa·s at 20°C
  nu_air_standard: 1.516e-5, // m²/s at 20°C
  rho_water_standard: 998.2, // kg/m³ at 20°C
  mu_water_standard: 1.002e-3, // Pa·s at 20°C
} as const;

/**
 * Validation thresholds — these are conservative defaults, not universal limits.
 * Per the spec, project-specific limits override these.
 */
export const DEFAULT_MESH_QUALITY_THRESHOLDS = {
  maxNonOrthogonality: 70,  // degrees
  maxSkewness: 4.0,
  maxAspectRatio: 1000,
  minVolume: 1e-15,         // m³
} as const;

/**
 * Validation stage names
 */
export const VALIDATION_STAGES = {
  A: "Input Validation",
  B: "Physics Validation",
  C: "Dimensional Validation",
  D: "Version & Capability Validation",
  E: "Cross-file & Project Tree Validation",
  F: "Numerical Readiness Checks",
  G: "Static File Checks",
  H: "Local Solver Execution (Optional)",
} as const;
