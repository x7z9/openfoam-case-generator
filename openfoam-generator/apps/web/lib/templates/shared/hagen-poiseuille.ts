/**
 * Canonical CFD Template: Hagen-Poiseuille Laminar Pipe Flow
 * Mesh: valid 2D planar channel (rectangular duct) — replace with a 5-degree
 * wedge + snappyHexMesh for a circular pipe. Analytical benchmark below is
 * for the circular pipe; planar-channel values differ (see notes).
 * Circular pipe: u_max = 2 * U_mean, deltaP = 32 * mu * L * U_mean / D^2
 * Planar channel (height H): u_max = 1.5 * U_mean, deltaP = 12 * mu * L * U_mean / H^2
 */

import { foam, type FoamFile } from "@/lib/engine/ast/foam-ast";
import { DIMENSIONS } from "@/lib/dimensions/engine";

export const HAGEN_POISEUILLE_TEMPLATE = {
  id: "hagen-poiseuille-pipe",
  displayName: "Hagen-Poiseuille Pipe Flow (Foundation v14 & OpenCFD v2606)",
  description: "Fully developed laminar flow with analytical pressure drop benchmark. Mesh is a 2D planar channel starter — replace with a wedge/snappyHexMesh for a circular pipe.",
  profileIds: ["foundation-14", "opencfd-2606"],
  status: "documented_not_runtime_tested",
  physics: ["incompressible", "laminar"],
  reference: {
    title: "Fluid Mechanics (Hagen-Poiseuille analytical solution)",
    authors: "Hagen (1839), Poiseuille (1840)",
    year: 1840,
    doi: "N/A (classical analytical solution)",
  },
} as const;

export function analyticalPoiseuille(params: {
  diameter: number;
  length: number;
  meanVelocity: number;
  density: number;
  kinematicViscosity: number;
}) {
  const { diameter: D, length: L, meanVelocity: U, density: rho, kinematicViscosity: nu } = params;
  const mu = rho * nu;
  const deltaP = (32 * mu * L * U) / (D * D);
  return {
    uMax: 2 * U,
    pressureDropPa: deltaP,
    kinematicPressureDrop: deltaP / rho,
    note: "Circular-pipe analytical values. The generated mesh is a planar-channel starter; for the channel use uMax=1.5*U and deltaP=12*mu*L*U/H^2.",
  };
}

export function generatePipeBlockMesh(params: {
  diameter: number;
  length: number;
  radialCells: number;
  axialCells: number;
}): FoamFile {
  const H = params.diameter;
  const L = params.length;
  const N = Math.max(1, Math.trunc(params.radialCells));
  const M = Math.max(1, Math.trunc(params.axialCells));

  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "blockMeshDict", location: "system" },
    generatorNote: `Planar Poiseuille channel H=${H}m L=${L}m (replace with wedge for circular pipe)`,
    entries: [
      foam.scalar("scale", 1),
      foam.raw(`vertices
(
    (0 0 0)
    (${L} 0 0)
    (${L} ${H} 0)
    (0 ${H} 0)
    (0 0 0.1)
    (${L} 0 0.1)
    (${L} ${H} 0.1)
    (0 ${H} 0.1)
);`),
      foam.raw(`blocks
(
    hex (0 1 2 3 4 5 6 7) (${M} ${N} 1) simpleGrading (1 1 1)
);`),
      foam.raw(`edges
(
);`),
      foam.raw(`boundary
(
    inlet { type patch; faces ((0 4 7 3)); }
    outlet { type patch; faces ((1 2 6 5)); }
    wall { type wall; faces ((3 7 6 2) (0 1 5 4)); }
    frontAndBack { type empty; faces ((0 3 2 1) (4 5 6 7)); }
);`),
      foam.raw(`mergePatchPairs
(
);`),
    ],
  };
}

export function generatePipeUField(meanVelocity: number): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "volVectorField", object: "U", location: "0" },
    entries: [
      foam.dimensions("dimensions", DIMENSIONS.VELOCITY),
      foam.word("internalField", "uniform (0 0 0)"),
      foam.subdict("boundaryField", [
        foam.subdict("inlet", [foam.word("type", "fixedValue"), foam.word("value", `uniform (${meanVelocity} 0 0)`)]),
        foam.subdict("outlet", [foam.word("type", "zeroGradient")]),
        foam.subdict("wall", [foam.word("type", "noSlip")]),
        foam.subdict("frontAndBack", [foam.word("type", "empty")]),
      ]),
    ],
  };
}

export function generatePipePField(): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "volScalarField", object: "p", location: "0" },
    entries: [
      foam.dimensions("dimensions", DIMENSIONS.KINEMATIC_PRESSURE),
      foam.word("internalField", "uniform 0"),
      foam.subdict("boundaryField", [
        foam.subdict("inlet", [foam.word("type", "zeroGradient")]),
        foam.subdict("outlet", [foam.word("type", "fixedValue"), foam.word("value", "uniform 0")]),
        foam.subdict("wall", [foam.word("type", "zeroGradient")]),
        foam.subdict("frontAndBack", [foam.word("type", "empty")]),
      ]),
    ],
  };
}
