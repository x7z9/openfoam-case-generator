/**
 * Software compatibility registry.
 * Each profile is backed by official documentation evidence.
 * DO NOT add capabilities without evidence records.
 */

import type { CompatibilityStatus, SoftwareProfile } from "@/lib/domain/types";

export const FOUNDATION_14: SoftwareProfile = {
  id: "foundation-14",
  family: "foundation",
  version: "14",
  releaseDate: "2024-07-01",
  lastReviewed: "2026-11-28",
  documentation: [
    {
      title: "OpenFOAM Foundation v14 Release Notes",
      url: "https://openfoam.org/version/14/",
      reviewDate: "2026-11-28",
      releaseVersion: "14",
    },
    {
      title: "OpenFOAM Foundation v14 User Guide",
      url: "https://doc.cfd.direct/openfoam/user-guide-v14/",
      reviewDate: "2026-11-28",
      releaseVersion: "14",
    },
    {
      title: "Foundation v14 Post-Processing CLI",
      url: "https://doc.cfd.direct/openfoam/user-guide-v14/post-processing-cli",
      section: "Post-processing CLI",
      reviewDate: "2026-11-28",
      releaseVersion: "14",
    },
    {
      title: "Foundation v14 foamPostProcess API",
      url: "https://cpp.openfoam.org/v14/foamPostProcess_8C.html",
      reviewDate: "2026-11-28",
      releaseVersion: "14",
    },
    {
      title: "Foundation v14 controlDict",
      url: "https://doc.cfd.direct/openfoam/user-guide-v14/controldict",
      reviewDate: "2026-11-28",
      releaseVersion: "14",
    },
  ],
  applications: {
    foamRun: "verified",
    // Module-based solvers via foamRun
    "foamRun:incompressibleFluid": "documented_not_runtime_tested",
    "foamRun:compressibleFluid": "documented_not_runtime_tested",
    "foamRun:multiphaseEuler": "documented_not_runtime_tested",
    "foamRun:VoF": "documented_not_runtime_tested",
    "foamRun:solid": "documented_not_runtime_tested",
    // Legacy solvers — check v14 availability before using
    icoFoam: "documented_not_runtime_tested",
    simpleFoam: "documented_not_runtime_tested",
    pimpleFoam: "documented_not_runtime_tested",
    pisoFoam: "documented_not_runtime_tested",
    rhoSimpleFoam: "documented_not_runtime_tested",
    rhoPimpleFoam: "documented_not_runtime_tested",
    interFoam: "documented_not_runtime_tested",
    buoyantSimpleFoam: "documented_not_runtime_tested",
    buoyantPimpleFoam: "documented_not_runtime_tested",
    chtMultiRegionFoam: "documented_not_runtime_tested",
  },
  boundaryConditions: {
    fixedValue: "documented_not_runtime_tested",
    zeroGradient: "documented_not_runtime_tested",
    noSlip: "documented_not_runtime_tested",
    slip: "documented_not_runtime_tested",
    symmetry: "documented_not_runtime_tested",
    symmetryPlane: "documented_not_runtime_tested",
    empty: "documented_not_runtime_tested",
    cyclic: "documented_not_runtime_tested",
    inletOutlet: "documented_not_runtime_tested",
    pressureInletOutletVelocity: "documented_not_runtime_tested",
    fixedFluxPressure: "documented_not_runtime_tested",
    totalPressure: "documented_not_runtime_tested",
    turbulentIntensityKineticEnergyInlet: "documented_not_runtime_tested",
    kqRWallFunction: "documented_not_runtime_tested",
    epsilonWallFunction: "documented_not_runtime_tested",
    omegaWallFunction: "documented_not_runtime_tested",
    nutkWallFunction: "documented_not_runtime_tested",
    nutLowReWallFunction: "documented_not_runtime_tested",
  },
  models: {
    "laminar": "documented_not_runtime_tested",
    "kEpsilon": "documented_not_runtime_tested",
    "kOmegaSST": "documented_not_runtime_tested",
    "realizableKE": "documented_not_runtime_tested",
    "SmagorinskyLES": "documented_not_runtime_tested",
    "WALE": "documented_not_runtime_tested",
  },
  utilities: {
    foamPostProcess: "documented_not_runtime_tested",
    blockMesh: "documented_not_runtime_tested",
    snappyHexMesh: "documented_not_runtime_tested",
    checkMesh: "documented_not_runtime_tested",
    decomposePar: "documented_not_runtime_tested",
    reconstructPar: "documented_not_runtime_tested",
    foamToVTK: "documented_not_runtime_tested",
    // Note: Foundation v14 uses foamPostProcess, NOT postProcess
    postProcess: "unknown",
  },
  templatePacks: ["foundation-14-canonical"],
  platformSupport: [
    { os: "linux", tested: true, notes: "Primary supported platform" },
    { os: "macos", tested: false, notes: "May work via Homebrew or Docker" },
    { os: "windows_wsl", tested: false, notes: "May work via WSL2" },
    { os: "container", tested: false, notes: "Official Docker images available" },
  ],
  knownChanges: [
    {
      version: "14",
      description: "Preferred post-processing via foamPostProcess and system/functions file. Before v12, functions sub-dictionary in controlDict was common.",
      affectedFeatures: ["postProcessing", "controlDict", "functionObjects"],
      migrationRequired: true,
    },
    {
      version: "14",
      description: "Modular solver approach via foamRun with named physics modules instead of monolithic solvers.",
      affectedFeatures: ["solver", "applications"],
      migrationRequired: true,
    },
  ],
  evidence: [
    {
      sourceUrl: "https://doc.cfd.direct/openfoam/user-guide-v14/post-processing-cli",
      sourceType: "official_docs",
      reviewDate: "2026-11-28",
      claim: "Foundation v14 uses foamPostProcess. Before v12, functions sub-dictionary in controlDict was common.",
    },
    {
      sourceUrl: "https://openfoam.org/version/14/",
      sourceType: "release_notes",
      reviewDate: "2026-11-28",
      claim: "foamRun with module-based physics (incompressibleFluid, etc.) is the v14 approach.",
    },
  ],
  postProcessing: {
    runtimeConfigurationLocation: "system/functions",
    runtimeIncludeSyntax: "#includeFunc",
    offlineExecutable: "foamPostProcess",
    functionObjects: {
      residuals: {
        id: "residuals",
        displayName: "Solver Residuals",
        status: "documented_not_runtime_tested",
        modes: ["runtime_system_functions", "offline_foamPostProcess"],
        requiredFields: [],
        dictionarySchemaId: "residuals-foundation-14",
        outputSchemaIds: ["residuals-dat"],
        knownLimitations: [],
        evidence: [{
          sourceUrl: "https://doc.cfd.direct/openfoam/user-guide-v14/postprocessing",
          sourceType: "official_docs",
          reviewDate: "2026-11-28",
          claim: "residuals function object supported in Foundation v14",
        }],
      },
      forces: {
        id: "forces",
        displayName: "Force and Moment Calculation",
        status: "documented_not_runtime_tested",
        modes: ["runtime_system_functions", "offline_foamPostProcess"],
        requiredFields: ["U", "p"],
        requiredSolverContext: false,
        dictionarySchemaId: "forces-foundation-14",
        outputSchemaIds: ["forces-dat"],
        knownLimitations: [
          "Requires correct patch names for wall surfaces",
          "Reference quantities must be physically correct for meaningful coefficients",
          "Incompressible kinematic pressure p requires rhoInf specification",
        ],
        evidence: [{
          sourceUrl: "https://doc.cfd.direct/openfoam/user-guide-v14/postprocessing",
          sourceType: "official_docs",
          reviewDate: "2026-11-28",
          claim: "forces function object available in Foundation v14",
        }],
      },
      probes: {
        id: "probes",
        displayName: "Point Probe Sampling",
        status: "documented_not_runtime_tested",
        modes: ["runtime_system_functions", "offline_foamPostProcess"],
        requiredFields: [],
        dictionarySchemaId: "probes-foundation-14",
        outputSchemaIds: ["probes-dat"],
        knownLimitations: [
          "Probe points must be inside or on the mesh domain",
          "Points outside domain produce no output or error depending on version",
        ],
        evidence: [{
          sourceUrl: "https://doc.cfd.direct/openfoam/user-guide-v14/postprocessing",
          sourceType: "official_docs",
          reviewDate: "2026-11-28",
          claim: "probes function object available in Foundation v14",
        }],
      },
    },
    exportUtilities: {
      foamToVTK: "documented_not_runtime_tested",
    },
    pythonInterop: [],
  },
};

export const OPENCFD_2606: SoftwareProfile = {
  id: "opencfd-2606",
  family: "opencfd",
  version: "v2606",
  releaseDate: "2026-06-01",
  lastReviewed: "2026-11-28",
  documentation: [
    {
      title: "OpenCFD v2606 Documentation",
      url: "https://doc.openfoam.com/2606/",
      reviewDate: "2026-11-28",
      releaseVersion: "v2606",
    },
    {
      title: "OpenCFD v2606 postProcess utility",
      url: "https://doc.openfoam.com/2606/tools/post-processing/utilities/postProcess/",
      section: "postProcess",
      reviewDate: "2026-11-28",
      releaseVersion: "v2606",
    },
    {
      title: "OpenCFD v2606 Function Objects",
      url: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/",
      reviewDate: "2026-11-28",
      releaseVersion: "v2606",
    },
    {
      title: "OpenCFD v2606 forceCoeffs",
      url: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/forces/forceCoeffs/",
      reviewDate: "2026-11-28",
      releaseVersion: "v2606",
    },
    {
      title: "OpenCFD v2606 probes",
      url: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/sampling/probes/",
      reviewDate: "2026-11-28",
      releaseVersion: "v2606",
    },
    {
      title: "OpenCFD v2606 fieldAverage",
      url: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/field/fieldAverage/",
      reviewDate: "2026-11-28",
      releaseVersion: "v2606",
    },
    {
      title: "OpenCFD v2606 snappyHexMesh",
      url: "https://doc.openfoam.com/2606/tools/pre-processing/mesh/generation/snappyhexmesh/",
      reviewDate: "2026-11-28",
      releaseVersion: "v2606",
    },
    {
      title: "OpenCFD Release History",
      url: "https://www.openfoam.com/download/release-history",
      reviewDate: "2026-11-28",
      releaseVersion: "v2606",
    },
  ],
  applications: {
    simpleFoam: "documented_not_runtime_tested",
    pimpleFoam: "documented_not_runtime_tested",
    pisoFoam: "documented_not_runtime_tested",
    icoFoam: "documented_not_runtime_tested",
    rhoSimpleFoam: "documented_not_runtime_tested",
    rhoPimpleFoam: "documented_not_runtime_tested",
    interFoam: "documented_not_runtime_tested",
    interIsoFoam: "documented_not_runtime_tested",
    buoyantSimpleFoam: "documented_not_runtime_tested",
    buoyantPimpleFoam: "documented_not_runtime_tested",
    chtMultiRegionFoam: "documented_not_runtime_tested",
    SRFSimpleFoam: "documented_not_runtime_tested",
    twoPhaseEulerFoam: "documented_not_runtime_tested",
    reactingFoam: "documented_not_runtime_tested",
  },
  boundaryConditions: {
    fixedValue: "documented_not_runtime_tested",
    zeroGradient: "documented_not_runtime_tested",
    noSlip: "documented_not_runtime_tested",
    slip: "documented_not_runtime_tested",
    symmetry: "documented_not_runtime_tested",
    symmetryPlane: "documented_not_runtime_tested",
    empty: "documented_not_runtime_tested",
    cyclic: "documented_not_runtime_tested",
    cyclicAMI: "documented_not_runtime_tested",
    inletOutlet: "documented_not_runtime_tested",
    pressureInletOutletVelocity: "documented_not_runtime_tested",
    fixedFluxPressure: "documented_not_runtime_tested",
    totalPressure: "documented_not_runtime_tested",
    turbulentIntensityKineticEnergyInlet: "documented_not_runtime_tested",
    turbulentMixingLengthDissipationRateInlet: "documented_not_runtime_tested",
    kqRWallFunction: "documented_not_runtime_tested",
    epsilonWallFunction: "documented_not_runtime_tested",
    omegaWallFunction: "documented_not_runtime_tested",
    nutkWallFunction: "documented_not_runtime_tested",
    nutLowReWallFunction: "documented_not_runtime_tested",
    fixedGradient: "documented_not_runtime_tested",
    calculated: "documented_not_runtime_tested",
    codedFixedValue: "documented_not_runtime_tested",
  },
  models: {
    laminar: "documented_not_runtime_tested",
    kEpsilon: "documented_not_runtime_tested",
    kOmegaSST: "documented_not_runtime_tested",
    realizableKE: "documented_not_runtime_tested",
    RNGkEpsilon: "documented_not_runtime_tested",
    kOmega: "documented_not_runtime_tested",
    SpalartAllmaras: "documented_not_runtime_tested",
    SmagorinskyLES: "documented_not_runtime_tested",
    WALE: "documented_not_runtime_tested",
    dynamicKEqn: "documented_not_runtime_tested",
    SpalartAllmarasDES: "documented_not_runtime_tested",
  },
  utilities: {
    postProcess: "documented_not_runtime_tested",
    blockMesh: "documented_not_runtime_tested",
    snappyHexMesh: "documented_not_runtime_tested",
    checkMesh: "documented_not_runtime_tested",
    decomposePar: "documented_not_runtime_tested",
    reconstructPar: "documented_not_runtime_tested",
    foamToVTK: "documented_not_runtime_tested",
    surfaceFeatureExtract: "documented_not_runtime_tested",
    // Note: OpenCFD uses postProcess, NOT foamPostProcess
    foamPostProcess: "unknown",
  },
  templatePacks: ["opencfd-2606-canonical"],
  platformSupport: [
    { os: "linux", tested: true, notes: "Primary supported platform" },
    { os: "macos", tested: false, notes: "May work via Docker" },
    { os: "windows_wsl", tested: false, notes: "May work via WSL2" },
    { os: "container", tested: false, notes: "Official Docker images available" },
  ],
  knownChanges: [],
  evidence: [
    {
      sourceUrl: "https://doc.openfoam.com/2606/tools/post-processing/utilities/postProcess/",
      sourceType: "official_docs",
      reviewDate: "2026-11-28",
      claim: "OpenCFD v2606 uses postProcess utility. Functions defined in system/controlDict functions sub-dictionary.",
    },
    {
      sourceUrl: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/field/fieldAverage/",
      sourceType: "official_docs",
      reviewDate: "2026-11-28",
      claim: "fieldAverage offline postProcess usage is unavailable in OpenCFD v2606 — runtime only.",
    },
  ],
  postProcessing: {
    runtimeConfigurationLocation: "system/controlDict.functions",
    offlineExecutable: "postProcess",
    functionObjects: {
      residuals: {
        id: "residuals",
        displayName: "Solver Residuals",
        status: "documented_not_runtime_tested",
        modes: ["runtime_controlDict", "offline_postProcess"],
        requiredFields: [],
        dictionarySchemaId: "residuals-opencfd-2606",
        outputSchemaIds: ["residuals-dat"],
        knownLimitations: [],
        evidence: [{
          sourceUrl: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/",
          sourceType: "official_docs",
          reviewDate: "2026-11-28",
          claim: "residuals function object in OpenCFD v2606",
        }],
      },
      forces: {
        id: "forces",
        displayName: "Force Calculation",
        status: "documented_not_runtime_tested",
        modes: ["runtime_controlDict", "offline_postProcess"],
        requiredFields: ["U", "p"],
        dictionarySchemaId: "forces-opencfd-2606",
        outputSchemaIds: ["forces-dat"],
        knownLimitations: [
          "Requires correct wall patch names",
          "Kinematic vs physical pressure must be handled correctly",
        ],
        evidence: [{
          sourceUrl: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/forces/forces/",
          sourceType: "official_docs",
          reviewDate: "2026-11-28",
          claim: "forces function object documented in OpenCFD v2606",
        }],
      },
      forceCoeffs: {
        id: "forceCoeffs",
        displayName: "Aerodynamic Force Coefficients",
        status: "documented_not_runtime_tested",
        modes: ["runtime_controlDict", "offline_postProcess"],
        requiredFields: ["U", "p"],
        requiredSolverContext: false,
        dictionarySchemaId: "forceCoeffs-opencfd-2606",
        outputSchemaIds: ["forceCoeffs-dat"],
        knownLimitations: [
          "Reference area, length, velocity, and density must be physically meaningful",
          "Lift/drag directions must match flow orientation",
        ],
        evidence: [{
          sourceUrl: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/forces/forceCoeffs/",
          sourceType: "official_docs",
          reviewDate: "2026-11-28",
          claim: "forceCoeffs function object documented in OpenCFD v2606",
        }],
      },
      probes: {
        id: "probes",
        displayName: "Point Probe Sampling",
        status: "documented_not_runtime_tested",
        modes: ["runtime_controlDict", "offline_postProcess"],
        requiredFields: [],
        dictionarySchemaId: "probes-opencfd-2606",
        outputSchemaIds: ["probes-dat"],
        knownLimitations: [
          "Points must lie within the mesh domain",
        ],
        evidence: [{
          sourceUrl: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/sampling/probes/",
          sourceType: "official_docs",
          reviewDate: "2026-11-28",
          claim: "probes function object documented in OpenCFD v2606",
        }],
      },
      fieldAverage: {
        id: "fieldAverage",
        displayName: "Time-Averaged Fields",
        status: "documented_not_runtime_tested",
        modes: ["runtime_controlDict"],  // NOT offline — documented limitation
        requiredFields: [],
        requiredSolverContext: true,
        dictionarySchemaId: "fieldAverage-opencfd-2606",
        outputSchemaIds: ["fieldAverage-fields"],
        knownLimitations: [
          "CRITICAL: fieldAverage offline postProcess usage is UNAVAILABLE in OpenCFD v2606.",
          "Must be run as runtime function object during solver execution.",
          "Cannot be post-processed offline after the fact.",
        ],
        evidence: [{
          sourceUrl: "https://doc.openfoam.com/2606/tools/post-processing/function-objects/field/fieldAverage/",
          sourceType: "official_docs",
          reviewDate: "2026-11-28",
          claim: "fieldAverage offline postProcess unavailable in OpenCFD v2606",
        }],
      },
    },
    exportUtilities: {
      foamToVTK: "documented_not_runtime_tested",
      surfaceFeatureExtract: "documented_not_runtime_tested",
    },
    pythonInterop: [],
  },
};

/** All registered software profiles */
export const SOFTWARE_PROFILES: Record<string, SoftwareProfile> = {
  "foundation-14": FOUNDATION_14,
  "opencfd-2606": OPENCFD_2606,
};

export function getProfile(id: string): SoftwareProfile | null {
  return SOFTWARE_PROFILES[id] ?? null;
}

export function getProfilesByFamily(family: string): SoftwareProfile[] {
  return Object.values(SOFTWARE_PROFILES).filter((p) => p.family === family);
}

export function checkCapability(
  profileId: string,
  capabilityType: "applications" | "boundaryConditions" | "models" | "utilities",
  capabilityName: string
): CompatibilityStatus {
  const profile = getProfile(profileId);
  if (!profile) return "unknown";
  return (profile[capabilityType] as Record<string, CompatibilityStatus>)[capabilityName] ?? "unknown";
}
