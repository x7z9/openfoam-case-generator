/**
 * SI dimensional analysis engine.
 * Implements typed physical quantities with dimension checking.
 * Dimensions: [M, L, T, Θ, N, I, J]
 */

import type { SIDimensions } from "@/lib/domain/types";

/** Well-known SI dimensions */
export const DIMENSIONS = {
  DIMENSIONLESS: [0, 0, 0, 0, 0, 0, 0] as SIDimensions,
  MASS: [1, 0, 0, 0, 0, 0, 0] as SIDimensions,
  LENGTH: [0, 1, 0, 0, 0, 0, 0] as SIDimensions,
  TIME: [0, 0, 1, 0, 0, 0, 0] as SIDimensions,
  TEMPERATURE: [0, 0, 0, 1, 0, 0, 0] as SIDimensions,
  VELOCITY: [0, 1, -1, 0, 0, 0, 0] as SIDimensions,
  ACCELERATION: [0, 1, -2, 0, 0, 0, 0] as SIDimensions,
  FORCE: [1, 1, -2, 0, 0, 0, 0] as SIDimensions,
  PRESSURE: [1, -1, -2, 0, 0, 0, 0] as SIDimensions,
  DYNAMIC_VISCOSITY: [1, -1, -1, 0, 0, 0, 0] as SIDimensions,
  KINEMATIC_VISCOSITY: [0, 2, -1, 0, 0, 0, 0] as SIDimensions,
  DENSITY: [1, -3, 0, 0, 0, 0, 0] as SIDimensions,
  ENERGY: [1, 2, -2, 0, 0, 0, 0] as SIDimensions,
  POWER: [1, 2, -3, 0, 0, 0, 0] as SIDimensions,
  SPECIFIC_HEAT: [0, 2, -2, -1, 0, 0, 0] as SIDimensions,
  THERMAL_CONDUCTIVITY: [1, 1, -3, -1, 0, 0, 0] as SIDimensions,
  THERMAL_EXPANSION: [0, 0, 0, -1, 0, 0, 0] as SIDimensions,
  HEAT_FLUX: [1, 0, -3, 0, 0, 0, 0] as SIDimensions,
  STRESS: [1, -1, -2, 0, 0, 0, 0] as SIDimensions,
  STRAIN: [0, 0, 0, 0, 0, 0, 0] as SIDimensions, // dimensionless
  YOUNGS_MODULUS: [1, -1, -2, 0, 0, 0, 0] as SIDimensions,
  FREQUENCY: [0, 0, -1, 0, 0, 0, 0] as SIDimensions,
  ANGULAR_VELOCITY: [0, 0, -1, 0, 0, 0, 0] as SIDimensions,
  // OpenFOAM kinematic pressure p/rho
  KINEMATIC_PRESSURE: [0, 2, -2, 0, 0, 0, 0] as SIDimensions,
  // OpenFOAM turbulent kinetic energy k
  TURBULENT_KE: [0, 2, -2, 0, 0, 0, 0] as SIDimensions,
  // epsilon (TKE dissipation rate)
  TKE_DISSIPATION: [0, 2, -3, 0, 0, 0, 0] as SIDimensions,
  // omega (specific dissipation rate)
  SPECIFIC_DISSIPATION: [0, 0, -1, 0, 0, 0, 0] as SIDimensions,
} as const;

/** Unit conversion factors to SI. Temperature is K-only: C/F need an offset, not a factor. */
export const UNIT_CONVERSIONS: Record<string, { factor: number; dimension: SIDimensions }> = {
  // Length
  m: { factor: 1, dimension: DIMENSIONS.LENGTH },
  mm: { factor: 1e-3, dimension: DIMENSIONS.LENGTH },
  cm: { factor: 1e-2, dimension: DIMENSIONS.LENGTH },
  km: { factor: 1e3, dimension: DIMENSIONS.LENGTH },
  inch: { factor: 0.0254, dimension: DIMENSIONS.LENGTH },
  ft: { factor: 0.3048, dimension: DIMENSIONS.LENGTH },
  // Time
  s: { factor: 1, dimension: DIMENSIONS.TIME },
  ms: { factor: 1e-3, dimension: DIMENSIONS.TIME },
  min: { factor: 60, dimension: DIMENSIONS.TIME },
  h: { factor: 3600, dimension: DIMENSIONS.TIME },
  // Velocity
  "m/s": { factor: 1, dimension: DIMENSIONS.VELOCITY },
  "km/h": { factor: 1 / 3.6, dimension: DIMENSIONS.VELOCITY },
  "mph": { factor: 0.44704, dimension: DIMENSIONS.VELOCITY },
  // Pressure / stress
  Pa: { factor: 1, dimension: DIMENSIONS.PRESSURE },
  kPa: { factor: 1e3, dimension: DIMENSIONS.PRESSURE },
  MPa: { factor: 1e6, dimension: DIMENSIONS.PRESSURE },
  bar: { factor: 1e5, dimension: DIMENSIONS.PRESSURE },
  atm: { factor: 101325, dimension: DIMENSIONS.PRESSURE },
  psi: { factor: 6894.76, dimension: DIMENSIONS.PRESSURE },
  // Force
  N: { factor: 1, dimension: DIMENSIONS.FORCE },
  kN: { factor: 1e3, dimension: DIMENSIONS.FORCE },
  // Energy / power
  J: { factor: 1, dimension: DIMENSIONS.ENERGY },
  kJ: { factor: 1e3, dimension: DIMENSIONS.ENERGY },
  W: { factor: 1, dimension: DIMENSIONS.POWER },
  kW: { factor: 1e3, dimension: DIMENSIONS.POWER },
  // Mass
  kg: { factor: 1, dimension: DIMENSIONS.MASS },
  g: { factor: 1e-3, dimension: DIMENSIONS.MASS },
  // Temperature (absolute only)
  K: { factor: 1, dimension: DIMENSIONS.TEMPERATURE },
  // Dynamic viscosity
  "Pa·s": { factor: 1, dimension: DIMENSIONS.DYNAMIC_VISCOSITY },
  "Pa.s": { factor: 1, dimension: DIMENSIONS.DYNAMIC_VISCOSITY },
  "mPa·s": { factor: 1e-3, dimension: DIMENSIONS.DYNAMIC_VISCOSITY },
  cP: { factor: 1e-3, dimension: DIMENSIONS.DYNAMIC_VISCOSITY },
  // Kinematic viscosity
  "m²/s": { factor: 1, dimension: DIMENSIONS.KINEMATIC_VISCOSITY },
  "m2/s": { factor: 1, dimension: DIMENSIONS.KINEMATIC_VISCOSITY },
  cSt: { factor: 1e-6, dimension: DIMENSIONS.KINEMATIC_VISCOSITY },
  // Density
  "kg/m³": { factor: 1, dimension: DIMENSIONS.DENSITY },
  "kg/m3": { factor: 1, dimension: DIMENSIONS.DENSITY },
  "g/m³": { factor: 1e-3, dimension: DIMENSIONS.DENSITY },
  "g/cm³": { factor: 1e3, dimension: DIMENSIONS.DENSITY },
  "g/cm3": { factor: 1e3, dimension: DIMENSIONS.DENSITY },
  // Frequency
  Hz: { factor: 1, dimension: DIMENSIONS.FREQUENCY },
  kHz: { factor: 1e3, dimension: DIMENSIONS.FREQUENCY },
  // Angular velocity
  "rad/s": { factor: 1, dimension: DIMENSIONS.ANGULAR_VELOCITY },
  rpm: { factor: Math.PI / 30, dimension: DIMENSIONS.ANGULAR_VELOCITY },
};

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function dimensionsEqual(a: SIDimensions, b: SIDimensions): boolean {
  return a.every((val, idx) => val === b[idx]);
}

export function convertToSI(value: number, unit: string): number | null {
  if (!isFiniteNumber(value)) return null;
  const conv = UNIT_CONVERSIONS[unit];
  if (!conv) return null;
  const result = value * conv.factor;
  return Number.isFinite(result) ? result : null;
}

export function getUnitDimension(unit: string): SIDimensions | null {
  return UNIT_CONVERSIONS[unit]?.dimension ?? null;
}

export function formatDimension(dim: SIDimensions): string {
  const labels = ["M", "L", "T", "Θ", "N", "I", "J"];
  const parts = dim
    .map((exp, i) => (exp !== 0 ? `${labels[i]}^${exp}` : ""))
    .filter(Boolean);
  return parts.length === 0 ? "[-]" : `[${parts.join(" ")}]`;
}

/** Format dimension as OpenFOAM dimension vector string */
export function foamDimension(dim: SIDimensions): string {
  return `[ ${dim.join(" ")} ]`;
}

/**
 * Calculate Reynolds number. Returns null if any input is invalid.
 * Velocity sign is direction; magnitude is used for Re.
 */
export function calcReynolds(params: {
  velocity: number;   // m/s
  length: number;     // m
  kinematicViscosity: number; // m²/s
}): number | null {
  const { velocity, length, kinematicViscosity } = params;
  if (!isFiniteNumber(velocity) || !isFiniteNumber(length) || !isFiniteNumber(kinematicViscosity)) return null;
  if (kinematicViscosity <= 0 || length <= 0) return null;
  const result = (Math.abs(velocity) * length) / kinematicViscosity;
  return Number.isFinite(result) ? result : null;
}

export function calcMach(velocity: number, speedOfSound: number): number | null {
  if (!isFiniteNumber(velocity) || !isFiniteNumber(speedOfSound) || speedOfSound <= 0) return null;
  const result = Math.abs(velocity) / speedOfSound;
  return Number.isFinite(result) ? result : null;
}

export function calcPrandtl(params: {
  dynamicViscosity: number; // Pa·s
  specificHeat: number;     // J/(kg·K)
  thermalConductivity: number; // W/(m·K)
}): number | null {
  const { dynamicViscosity, specificHeat, thermalConductivity } = params;
  if (!isFiniteNumber(dynamicViscosity) || !isFiniteNumber(specificHeat) || !isFiniteNumber(thermalConductivity)) return null;
  if (thermalConductivity <= 0) return null;
  const result = (dynamicViscosity * specificHeat) / thermalConductivity;
  return Number.isFinite(result) ? result : null;
}

export function calcNusselt(params: {
  heatTransferCoeff: number; // W/(m²·K)
  charLength: number;        // m
  thermalConductivity: number; // W/(m·K)
}): number | null {
  if (!isFiniteNumber(params.heatTransferCoeff) || !isFiniteNumber(params.charLength) || !isFiniteNumber(params.thermalConductivity)) return null;
  if (params.thermalConductivity <= 0 || params.charLength <= 0) return null;
  const result = (params.heatTransferCoeff * params.charLength) / params.thermalConductivity;
  return Number.isFinite(result) ? result : null;
}

export function calcCourant(params: {
  velocity: number;  // m/s
  deltaT: number;    // s
  cellSize: number;  // m
}): number | null {
  if (!isFiniteNumber(params.velocity) || !isFiniteNumber(params.deltaT) || !isFiniteNumber(params.cellSize)) return null;
  if (params.cellSize <= 0 || params.deltaT < 0) return null;
  const result = (Math.abs(params.velocity) * params.deltaT) / params.cellSize;
  return Number.isFinite(result) ? result : null;
}

export function calcStrouhal(params: {
  frequency: number;    // Hz
  charLength: number;   // m
  velocity: number;     // m/s
}): number | null {
  if (!isFiniteNumber(params.frequency) || !isFiniteNumber(params.charLength) || !isFiniteNumber(params.velocity)) return null;
  if (params.velocity <= 0 || params.charLength <= 0 || params.frequency < 0) return null;
  const result = (params.frequency * params.charLength) / params.velocity;
  return Number.isFinite(result) ? result : null;
}

export function calcYPlus(params: {
  wallShearStress: number; // Pa
  density: number;         // kg/m³
  firstCellHeight: number; // m
  kinematicViscosity: number; // m²/s
}): number | null {
  const { wallShearStress, density, firstCellHeight, kinematicViscosity } = params;
  if (!isFiniteNumber(wallShearStress) || !isFiniteNumber(density) || !isFiniteNumber(firstCellHeight) || !isFiniteNumber(kinematicViscosity)) return null;
  if (density <= 0 || kinematicViscosity <= 0 || wallShearStress < 0 || firstCellHeight <= 0) return null;
  const uTau = Math.sqrt(wallShearStress / density);
  const result = (uTau * firstCellHeight) / kinematicViscosity;
  return Number.isFinite(result) ? result : null;
}

/** Estimate first cell height from target y+ */
export function estimateFirstCellHeight(params: {
  yPlusTarget: number;
  charLength: number;
  velocity: number;
  kinematicViscosity: number;
}): number | null {
  const { yPlusTarget, charLength, velocity, kinematicViscosity } = params;
  if (!isFiniteNumber(yPlusTarget) || yPlusTarget <= 0) return null;
  const Re = calcReynolds({ velocity, length: charLength, kinematicViscosity });
  if (!Re || Re <= 0) return null;
  // Estimate Cf from Schlichting flat-plate correlation
  const Cf = 0.026 * Math.pow(Re, -1 / 7);
  const uTau = Math.abs(velocity) * Math.sqrt(Cf / 2);
  if (!Number.isFinite(uTau) || uTau <= 0) return null;
  const result = (yPlusTarget * kinematicViscosity) / uTau;
  return Number.isFinite(result) && result > 0 ? result : null;
}
