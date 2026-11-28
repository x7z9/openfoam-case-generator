/**
 * Multi-stage validation engine.
 * Stages A-G run statically before ZIP generation.
 * Stage H is optional local execution (not run in browser).
 */

import type { ProjectSpec, ValidationIssue, ValidationState } from "@/lib/domain/types";
import { DIMENSIONS, dimensionsEqual, getUnitDimension } from "@/lib/dimensions/engine";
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
  const blocked = severity === "fatal";
  return {
    id: `VAL-${stage}-${String(seq).padStart(4, "0")}`,
    stage,
    severity,
    blocked,
    ...params,
  };
}

/** Stage A: Input validation */
function validateInputs(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!project.identity.name || project.identity.name.trim().length === 0) {
    issues.push(issue("A", "fatal", {
      message: "Project name is required",
      explanation: "A project name is required to generate a unique project slug and README.",
      recommendation: "Enter a descriptive project name.",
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

  // Check boundaries
  if (project.boundaries.length === 0) {
    issues.push(issue("A", "error", {
      message: "No boundary conditions defined",
      explanation: "Boundary conditions are required to make the problem well-posed.",
      recommendation: "Define at least inlet, outlet, and wall boundary conditions.",
      affectedParameter: "boundaries",
    }));
  }

  return issues;
}

/** Stage B: Physics validation */
function validatePhysics(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (const fluid of project.materials.fluids) {
    if (fluid.density?.value !== undefined && fluid.density.value <= 0) {
      issues.push(issue("B", "fatal", {
        message: `Fluid '${fluid.name}': density must be positive`,
        explanation: "Physical density must be strictly positive for all standard fluid models.",
        recommendation: "Enter a positive density value in kg/m³.",
        affectedParameter: `materials.fluids.${fluid.name}.density`,
      }));
    }

    if (fluid.dynamicViscosity?.value !== undefined && fluid.dynamicViscosity.value <= 0) {
      issues.push(issue("B", "fatal", {
        message: `Fluid '${fluid.name}': dynamic viscosity must be positive`,
        explanation: "Physical viscosity must be strictly positive for Newtonian fluid models.",
        recommendation: "Enter a positive dynamic viscosity value in Pa·s.",
        affectedParameter: `materials.fluids.${fluid.name}.dynamicViscosity`,
      }));
    }
  }

  for (const solid of project.materials.solids) {
    if (solid.poissonsRatio?.value !== undefined) {
      const nu = solid.poissonsRatio.value;
      if (nu <= -1 || nu >= 0.5) {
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

  if (project.family === "cfd" && outlets.length === 0 && project.geometry.templateGeometryId !== "lid-driven-cavity") {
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

  for (const fluid of project.materials.fluids) {
    if (fluid.density?.unit) {
      const dim = getUnitDimension(fluid.density.unit);
      if (dim && !dimensionsEqual(dim, DIMENSIONS.DENSITY)) {
        issues.push(issue("C", "fatal", {
          message: `Fluid '${fluid.name}': density unit '${fluid.density.unit}' does not have density dimensions [M L⁻³]`,
          explanation: "The unit specified for density has incompatible SI dimensions.",
          recommendation: "Use kg/m³ or another valid density unit.",
          affectedParameter: `materials.fluids.${fluid.name}.density.unit`,
        }));
      }
    }

    if (fluid.dynamicViscosity?.unit) {
      const dim = getUnitDimension(fluid.dynamicViscosity.unit);
      if (dim && !dimensionsEqual(dim, DIMENSIONS.DYNAMIC_VISCOSITY)) {
        issues.push(issue("C", "fatal", {
          message: `Fluid '${fluid.name}': viscosity unit '${fluid.dynamicViscosity.unit}' has wrong dimensions`,
          explanation: "Dynamic viscosity must have dimensions [M L⁻¹ T⁻¹].",
          recommendation: "Use Pa·s, mPa·s, or cP.",
          affectedParameter: `materials.fluids.${fluid.name}.dynamicViscosity.unit`,
        }));
      }
    }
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
  for (const foId of project.outputs.functionObjects) {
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
  if (project.computation.parallel) {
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

  // Check boundary patch names are unique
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

  return issues;
}

/** Stage F: Numerical readiness checks */
function validateNumerical(project: ProjectSpec): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (project.physics.steadiness === "transient") {
    if (!project.numerics.deltaT?.value) {
      issues.push(issue("F", "warning", {
        message: "Time step (deltaT) not specified for transient simulation",
        explanation: "Transient simulations require a time step. Without it, stability and accuracy cannot be estimated.",
        recommendation: "Specify deltaT based on target Courant number and flow timescales.",
        affectedParameter: "numerics.deltaT",
      }));
    }

    if (!project.numerics.endTime?.value) {
      issues.push(issue("F", "warning", {
        message: "End time not specified for transient simulation",
        explanation: "Without end time, the simulation duration is indeterminate.",
        recommendation: "Specify endTime covering at least several flow-through times.",
        affectedParameter: "numerics.endTime",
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

  const fatalIssues = allIssues.filter((i) => i.blocked);
  const canGenerate = fatalIssues.length === 0;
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
