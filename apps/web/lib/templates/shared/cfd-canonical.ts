/**
 * Additional canonical CFD templates:
 * 1. Backward-Facing Step (separation & reattachment)
 * 2. Circular Cylinder Wake (vortex shedding, Strouhal number, forces)
 */

import { foam, type FoamFile } from "@/lib/engine/ast/foam-ast";
import { DIMENSIONS } from "@/lib/dimensions/engine";

export const BACKWARD_STEP_TEMPLATE = {
  id: "backward-facing-step",
  displayName: "Backward-Facing Step (Foundation v14 & OpenCFD v2606)",
  description: "2D separation and reattachment benchmark over a step height h.",
  profileIds: ["foundation-14", "opencfd-2606"],
  status: "documented_not_runtime_tested",
  physics: ["incompressible", "laminar"],
} as const;

export const CYLINDER_WAKE_TEMPLATE = {
  id: "cylinder-wake",
  displayName: "Circular Cylinder Wake (Foundation v14 & OpenCFD v2606)",
  description: "Unsteady laminar/RANS flow past a circular cylinder (Re ~ 100) for Strouhal number and drag/lift.",
  profileIds: ["foundation-14", "opencfd-2606"],
  status: "documented_not_runtime_tested",
  physics: ["incompressible", "laminar"],
} as const;

export function generateBackwardStepBlockMesh(params: { stepHeight: number; cellsPerHeight: number }): FoamFile {
  const h = params.stepHeight;
  const N = params.cellsPerHeight;
  const L1 = 4 * h;
  const L2 = 16 * h;
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "blockMeshDict", location: "system" },
    generatorNote: `Backward-facing step h=${h}m`,
    entries: [
      foam.scalar("scale", 1),
      foam.raw(`vertices\n(\n    (-${L1} ${h} 0)\n    (0 ${h} 0)\n    (${L2} ${h} 0)\n    (-${L1} ${2 * h} 0)\n    (0 ${2 * h} 0)\n    (${L2} ${2 * h} 0)\n    (0 0 0)\n    (${L2} 0 0)\n    (-${L1} ${h} 0.1)\n    (0 ${h} 0.1)\n    (${L2} ${h} 0.1)\n    (-${L1} ${2 * h} 0.1)\n    (0 ${2 * h} 0.1)\n    (${L2} ${2 * h} 0.1)\n    (0 0 0.1)\n    (${L2} 0 0.1)\n);`),
      foam.raw(`blocks\n(\n    hex (0 1 4 3 8 9 12 11) (${N * 2} ${N} 1) simpleGrading (1 1 1)\n    hex (1 2 5 4 9 10 13 12) (${N * 6} ${N} 1) simpleGrading (1 1 1)\n    hex (6 7 2 1 14 15 10 9) (${N * 6} ${N} 1) simpleGrading (1 1 1)\n);`),
      foam.raw(`edges\n(\n);`),
      foam.raw(`boundary\n(\n    inlet { type patch; faces ((0 8 11 3)); }\n    outlet { type patch; faces ((2 5 13 10) (7 2 10 15)); }\n    walls { type wall; faces ((3 11 12 4) (4 12 13 5) (0 1 9 8) (1 6 14 9) (6 7 15 14)); }\n    frontAndBack { type empty; faces ((0 3 4 1) (1 4 5 2) (6 1 2 7) (8 9 12 11) (9 10 13 12) (14 15 10 9)); }\n);`),
      foam.raw(`mergePatchPairs\n(\n);`),
    ],
  };
}

export function generateCylinderBlockMesh(params: { diameter: number; cells: number }): FoamFile {
  const D = params.diameter;
  const N = params.cells;
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "blockMeshDict", location: "system" },
    generatorNote: `Cylinder wake domain D=${D}m (replace with snappyHexMesh for curved cylinder wall)`,
    entries: [
      foam.scalar("scale", 1),
      foam.raw(`vertices\n(\n    (-${5 * D} -${5 * D} 0)\n    (${15 * D} -${5 * D} 0)\n    (${15 * D} ${5 * D} 0)\n    (-${5 * D} ${5 * D} 0)\n    (-${5 * D} -${5 * D} 0.1)\n    (${15 * D} -${5 * D} 0.1)\n    (${15 * D} ${5 * D} 0.1)\n    (-${5 * D} ${5 * D} 0.1)\n);`),
      foam.raw(`blocks\n(\n    hex (0 1 2 3 4 5 6 7) (${N * 2} ${N} 1) simpleGrading (1 1 1)\n);`),
      foam.raw(`edges\n(\n);`),
      foam.raw(`boundary\n(\n    inlet { type patch; faces ((0 4 7 3)); }\n    outlet { type patch; faces ((1 2 6 5)); }\n    walls { type symmetryPlane; faces ((3 7 6 2) (0 1 5 4)); }\n    frontAndBack { type empty; faces ((0 3 2 1) (4 5 6 7)); }\n);`),
      foam.raw(`mergePatchPairs\n(\n);`),
    ],
  };
}

export function generateInletOutletUField(inletVelocity: number): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "volVectorField", object: "U", location: "0" },
    entries: [
      foam.dimensioned("dimensions", DIMENSIONS.VELOCITY, 0),
      foam.word("internalField", "uniform (0 0 0)"),
      foam.subdict("boundaryField", [
        foam.subdict("inlet", [foam.word("type", "fixedValue"), foam.word("value", `uniform (${inletVelocity} 0 0)`)]),
        foam.subdict("outlet", [foam.word("type", "zeroGradient")]),
        foam.subdict("walls", [foam.word("type", "noSlip")]),
        foam.subdict("frontAndBack", [foam.word("type", "empty")]),
      ]),
    ],
  };
}

export function generateInletOutletPField(): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "volScalarField", object: "p", location: "0" },
    entries: [
      foam.dimensioned("dimensions", DIMENSIONS.KINEMATIC_PRESSURE, 0),
      foam.word("internalField", "uniform 0"),
      foam.subdict("boundaryField", [
        foam.subdict("inlet", [foam.word("type", "zeroGradient")]),
        foam.subdict("outlet", [foam.word("type", "fixedValue"), foam.word("value", "uniform 0")]),
        foam.subdict("walls", [foam.word("type", "zeroGradient")]),
        foam.subdict("frontAndBack", [foam.word("type", "empty")]),
      ]),
    ],
  };
}
