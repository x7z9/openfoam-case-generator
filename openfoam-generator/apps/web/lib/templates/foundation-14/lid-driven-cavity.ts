/**
 * Template: Lid-Driven Cavity — OpenFOAM Foundation v14
 * Uses foamRun + incompressibleFluid module, system/functions, foamPostProcess, constant/physicalProperties.
 */

import { foam, type FoamFile, type FoamNode } from "@/lib/engine/ast/foam-ast";
import { DIMENSIONS } from "@/lib/dimensions/engine";

export const LID_DRIVEN_CAVITY_FOUNDATION_14 = {
  id: "foundation-14-lid-driven-cavity",
  displayName: "Lid-Driven Cavity (Foundation v14)",
  description: "Laminar incompressible cavity flow using Foundation v14 modular foamRun (incompressibleFluid) and system/functions.",
  profileId: "foundation-14",
  status: "documented_not_runtime_tested",
  physics: ["incompressible", "laminar"],
  solverCommand: "foamRun",
  postProcessCommand: "foamPostProcess",
  functionsLocation: "system/functions",
  reference: {
    title: "High-Re solutions for incompressible flow using the Navier-Stokes equations and a multigrid method",
    authors: "Ghia, U., Ghia, K.N., Shin, C.T.",
    journal: "Journal of Computational Physics",
    year: 1982,
    doi: "10.1016/0021-9991(82)90058-4",
  },
} as const;

export function generateBlockMeshDict(params: { cavityLength: number; cellsPerSide: number }): FoamFile {
  const { cavityLength: L, cellsPerSide: N } = params;
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "blockMeshDict", location: "system" },
    generatorNote: `foundation-14 lid-driven-cavity L=${L}m N=${N}x${N}`,
    entries: [
      foam.comment("Lid-Driven Cavity blockMeshDict — Foundation v14"),
      foam.scalar("scale", 1),
      foam.raw(`vertices\n(\n    (0 0 0)\n    (${L} 0 0)\n    (${L} ${L} 0)\n    (0 ${L} 0)\n    (0 0 0.1)\n    (${L} 0 0.1)\n    (${L} ${L} 0.1)\n    (0 ${L} 0.1)\n);`),
      foam.raw(`blocks\n(\n    hex (0 1 2 3 4 5 6 7) (${N} ${N} 1) simpleGrading (1 1 1)\n);`),
      foam.raw(`edges\n(\n);`),
      foam.raw(`boundary\n(\n    movingWall\n    {\n        type wall;\n        faces\n        (\n            (3 7 6 2)\n        );\n    }\n    fixedWalls\n    {\n        type wall;\n        faces\n        (\n            (0 4 7 3)\n            (2 6 5 1)\n            (1 5 4 0)\n        );\n    }\n    frontAndBack\n    {\n        type empty;\n        faces\n        (\n            (0 3 2 1)\n            (4 5 6 7)\n        );\n    }\n);`),
      foam.raw(`mergePatchPairs\n(\n);`),
    ],
  };
}

export function generateControlDict(params: { endTime: number; deltaT: number; writeInterval: number }): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "controlDict", location: "system" },
    generatorNote: "Foundation v14 — foamRun + system/functions",
    entries: [
      foam.comment("Foundation v14 modular solver: foamRun with incompressibleFluid"),
      foam.word("application", "foamRun"),
      foam.word("solver", "incompressibleFluid"),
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
}

export function generateFunctionsFile(functionObjects: string[], probeLocations?: Array<[number, number, number]>): FoamFile {
  const entries: FoamNode[] = [
    foam.comment("Foundation v14: preferred separate system/functions file"),
    foam.comment("Invoke offline with: foamPostProcess -func <name>"),
  ];
  if (functionObjects.includes("residuals")) {
    entries.push(foam.includeFunc("residuals"));
  }
  if (functionObjects.includes("probes")) {
    const pts = (probeLocations && probeLocations.length > 0 ? probeLocations : [[0.05, 0.05, 0.05]])
      .map((p) => `        (${p[0]} ${p[1]} ${p[2]})`)
      .join("\n");
    entries.push(
      foam.subdict("probes1", [
        foam.word("type", "probes"),
        foam.word("libs", "(sampling)"),
        foam.word("writeControl", "timeStep"),
        foam.integer("writeInterval", 10),
        foam.word("fields", "(U p)"),
        foam.raw(`    probeLocations\n    (\n${pts}\n    );`),
      ])
    );
  }
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "functions", location: "system" },
    generatorNote: "Foundation v14 system/functions",
    entries,
  };
}

export function generateUField(params: { lidVelocity: number }): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "volVectorField", object: "U", location: "0" },
    entries: [
      foam.dimensioned("dimensions", DIMENSIONS.VELOCITY, 0),
      foam.word("internalField", "uniform (0 0 0)"),
      foam.subdict("boundaryField", [
        foam.subdict("movingWall", [
          foam.word("type", "fixedValue"),
          foam.word("value", `uniform (${params.lidVelocity} 0 0)`),
        ]),
        foam.subdict("fixedWalls", [foam.word("type", "noSlip")]),
        foam.subdict("frontAndBack", [foam.word("type", "empty")]),
      ]),
    ],
  };
}

export function generatePField(): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "volScalarField", object: "p", location: "0" },
    entries: [
      foam.comment("Kinematic pressure p/rho [m^2/s^2]"),
      foam.dimensioned("dimensions", DIMENSIONS.KINEMATIC_PRESSURE, 0),
      foam.word("internalField", "uniform 0"),
      foam.subdict("boundaryField", [
        foam.subdict("movingWall", [foam.word("type", "zeroGradient")]),
        foam.subdict("fixedWalls", [foam.word("type", "zeroGradient")]),
        foam.subdict("frontAndBack", [foam.word("type", "empty")]),
      ]),
    ],
  };
}

export function generatePhysicalProperties(params: { kinematicViscosity: number }): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "physicalProperties", location: "constant" },
    entries: [
      foam.comment("Foundation v14 constant/physicalProperties"),
      foam.word("viscosityModel", "constant"),
      foam.dimensioned("nu", DIMENSIONS.KINEMATIC_VISCOSITY, params.kinematicViscosity),
    ],
  };
}

export function generateMomentumTransport(): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "momentumTransport", location: "constant" },
    entries: [
      foam.comment("Foundation v14 constant/momentumTransport"),
      foam.word("simulationType", "laminar"),
    ],
  };
}

export function generateFvSchemes(): FoamFile {
  return {
    header: { version: "2.0", format: "ascii", cls: "dictionary", object: "fvSchemes", location: "system" },
    entries: [
      foam.subdict("ddtSchemes", [foam.word("default", "Euler")]),
      foam.subdict("gradSchemes", [foam.word("default", "Gauss linear"), foam.word("grad(p)", "Gauss linear")]),
      foam.subdict("divSchemes", [foam.word("default", "none"), foam.word("div(phi,U)", "Gauss linearUpwind grad(U)")]),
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
      foam.subdict("PIMPLE", [
        foam.integer("nCorrectors", 2),
        foam.integer("nNonOrthogonalCorrectors", 0),
        foam.integer("pRefCell", 0),
        foam.scalar("pRefValue", 0),
      ]),
    ],
  };
}
