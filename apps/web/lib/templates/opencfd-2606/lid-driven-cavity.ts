/**
 * Template: Lid-Driven Cavity — OpenCFD / ESI v2606
 * Uses icoFoam, system/controlDict functions sub-dictionary, postProcess, constant/transportProperties.
 */

import { foam, mergeFunctionObjects, type FoamFile, type FoamSubDict } from "@/lib/engine/ast/foam-ast";
import { DIMENSIONS } from "@/lib/dimensions/engine";
import {
  generateBlockMeshDict as generateSharedBlockMesh,
  generateUField,
  generatePField,
} from "@/lib/templates/foundation-14/lid-driven-cavity";

export const LID_DRIVEN_CAVITY_OPENCFD_2606 = {
  id: "opencfd-2606-lid-driven-cavity",
  displayName: "Lid-Driven Cavity (OpenCFD v2606)",
  description: "Laminar incompressible cavity flow using OpenCFD v2606 icoFoam, constant/transportProperties, and controlDict functions.",
  profileId: "opencfd-2606",
  status: "documented_not_runtime_tested",
  physics: ["incompressible", "laminar"],
  solverCommand: "icoFoam",
  postProcessCommand: "postProcess",
  functionsLocation: "system/controlDict.functions",
  reference: {
    title: "High-Re solutions for incompressible flow using the Navier-Stokes equations and a multigrid method",
    authors: "Ghia, U., Ghia, K.N., Shin, C.T.",
    journal: "Journal of Computational Physics",
    year: 1982,
    doi: "10.1016/0021-9991(82)90058-4",
  },
} as const;

export { generateSharedBlockMesh as generateBlockMeshDict, generateUField, generatePField };

export function generateControlDict(params: {
  endTime: number;
  deltaT: number;
  writeInterval: number;
  functionObjects: string[];
  probeLocations?: Array<[number, number, number]>;
}): FoamFile {
  const base: FoamFile = {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "controlDict", location: "system" },
    generatorNote: "OpenCFD v2606 — icoFoam + controlDict functions",
    entries: [
      foam.comment("OpenCFD v2606 solver: icoFoam"),
      foam.word("application", "icoFoam"),
      foam.word("startFrom", "startTime"),
      foam.scalar("startTime", 0),
      foam.word("stopAt", "endTime"),
      foam.scalar("endTime", params.endTime),
      foam.scalar("deltaT", params.deltaT),
      foam.word("writeControl", "timeStep"),
      foam.integer("writeInterval", params.writeInterval),
      foam.integer("purgeWrite", 0),
      foam.word("writeFormat", "ascii"),
      foam.integer("writePrecision", 8),
      foam.word("writeCompression", "off"),
      foam.word("timeFormat", "general"),
      foam.integer("timePrecision", 8),
      foam.word("runTimeModifiable", "true"),
    ],
  };

  const foMap: Record<string, FoamSubDict> = {};
  if (params.functionObjects.includes("residuals")) {
    foMap.residuals1 = foam.subdict("residuals1", [
      foam.word("type", "residuals"),
      foam.word("libs", "(\"libutilityFunctionObjects.so\")"),
      foam.word("writeControl", "timeStep"),
      foam.integer("writeInterval", 1),
      foam.word("fields", "(p U)"),
    ]);
  }
  if (params.functionObjects.includes("probes")) {
    const pts = (params.probeLocations && params.probeLocations.length > 0 ? params.probeLocations : [[0.05, 0.05, 0.05]])
      .map((p) => `        (${p[0]} ${p[1]} ${p[2]})`)
      .join("\n");
    foMap.probes1 = foam.subdict("probes1", [
      foam.word("type", "probes"),
      foam.word("libs", "(\"libsampling.so\")"),
      foam.word("writeControl", "timeStep"),
      foam.integer("writeInterval", 10),
      foam.word("fields", "(U p)"),
      foam.raw(`    probeLocations\n    (\n${pts}\n    );`),
    ]);
  }

  if (Object.keys(foMap).length > 0) {
    return mergeFunctionObjects(base, foMap).merged;
  }
  return base;
}

export function generateTransportProperties(params: { kinematicViscosity: number }): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "transportProperties", location: "constant" },
    entries: [
      foam.comment("OpenCFD v2606 constant/transportProperties"),
      foam.word("transportModel", "Newtonian"),
      foam.dimensioned("nu", DIMENSIONS.KINEMATIC_VISCOSITY, params.kinematicViscosity),
    ],
  };
}

export function generateFvSchemes(): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "fvSchemes", location: "system" },
    entries: [
      foam.subdict("ddtSchemes", [foam.word("default", "Euler")]),
      foam.subdict("gradSchemes", [foam.word("default", "Gauss linear"), foam.word("grad(p)", "Gauss linear")]),
      foam.subdict("divSchemes", [foam.word("default", "none"), foam.word("div(phi,U)", "Gauss linear")]),
      foam.subdict("laplacianSchemes", [foam.word("default", "Gauss linear orthogonal")]),
      foam.subdict("interpolationSchemes", [foam.word("default", "linear")]),
      foam.subdict("snGradSchemes", [foam.word("default", "orthogonal")]),
    ],
  };
}

export function generateFvSolution(): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "fvSolution", location: "system" },
    entries: [
      foam.subdict("solvers", [
        foam.subdict("p", [
          foam.word("solver", "PCG"),
          foam.word("preconditioner", "DIC"),
          foam.scalar("tolerance", 1e-6),
          foam.scalar("relTol", 0.05),
        ]),
        foam.subdict("pFinal", [foam.raw("    $p;"), foam.scalar("relTol", 0)]),
        foam.subdict("U", [
          foam.word("solver", "smoothSolver"),
          foam.word("smoother", "symGaussSeidel"),
          foam.scalar("tolerance", 1e-5),
          foam.scalar("relTol", 0),
        ]),
      ]),
      foam.subdict("PISO", [
        foam.integer("nCorrectors", 2),
        foam.integer("nNonOrthogonalCorrectors", 0),
        foam.integer("pRefCell", 0),
        foam.scalar("pRefValue", 0),
      ]),
    ],
  };
}
