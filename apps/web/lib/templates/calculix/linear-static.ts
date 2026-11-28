/**
 * FEA Backend Template: CalculiX (ccx) Linear Static Elasticity
 * Explicitly NOT an OpenFOAM case — generates a CalculiX .inp input deck.
 */

export const CALCULIX_LINEAR_STATIC = {
  id: "calculix-2.21-linear-static",
  displayName: "Cantilever Beam — Linear Static Elasticity (CalculiX)",
  description: "Isotropic linear elastic static analysis using CalculiX (ccx). Generates a .inp deck, not an OpenFOAM case.",
  backend: "calculix",
  version: "2.21",
  status: "documented_not_runtime_tested",
  solverCommand: "ccx",
} as const;

export function generateCalculixInp(params: {
  caseName: string;
  youngsModulus: number; // Pa
  poissonsRatio: number;
  density: number;       // kg/m^3
  tipForceZ: number;     // N
}): string {
  const { caseName, youngsModulus, poissonsRatio, density, tipForceZ } = params;
  return `** CalculiX Linear Static Input Deck — ${caseName}
** Backend: CalculiX (ccx), NOT OpenFOAM
*HEADING
${caseName} - Linear Static Elasticity

** Minimal 1-element C3D8R starter mesh (replace with gmsh/cgx mesh for production)
*NODE, NSET=NALL
1, 0.0, 0.0, 0.0
2, 1.0, 0.0, 0.0
3, 1.0, 0.1, 0.0
4, 0.0, 0.1, 0.0
5, 0.0, 0.0, 0.1
6, 1.0, 0.0, 0.1
7, 1.0, 0.1, 0.1
8, 0.0, 0.1, 0.1

*ELEMENT, TYPE=C3D8R, ELSET=EALL
1, 1, 2, 3, 4, 5, 6, 7, 8

*NSET, NSET=FIXED_END
1, 4, 5, 8

*NSET, NSET=LOAD_END
2, 3, 6, 7

*MATERIAL, NAME=ISOTROPIC_ELASTIC
*ELASTIC
${youngsModulus}, ${poissonsRatio}
*DENSITY
${density}

*SOLID SECTION, ELSET=EALL, MATERIAL=ISOTROPIC_ELASTIC

*STEP
*STATIC
*BOUNDARY
FIXED_END, 1, 3, 0.0
*CLOAD
LOAD_END, 3, ${tipForceZ / 4}
*NODE FILE
U
*EL FILE
S, E
*END STEP
`;
}
