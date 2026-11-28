/**
 * Single source of truth for untrusted ProjectSpec input (API body + JSON import).
 * Both the /api/validate route and the browser store use this so a hand-edited
 * or hostile JSON file cannot reach the compiler with missing sections.
 */

import { z } from "zod";
import type { ProjectSpec } from "@/lib/domain/types";

export const MAX_IMPORT_BYTES = 1_000_000;

export const ParamSchema = z.object({
  id: z.string().min(1).max(100),
  label: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
  value: z.number().finite(),
  unit: z.string().max(50).optional(),
  dimension: z.unknown().optional(),
  status: z.string().max(50).optional(),
  role: z.string().max(50).optional(),
  required: z.boolean().optional(),
  validationRules: z.array(z.unknown()).max(50).optional(),
}).passthrough();

const FluidSchema = z.object({
  name: z.string().min(1).max(120),
  compressible: z.boolean().default(false),
  density: ParamSchema.optional(),
  dynamicViscosity: ParamSchema.optional(),
  kinematicViscosity: ParamSchema.optional(),
  thermalConductivity: ParamSchema.optional(),
  specificHeat: ParamSchema.optional(),
}).passthrough();

const SolidSchema = z.object({
  name: z.string().min(1).max(120),
  density: ParamSchema,
  youngsModulus: ParamSchema.optional(),
  poissonsRatio: ParamSchema.optional(),
  thermalExpansion: ParamSchema.optional(),
  thermalConductivity: ParamSchema.optional(),
}).passthrough();

const BoundarySchema = z.object({
  name: z.string().min(1).max(100),
  type: z.string().min(1).max(100),
  geometryRole: z.enum(["inlet", "outlet", "wall", "symmetry", "periodic", "interface", "other"]),
  conditions: z.record(z.string(), z.unknown()).default({}),
}).passthrough();

export const ProjectSpecSchema = z.object({
  identity: z.object({
    id: z.string().min(1).max(100),
    name: z.string().max(120),
    researchTitle: z.string().max(300).optional(),
    objective: z.string().max(2000).optional(),
    authors: z.array(z.string().max(120)).max(50).optional(),
    caseId: z.string().min(1).max(100),
    createdAt: z.string().max(50).optional(),
    updatedAt: z.string().max(50).optional(),
    templateId: z.string().max(100).optional(),
    templateRevision: z.string().max(50).optional(),
  }).passthrough(),
  family: z.enum(["cfd", "fea", "fsi", "cht", "scientific_ml"]),
  // Empty is allowed here: an unfinished draft is still importable, and Stage A
  // validation is what blocks generation when no profile is selected.
  softwareProfileId: z.string().max(100),
  physics: z.object({
    steadiness: z.enum(["steady", "transient"]),
    dimension: z.enum(["2d", "2d_axisymmetric", "3d"]).optional(),
    coordinateSystem: z.enum(["cartesian", "cylindrical", "spherical"]).optional(),
    physicsTypes: z.array(z.string().max(50)).max(20).optional(),
    turbulenceApproach: z.enum(["laminar", "rans", "les", "des", "hybrid"]).optional(),
    turbulenceModel: z.string().max(100).optional(),
  }).passthrough(),
  geometry: z.object({
    type: z.enum(["canonical", "parametric", "user_supplied"]).optional(),
    templateGeometryId: z.string().max(100).optional(),
    parameters: z.record(z.string(), ParamSchema).optional(),
    units: z.enum(["m", "mm", "cm", "inch"]).optional(),
    scaleFactor: z.number().finite().optional(),
  }).passthrough().optional(),
  materials: z.object({
    fluids: z.array(FluidSchema).max(20),
    solids: z.array(SolidSchema).max(20),
  }),
  boundaries: z.array(BoundarySchema).max(200),
  meshStrategy: z.object({
    generator: z.string().max(50),
    baseCellSize: z.unknown().optional(),
    refinementRegions: z.array(z.unknown()).max(100).optional(),
  }).passthrough().optional(),
  numerics: z.object({
    deltaT: ParamSchema.optional(),
    endTime: ParamSchema.optional(),
    writeInterval: ParamSchema.optional(),
    maxCo: z.number().finite().optional(),
    schemes: z.record(z.string(), z.unknown()).optional(),
    solvers: z.record(z.string(), z.unknown()).optional(),
  }).passthrough().optional(),
  computation: z.object({
    parallel: z.boolean().optional(),
    nCores: z.number().int().min(1).max(1024).optional(),
  }).passthrough().optional(),
  outputs: z.object({
    writeFields: z.array(z.string().max(50)).max(50).optional(),
    functionObjects: z.array(z.string().max(50)).max(50).optional(),
    probeLocations: z.array(z.array(z.number().finite()).length(3)).max(1000).optional(),
  }).passthrough().optional(),
  validationState: z.object({
    status: z.string().max(50),
    issues: z.array(z.unknown()).max(500).optional(),
    lastValidated: z.string().max(50).optional(),
    passedStages: z.array(z.string().max(10)).max(20).optional(),
    failedStages: z.array(z.string().max(10)).max(20).optional(),
  }).passthrough().optional(),
  mlConfig: z.record(z.string(), z.unknown()).optional(),
  referenceData: z.array(z.unknown()).max(100).optional(),
}).passthrough();

export type ParsedProjectSpec = z.infer<typeof ProjectSpecSchema>;

/** Fill optional sections so downstream code never sees undefined. */
export function normalizeProjectSpec(input: ParsedProjectSpec): ProjectSpec {
  const spec = input as unknown as ProjectSpec;
  const now = new Date().toISOString();
  spec.identity.researchTitle ??= "";
  spec.identity.objective ??= "";
  spec.identity.authors ??= [];
  spec.identity.templateId ??= "";
  spec.identity.templateRevision ??= "1.0.0";
  spec.identity.createdAt ??= now;
  spec.identity.updatedAt ??= now;
  spec.physics.dimension ??= "3d";
  spec.physics.coordinateSystem ??= "cartesian";
  spec.physics.physicsTypes ??= ["incompressible"];
  spec.physics.turbulenceApproach ??= "laminar";
  spec.geometry ??= { type: "canonical", units: "m", scaleFactor: 1 };
  spec.meshStrategy ??= { generator: "blockMesh" };
  spec.numerics ??= {};
  spec.computation ??= { parallel: false };
  spec.outputs ??= { writeFields: ["U", "p"], functionObjects: [] };
  spec.outputs.writeFields ??= ["U", "p"];
  spec.outputs.functionObjects ??= [];
  spec.validationState ??= {
    status: "BLOCKED",
    issues: [],
    lastValidated: now,
    passedStages: [],
    failedStages: [],
  };
  return spec;
}

export type ParseOutcome =
  | { ok: true; spec: ProjectSpec }
  | { ok: false; error: string; issues?: z.ZodIssue[] };

/** Parse untrusted JSON text into a normalized ProjectSpec. */
export function parseProjectSpecJSON(text: string): ParseOutcome {
  if (text.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: `Project JSON is too large (limit ${MAX_IMPORT_BYTES} bytes)` };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "Malformed JSON" };
  }
  return parseProjectSpec(raw);
}

/** Validate an already-parsed object. */
export function parseProjectSpec(raw: unknown): ParseOutcome {
  const parsed = ProjectSpecSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Invalid project schema", issues: parsed.error.issues };
  }
  return { ok: true, spec: normalizeProjectSpec(parsed.data) };
}
