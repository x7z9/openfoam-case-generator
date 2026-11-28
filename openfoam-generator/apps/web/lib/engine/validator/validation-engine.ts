/**
 * Multi-stage validation engine.
 * Stages A-G run statically before ZIP generation.
 * Stage H is optional local execution (not run in browser).
 * Fatal and error severities block generation; warnings do not.
 */

import type { ProjectSpec, ValidationIssue, ValidationState } from "@/lib/domain/types";
import { DIMENSIONS, dimensionsEqual, getUnitDimension, isFiniteNumber, calcReynolds, calcCourant } from "@/lib/dimensions/engine";
import { getProfile, checkCapability } from "@/lib/registry/profiles";

type StageId = "A" | "B" | "C" | "D" | "E" | "F" | "G";

export interface ValidationResult {
  state: ValidationState;
  canGenerate: boolean;
}

function issue(
  stage: StageId,
  severity: ValidationIssue["severity"],
  params: Omit<ValidationIssue, "id" | "stage" | "severity" | "blocked">,
  seq = 1
): ValidationIssue {
  const blocked = severity === "fatal" || severity === "error";
  return {
    id: `VAL-${stage}-${String(seq).padStart(4, "0")}`,
    stage,
    severity,
    blocked,
    ...params,
  };
}

function finiteCheck(value: unknown): value is number {
  return isFiniteNumber(value);
}

/** Stage A: Input validation */
function validateInputs(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!project.identity?.name || project.identity.name.trim().length === 0) {
    issues.push(issue("A", "fatal", {
      message: "Project name is required",
      explanation: "A project name is required to generate a unique project slug and README.",
      recommendation: "Enter a descriptive project name.",
      affectedParameter: "identity.name",
    }));
  } else if (project.identity.name.length > 120) {
    issues.push(issue("A", "error", {
      message: "Project name is too long (max 120 characters)",
      explanation: "Very long names break ZIP slugs and file headers.",
      recommendation: "Shorten the project name.",
      affectedParameter: "identity.name",
    }));
  }

  if (!project.softwareProfileId) {
    issues.push(issue("A", "fatal", {
      message: "Software profile must be selected",
      explanation: "The software profile (family + version) determines which templates, boundary conditions, and utilities are used.",
      recommendation: "Select an OpenFOAM distribution and exact version.",
      affectedParameter: "softwareProfileId",
    }));
  }

  if (!project.family) {
    issues.push(issue("A", "fatal", {
      message: "Project family must be selected",
      explanation: "The project family (CFD, FEA, FSI, etc.) selects the appropriate solver template.",
      recommendation: "Select a project family.",
      affectedParameter: "family",
    }));
  }

  if (!project.materials || !Array.isArray(project.materials.fluids) || !Array.isArray(project.materials.solids)) {
    issues.push(issue("A", "fatal", {
      message: "Materials section is missing or malformed",
      explanation: "The project must define fluids and solids arrays.",
      recommendation: "Re-create the project or import a valid ProjectSpec JSON.",
      affectedParameter: "materials",
    }));
    return issues;
  }

  // Check materials
  if (project.family === "cfd" || project.family === "cht") {
    if (project.materials.fluids.length === 0) {
      issues.push(issue("A", "fatal", {
        message: "At least one fluid material must be defined",
        explanation: "CFD simulations require at least one fluid with physical properties.",
        recommendation: "Define fluid properties (density, viscosity, etc.)",
        affectedParameter: "materials.fluids",
      }));
    }
  }

  if (project.family === "fea" && project.materials.solids.length === 0) {
    issues.push(issue("A", "fatal", {
      message: "At least one solid material must be defined for FEA",
      explanation: "CalculiX FEA requires a solid with density, Young's modulus, and Poisson's ratio. Silent defaults would hide missing input.",
      recommendation: "Define solid properties (density, E, nu).",
      affectedParameter: "materials.solids",
    }));
  }

  if (!Array.isArray(project.boundaries)) {
    issues.push(issue("A", "fatal", {
      message: "Boundaries section is missing or malformed",
      explanation: "The project must define a boundaries array.",
      recommendation: "Re-create the project or import a valid ProjectSpec JSON.",
      affectedParameter: "boundaries",
    }));
  } else if (project.boundaries.length === 0) {
    issues.push(issue("A", "error", {
      message: "No boundary conditions defined",
      explanation: "Boundary conditions are required to make the problem well-posed.",
      recommendation: "Define at least inlet, outlet, and wall boundary conditions.",
      affectedParameter: "boundaries",
    }));
  }

  // Geometry / numerics finite + range checks (canonical templates)
  const geo = project.geometry?.parameters;
  if (geo) {
    const L = geo.cavityLength?.value;
    if (L !== undefined) {
      if (!finiteCheck(L)) {
        issues.push(issue("A", "fatal", {
          message: "Cavity length must be a finite number",
          explanation: "NaN/Infinity would be written into blockMeshDict and break the solver.",
          recommendation: "Enter a finite length in metres.",
          affectedParameter: "geometry.parameters.cavityLength",
        }));
      } else if (L <= 0 || L > 1000) {
        issues.push(issue("A", "fatal", {
          message: `Cavity length must be in (0, 1000] m, got ${L}`,
          explanation: "Non-positive or absurd lengths produce invalid meshes.",
          recommendation: "Enter a positive length (typical: 0.01–10 m).",
          affectedParameter: "geometry.parameters.cavityLength",
        }));
      }
    }
    const cells = geo.cellsPerSide?.value;
    if (cells !== undefined) {
      if (!finiteCheck(cells)) {
        issues.push(issue("A", "fatal", {
          message: "Cells per side must be a finite number",
          explanation: "NaN/Infinity would be written into blockMeshDict.",
          recommendation: "Enter an integer cell count.",
          affectedParameter: "geometry.parameters.cellsPerSide",
        }));
      } else if (!Number.isInteger(cells) || cells < 2 || cells > 500) {
        issues.push(issue("A", "fatal", {
          message: `Cells per side must be an integer in [2, 500], got ${cells}`,
          explanation: "Fewer than 2 cells cannot resolve the flow; more than 500 is impractical for a starter case.",
          recommendation: "Use 20–100 for a starter case.",
          affectedParameter: "geometry.parameters.cellsPerSide",
        }));
      }
    }
    const U = geo.lidVelocity?.value;
    if (U !== undefined) {
      if (!finiteCheck(U)) {
        issues.push(issue("A", "fatal", {
          message: "Lid velocity must be a finite number",
          explanation: "NaN/Infinity would be written into 0/U.",
          recommendation: "Enter a finite velocity in m/s.",
          affectedParameter: "geometry.parameters.lidVelocity",
        }));
      } else if (Math.abs(U) > 10000) {
        issues.push(issue("A", "fatal", {
          message: `Lid velocity magnitude too large (|U| <= 10000 m/s), got ${U}`,
          explanation: "Supersonic/hypersonic speeds are outside this incompressible template.",
          recommendation: "Enter a subsonic velocity (typical: 0.1–10 m/s).",
          affectedParameter: "geometry.parameters.lidVelocity",
        }));
      }
    }
  }

  const num = project.numerics ?? {};
  const dt = num.deltaT?.value;
  if (dt !== undefined) {
    if (!finiteCheck(dt)) {
      issues.push(issue("A", "fatal", {
        message: "Time step (deltaT) must be a finite number",
        explanation: "NaN/Infinity would be written into controlDict.",
        recommendation: "Enter a finite time step in seconds.",
        affectedParameter: "numerics.deltaT",
      }));
    } else if (dt <= 0 || dt > 10000) {
      issues.push(issue("A", "fatal", {
        message: `Time step must be in (0, 10000] s, got ${dt}`,
        explanation: "Non-positive time steps are invalid; huge steps are unstable.",
        recommendation: "Enter a positive time step (typical: 1e-4–1e-1 s).",
        affectedParameter: "numerics.deltaT",
      }));
    }
  }
  const endT = num.endTime?.value;
  if (endT !== undefined) {
    if (!finiteCheck(endT)) {
      issues.push(issue("A", "fatal", {
        message: "End time must be a finite number",
        explanation: "NaN/Infinity would be written into controlDict.",
        recommendation: "Enter a finite end time in seconds.",
        affectedParameter: "numerics.endTime",
      }));
    } else if (endT <= 0 || endT > 1e6) {
      issues.push(issue("A", "fatal", {
        message: `End time must be in (0, 1e6] s, got ${endT}`,
        explanation: "Non-positive end times are invalid.",
        recommendation: "Enter a positive end time covering several flow-through times.",
        affectedParameter: "numerics.endTime",
      }));
    }
  }
  if (finiteCheck(dt) && finiteCheck(endT) && dt > 0 && endT > 0 && endT <= dt) {
    issues.push(issue("A", "error", {
      message: `End time (${endT}) must be greater than time step (${dt})`,
      explanation: "The solver would stop immediately or never start.",
      recommendation: "Set endTime to at least 10× deltaT.",
      affectedParameter: "numerics.endTime",
    }));
  }
  const wi = num.writeInterval?.value;
  if (wi !== undefined) {
    if (!finiteCheck(wi) || !Number.isInteger(wi) || wi < 1 || wi > 1e6) {
      issues.push(issue("A", "fatal", {
        message: `Write interval must be an integer in [1, 1e6], got ${String(wi)}`,
        explanation: "Invalid write intervals break controlDict.",
        recommendation: "Enter a positive integer (typical: 10–100).",
        affectedParameter: "numerics.writeInterval",
      }));
    }
  }

  return issues;
}

/** Stage B: Physics validation */
function validatePhysics(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (const fluid of project.materials.fluids) {
    if (fluid.density?.value !== undefined) {
      if (!finiteCheck(fluid.density.value)) {
        issues.push(issue("B", "fatal", {
          message: `Fluid '${fluid.name}': density must be a finite number`,
          explanation: "NaN/Infinity density is non-physical.",
          recommendation: "Enter a finite density in kg/m³.",
          affectedParameter: `materials.fluids.${fluid.name}.density`,
        }));
      } else if (fluid.density.value <= 0) {
        issues.push(issue("B", "fatal", {
          message: `Fluid '${fluid.name}': density must be positive`,
          explanation: "Physical density must be strictly positive for all standard fluid models.",
          recommendation: "Enter a positive density value in kg/m³.",
          affectedParameter: `materials.fluids.${fluid.name}.density`,
        }));
      }
    }

    if (fluid.dynamicViscosity?.value !== undefined) {
      if (!finiteCheck(fluid.dynamicViscosity.value)) {
        issues.push(issue("B", "fatal", {
          message: `Fluid '${fluid.name}': dynamic viscosity must be a finite number`,
          explanation: "NaN/Infinity viscosity is non-physical.",
          recommendation: "Enter a finite dynamic viscosity in Pa·s.",
          affectedParameter: `materials.fluids.${fluid.name}.dynamicViscosity`,
        }));
      } else if (fluid.dynamicViscosity.value <= 0) {
        issues.push(issue("B", "fatal", {
          message: `Fluid '${fluid.name}': dynamic viscosity must be positive`,
          explanation: "Physical viscosity must be strictly positive for Newtonian fluid models.",
          recommendation: "Enter a positive dynamic viscosity value in Pa·s.",
          affectedParameter: `materials.fluids.${fluid.name}.dynamicViscosity`,
        }));
      }
    }

    if (fluid.kinematicViscosity?.value !== undefined) {
      if (!finiteCheck(fluid.kinematicViscosity.value)) {
        issues.push(issue("B", "fatal", {
          message: `Fluid '${fluid.name}': kinematic viscosity must be a finite number`,
          explanation: "NaN/Infinity viscosity would be written into transportProperties/physicalProperties.",
          recommendation: "Enter a finite kinematic viscosity in m²/s.",
          affectedParameter: `materials.fluids.${fluid.name}.kinematicViscosity`,
        }));
      } else if (fluid.kinematicViscosity.value <= 0) {
        issues.push(issue("B", "fatal", {
          message: `Fluid '${fluid.name}': kinematic viscosity must be positive`,
          explanation: "Physical kinematic viscosity must be strictly positive; zero viscosity is inviscid Euler, not this template.",
          recommendation: "Enter a positive kinematic viscosity (e.g. air 1.5e-5, water 1e-6 m²/s).",
          affectedParameter: `materials.fluids.${fluid.name}.kinematicViscosity`,
        }));
      }
    }
  }

  for (const solid of project.materials.solids) {
    if (solid.density?.value !== undefined) {
      if (!finiteCheck(solid.density.value)) {
        issues.push(issue("B", "fatal", {
          message: `Solid '${solid.name}': density must be a finite number`,
          explanation: "NaN/Infinity density is non-physical.",
          recommendation: "Enter a finite density in kg/m³.",
          affectedParameter: `materials.solids.${solid.name}.density`,
        }));
      } else if (solid.density.value <= 0) {
        issues.push(issue("B", "fatal", {
          message: `Solid '${solid.name}': density must be positive`,
          explanation: "Physical density must be strictly positive.",
          recommendation: "Enter a positive density (e.g. steel 7850 kg/m³).",
          affectedParameter: `materials.solids.${solid.name}.density`,
        }));
      }
    }
    if (solid.youngsModulus?.value !== undefined) {
      if (!finiteCheck(solid.youngsModulus.value)) {
        issues.push(issue("B", "fatal", {
          message: `Solid '${solid.name}': Young's modulus must be a finite number`,
          explanation: "NaN/Infinity modulus is non-physical.",
          recommendation: "Enter a finite modulus in Pa.",
          affectedParameter: `materials.solids.${solid.name}.youngsModulus`,
        }));
      } else if (solid.youngsModulus.value <= 0) {
        issues.push(issue("B", "fatal", {
          message: `Solid '${solid.name}': Young's modulus must be positive`,
          explanation: "Elastic modulus must be strictly positive.",
          recommendation: "Enter a positive modulus (e.g. steel 210e9 Pa).",
          affectedParameter: `materials.solids.${solid.name}.youngsModulus`,
        }));
      }
    }
    if (solid.poissonsRatio?.value !== undefined) {
      const nu = solid.poissonsRatio.value;
      if (!finiteCheck(nu)) {
        issues.push(issue("B", "fatal", {
          message: `Solid '${solid.name}': Poisson's ratio must be a finite number`,
          explanation: "NaN/Infinity Poisson's ratio is non-physical.",
          recommendation: "Enter a finite Poisson's ratio.",
          affectedParameter: `materials.solids.${solid.name}.poissonsRatio`,
        }));
      } else if (nu <= -1 || nu >= 0.5) {
        issues.push(issue("B", "fatal", {
          message: `Solid '${solid.name}': Poisson's ratio must be in (-1, 0.5)`,
          explanation: "Physically admissible isotropic elastic Poisson's ratio lies in the open interval (-1, 0.5). Values at or outside these bounds indicate either a non-physical material or an error.",
          recommendation: "Enter a Poisson's ratio in the range (0, 0.5) for typical engineering materials.",
          affectedParameter: `materials.solids.${solid.name}.poissonsRatio`,
        }));
      }
    }
  }

  // Check for contradictory BCs
  const inlets = project.boundaries.filter((b) => b.geometryRole === "inlet");
  const outlets = project.boundaries.filter((b) => b.geometryRole === "outlet");

  if (project.family === "cfd" && inlets.length === 0) {
    issues.push(issue("B", "warning", {
      message: "No inlet boundary patches defined",
      explanation: "Most CFD cases require at least one inlet boundary condition for mass/momentum inflow.",
      recommendation: "Define at least one inlet patch with appropriate velocity or pressure boundary condition.",
    }));
  }

  if (project.family === "cfd" && outlets.length === 0 && project.geometry?.templateGeometryId !== "lid-driven-cavity") {
    issues.push(issue("B", "warning", {
      message: "No outlet boundary patches defined",
      explanation: "Most CFD cases require at least one outlet boundary condition.",
      recommendation: "Define at least one outlet patch with appropriate pressure boundary condition.",
    }));
  }

  return issues;
}

/** Stage C: Dimensional validation */
function validateDimensions(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const checkUnit = (
    fluidName: string,
    param: string,
    paramObj: { unit?: string } | undefined,
    expected: Parameters<typeof dimensionsEqual>[1],
    expectedLabel: string,
    hint: string
  ) => {
    if (!paramObj?.unit) return;
    const dim = getUnitDimension(paramObj.unit);
    if (!dim) {
      issues.push(issue("C", "fatal", {
        message: `Fluid '${fluidName}': ${param} unit '${paramObj.unit}' is not recognised`,
        explanation: "Unknown units cannot be converted to SI; silently passing would hide unit errors.",
        recommendation: hint,
        affectedParameter: `materials.fluids.${fluidName}.${param}.unit`,
      }));
      return;
    }
    if (!dimensionsEqual(dim, expected)) {
      issues.push(issue("C", "fatal", {
        message: `Fluid '${fluidName}': ${param} unit '${paramObj.unit}' does not have ${expectedLabel} dimensions`,
        explanation: "The unit specified has incompatible SI dimensions.",
        recommendation: hint,
        affectedParameter: `materials.fluids.${fluidName}.${param}.unit`,
      }));
    }
  };

  for (const fluid of project.materials.fluids) {
    checkUnit(fluid.name, "density", fluid.density, DIMENSIONS.DENSITY, "density [M L⁻³]", "Use kg/m³ or another valid density unit.");
    checkUnit(fluid.name, "dynamicViscosity", fluid.dynamicViscosity, DIMENSIONS.DYNAMIC_VISCOSITY, "dynamic viscosity [M L⁻¹ T⁻¹]", "Use Pa·s, mPa·s, or cP.");
    checkUnit(fluid.name, "kinematicViscosity", fluid.kinematicViscosity, DIMENSIONS.KINEMATIC_VISCOSITY, "kinematic viscosity [L² T⁻¹]", "Use m²/s or cSt.");
  }

  return issues;
}

/** Stage D: Version and capability validation */
function validateVersionCapability(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (project.family === "fea" && project.softwareProfileId === "calculix-2.21") {
    return issues;
  }
  const profile = getProfile(project.softwareProfileId);

  if (!profile) {
    issues.push(issue("D", "fatal", {
      message: `Software profile '${project.softwareProfileId}' is not in the compatibility registry`,
      explanation: "Only registered, evidence-backed software profiles can be used for case generation.",
      recommendation: "Select a supported software profile from the list.",
      affectedParameter: "softwareProfileId",
    }));
    return issues;
  }

  // Check function objects
  const fos = Array.isArray(project.outputs?.functionObjects) ? project.outputs.functionObjects : [];
  for (const foId of fos) {
    if (profile.postProcessing) {
      const fo = profile.postProcessing.functionObjects[foId];
      if (!fo) {
        issues.push(issue("D", "error", {
          message: `Function object '${foId}' is not registered for profile '${project.softwareProfileId}'`,
          explanation: "Only function objects with evidence records for the selected profile can be generated.",
          recommendation: "Remove this function object or switch to a profile that supports it.",
        }));
      } else if (fo.status === "unsupported") {
        issues.push(issue("D", "fatal", {
          message: `Function object '${foId}' is marked UNSUPPORTED for profile '${project.softwareProfileId}'`,
          explanation: fo.knownLimitations.join(". "),
          recommendation: "Select a different function object or use an alternative workflow.",
        }));
      } else if (fo.status === "unknown") {
        issues.push(issue("D", "warning", {
          message: `Function object '${foId}' has UNKNOWN compatibility with '${project.softwareProfileId}'`,
          explanation: "Insufficient evidence exists to confirm this function object works with this profile.",
          recommendation: "Verify against official documentation before proceeding.",
        }));
      }
    }
  }

  // Check parallelism
  if (project.computation?.parallel) {
    const decomposePar = checkCapability(project.softwareProfileId, "utilities", "decomposePar");
    if (decomposePar === "unsupported") {
      issues.push(issue("D", "fatal", {
        message: "decomposePar is not supported for this profile",
        explanation: "Parallel execution requires decomposePar utility.",
        recommendation: "Use serial execution or select a supported profile.",
      }));
    }
  }

  return issues;
}

/** Stage E: Cross-file validation */
function validateCrossFile(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Check boundary patch names are unique and valid
  const patchNames = project.boundaries.map((b) => b.name);
  const duplicates = patchNames.filter((name, idx) => patchNames.indexOf(name) !== idx);
  for (const dup of new Set(duplicates)) {
    issues.push(issue("E", "fatal", {
      message: `Duplicate boundary patch name: '${dup}'`,
      explanation: "OpenFOAM requires unique patch names in the boundary file.",
      recommendation: "Rename one of the duplicate patches.",
      affectedParameter: "boundaries",
    }));
  }

  for (const b of project.boundaries) {
    if (!b.name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(b.name)) {
      issues.push(issue("E", "fatal", {
        message: `Invalid boundary patch name: '${String(b.name)}'`,
        explanation: "Patch names must be valid OpenFOAM words (letters, digits, underscore; must not start with a digit).",
        recommendation: "Rename the patch to a valid identifier (e.g. inlet, outlet, movingWall).",
        affectedParameter: "boundaries",
      }));
    }
  }

  return issues;
}

/** Stage F: Numerical readiness checks */
function validateNumerical(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (project.physics?.steadiness === "transient") {
    if (!project.numerics?.deltaT?.value) {
      issues.push(issue("F", "warning", {
        message: "Time step (deltaT) not specified for transient simulation",
        explanation: "Transient simulations require a time step. Without it, stability and accuracy cannot be estimated.",
        recommendation: "Specify deltaT based on target Courant number and flow timescales.",
        affectedParameter: "numerics.deltaT",
      }));
    }

    if (!project.numerics?.endTime?.value) {
      issues.push(issue("F", "warning", {
        message: "End time not specified for transient simulation",
        explanation: "Without end time, the simulation duration is indeterminate.",
        recommendation: "Specify endTime covering at least several flow-through times.",
        affectedParameter: "numerics.endTime",
      }));
    }
  }

  // Courant / Reynolds regime warnings (only when inputs are finite and valid)
  const L = project.geometry?.parameters?.cavityLength?.value;
  const cells = project.geometry?.parameters?.cellsPerSide?.value;
  const U = project.geometry?.parameters?.lidVelocity?.value;
  const nu = project.materials?.fluids?.[0]?.kinematicViscosity?.value;
  const dt = project.numerics?.deltaT?.value;
  if (finiteCheck(L) && finiteCheck(cells) && finiteCheck(U) && finiteCheck(nu) && finiteCheck(dt) && L > 0 && cells > 0 && nu > 0 && dt > 0) {
    const co = calcCourant({ velocity: U, deltaT: dt, cellSize: L / cells });
    if (co !== null && co > 1) {
      issues.push(issue("F", "warning", {
        message: `Estimated Courant number ${co.toFixed(2)} exceeds 1`,
        explanation: "Co > 1 risks instability for explicit-like accuracy; implicit PIMPLE can tolerate higher Co but accuracy degrades.",
        recommendation: "Reduce deltaT or refine the mesh (increase cells per side).",
        affectedParameter: "numerics.deltaT",
      }));
    }
    const re = calcReynolds({ velocity: U, length: L, kinematicViscosity: nu });
    if (re !== null && re > 2000 && project.physics?.turbulenceApproach === "laminar") {
      issues.push(issue("F", "warning", {
        message: `Estimated Reynolds number ${re.toFixed(0)} exceeds laminar range (Re > 2000)`,
        explanation: "The laminar template is not valid for transitional/turbulent flow.",
        recommendation: "Reduce velocity, increase viscosity, or switch to a RANS template.",
        affectedParameter: "physics.turbulenceApproach",
      }));
    }
  }

  return issues;
}

/** Stage G: Static file checks (run after generation) */
export function validateStaticFiles(generatedFiles: Record<string, string>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (const [filename, content] of Object.entries(generatedFiles)) {
    // Check for unresolved placeholders
    if (content.includes("<PLACEHOLDER>") || content.includes("TODO:")) {
      issues.push(issue("G", "error", {
        message: `File '${filename}' contains unresolved placeholders`,
        explanation: "Generated files must not contain placeholder text.",
        recommendation: "Complete all required fields before generating.",
        affectedFile: filename,
      }));
    }

    // Non-finite numbers must never reach generated files
    if (/\bNaN\b/.test(content) || /\bInfinity\b/.test(content) || /\bundefined\b/.test(content)) {
      issues.push(issue("G", "fatal", {
        message: `File '${filename}' contains non-finite values (NaN/Infinity/undefined)`,
        explanation: "Non-finite numbers are invalid in OpenFOAM dictionaries and indicate missing or invalid input.",
        recommendation: "Fix the corresponding input parameter and regenerate.",
        affectedFile: filename,
      }));
    }

    // Check for balanced braces in .foam-like files
    if (!filename.endsWith(".md") && !filename.endsWith(".py") && !filename.endsWith(".sh")) {
      const openBraces = (content.match(/{/g) ?? []).length;
      const closeBraces = (content.match(/}/g) ?? []).length;
      if (openBraces !== closeBraces) {
        issues.push(issue("G", "error", {
          message: `File '${filename}' has unbalanced braces (${openBraces} open, ${closeBraces} close)`,
          explanation: "OpenFOAM dictionaries require balanced braces.",
          recommendation: "Review the generated file for dictionary structure errors.",
          affectedFile: filename,
        }));
      }
    }
  }

  return issues;
}

/** Main validation entry point. Run all static stages A-F. */
export function validateProject(project: ProjectSpec): ValidationResult {
  const rawIssues: ValidationIssue[] = [
    ...validateInputs(project),
    ...validatePhysics(project),
    ...validateDimensions(project),
    ...validateVersionCapability(project),
    ...validateCrossFile(project),
    ...validateNumerical(project),
  ];
  const allIssues = rawIssues.map((iss, idx) => ({
    ...iss,
    id: `VAL-${iss.stage}-${String(idx + 1).padStart(4, "0")}`,
  }));

  const blockingIssues = allIssues.filter((i) => i.blocked);
  const canGenerate = blockingIssues.length === 0;
  const passedStages = new Set<string>();
  const failedStages = new Set<string>();

  for (const iss of allIssues) {
    if (iss.severity === "fatal" || iss.severity === "error") {
      failedStages.add(iss.stage);
    } else {
      if (!failedStages.has(iss.stage)) passedStages.add(iss.stage);
    }
  }

  const status = canGenerate ? "GENERATED_STATIC_CHECKS_PASSED" : "BLOCKED";

  return {
    canGenerate,
    state: {
      status,
      issues: allIssues,
      lastValidated: new Date().toISOString(),
      passedStages: [...passedStages],
      failedStages: [...failedStages],
    },
  };
}
