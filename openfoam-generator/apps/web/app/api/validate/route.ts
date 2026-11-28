import { NextResponse } from "next/server";
import { z } from "zod";
import { validateProject } from "@/lib/engine/validator/validation-engine";
import type { ProjectSpec } from "@/lib/domain/types";

const ParamSchema = z.object({
  id: z.string().min(1),
  value: z.number().finite(),
  unit: z.string().optional(),
}).passthrough();

const FluidSchema = z.object({
  name: z.string().min(1),
  compressible: z.boolean(),
  density: ParamSchema.optional(),
  dynamicViscosity: ParamSchema.optional(),
  kinematicViscosity: ParamSchema.optional(),
}).passthrough();

const SolidSchema = z.object({
  name: z.string().min(1),
  density: ParamSchema,
  youngsModulus: ParamSchema.optional(),
  poissonsRatio: ParamSchema.optional(),
}).passthrough();

const BoundarySchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  geometryRole: z.enum(["inlet", "outlet", "wall", "symmetry", "periodic", "interface", "other"]),
  conditions: z.record(z.unknown()),
}).passthrough();

const ProjectPayloadSchema = z.object({
  identity: z.object({
    id: z.string().min(1),
    name: z.string(),
    caseId: z.string().min(1),
  }).passthrough(),
  family: z.enum(["cfd", "fea", "fsi", "cht", "scientific_ml"]),
  softwareProfileId: z.string(),
  physics: z.object({ steadiness: z.enum(["steady", "transient"]) }).passthrough(),
  materials: z.object({
    fluids: z.array(FluidSchema),
    solids: z.array(SolidSchema),
  }),
  boundaries: z.array(BoundarySchema),
}).passthrough();

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = ProjectPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid project schema", issues: parsed.error.issues }, { status: 400 });
    }
    const result = validateProject(parsed.data as unknown as ProjectSpec);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({ status: "ok", mode: "deterministic-no-ai" });
}
