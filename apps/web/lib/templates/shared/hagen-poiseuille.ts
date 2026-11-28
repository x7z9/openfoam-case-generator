/**
 * Canonical CFD Template: Hagen-Poiseuille Laminar Pipe Flow
 * Analytical solution: u_max = 2 * U_mean, deltaP = 32 * mu * L * U_mean / D^2
 */

import { foam, type FoamFile } from "@/lib/engine/ast/foam-ast";
import { DIMENSIONS } from "@/lib/dimensions/engine";

export const HAGEN_POISEUILLE_TEMPLATE = {
  id: "hagen-poiseuille-pipe",
  displayName: "Hagen-Poiseuille Pipe Flow (Foundation v14 & OpenCFD v2606)",
  description: "Fully developed laminar pipe flow (2D axisymmetric wedge) with analytical pressure drop benchmark.",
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
  };
}

export function generatePipeBlockMesh(params: {
  diameter: number;
  length: number;
  radialCells: number;
  axialCells: number;
}): FoamFile {
  const R = params.diameter / 2;
  const L = params.length;
  const angleRad = (2.5 * Math.PI) / 180; // 5-degree wedge (+/-2.5 deg)
  const y = (R * Math.cos(angleRad)).toFixed(6);
  const z = (R * Math.sin(angleRad)).toFixed(6);

  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "blockMeshDict", location: "system" },
    generatorNote: `Hagen-Poiseuille wedge D=${params.diameter}m L=${L}m`,
    entries: [
      foam.scalar("scale", 1),
      foam.raw(`vertices\n(\n    (0 0 0)\n    (${L} 0 0)\n    (${L} ${y} ${z})\n    (0 ${y} ${z})\n    (0 ${y} -${z})\n    (${L} ${y} -${z})\n);`),
      foam.raw(`blocks\n(\n    hex (0 1 2 3 0 1 5 4) (${params.axialCells} ${params.radialCells} 1) simpleGrading (1 1 1)\n);`),
      foam.raw(`edges\n(\n);`),
      foam.raw(`boundary\n(\n    inlet { type patch; faces ((0 4 3 0)); }\n    outlet { type patch; faces ((1 2 5 1)); }\n    wall { type wall; faces ((3 4 5 2)); }\n    front { type wedge; faces ((0 1 2 3)); }\n    back { type wedge; faces ((0 4 5 1)); }\n    axis { type empty; faces ((0 1 1 0)); }\n);`),
      foam.raw(`mergePatchPairs\n(\n);`),
    ],
  };
}

export function generatePipeUField(meanVelocity: number): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "volVectorField", object: "U", location: "0" },
    entries: [
      foam.dimensioned("dimensions", DIMENSIONS.VELOCITY, 0),
      foam.word("internalField", "uniform (0 0 0)"),
      foam.subdict("boundaryField", [
        foam.subdict("inlet", [foam.word("type", "fixedValue"), foam.word("value", `uniform (${meanVelocity} 0 0)`)]),
        foam.subdict("outlet", [foam.word("type", "zeroGradient")]),
        foam.subdict("wall", [foam.word("type", "noSlip")]),
        foam.subdict("front", [foam.word("type", "wedge")]),
        foam.subdict("back", [foam.word("type", "wedge")]),
        foam.subdict("axis", [foam.word("type", "empty")]),
      ]),
    ],
  };
}

export function generatePipePField(): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "volScalarField", object: "p", location: "0" },
    entries: [
      foam.dimensioned("dimensions", DIMENSIONS.KINEMATIC_PRESSURE, 0),
      foam.word("internalField", "uniform 0"),
      foam.subdict("boundaryField", [
        foam.subdict("inlet", [foam.word("type", "zeroGradient")]),
        foam.subdict("outlet", [foam.word("type", "fixedValue"), foam.word("value", "uniform 0")]),
        foam.subdict("wall", [foam.word("type", "zeroGradient")]),
        foam.subdict("front", [foam.word("type", "wedge")]),
        foam.subdict("back", [foam.word("type", "wedge")]),
        foam.subdict("axis", [foam.word("type", "empty")]),
      ]),
    ],
  };
}
