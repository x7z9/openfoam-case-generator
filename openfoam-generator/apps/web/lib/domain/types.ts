/**
 * Core domain model for the OpenFOAM Research Project Generator.
 * All types are strictly typed. No `any` allowed.
 * Physics and version information must be explicit — no inference across distributions.
 */

// ─── SOFTWARE PROFILE ────────────────────────────────────────────────────────

export type OpenFOAMFamily =
  | "foundation"
  | "opencfd"
  | "foam_extend"
  | "custom_build";

export type CompatibilityStatus =
  | "verified"
  | "documented_not_runtime_tested"
  | "experimental"
  | "unsupported"
  | "unknown";

export type PostProcessingMode =
  | "runtime_controlDict"
  | "runtime_system_functions"
  | "offline_postProcess"
  | "offline_foamPostProcess"
  | "solver_postProcess"
  | "export_to_vtk"
  | "python_reader"
  | "paraview_batch"
  | "unsupported"
  | "unknown";

export interface DocumentationLink {
  title: string;
  url: string;
  section?: string;
  reviewDate: string;
  releaseVersion: string;
  notes?: string;
}

export interface ChangeNote {
  version: string;
  description: string;
  affectedFeatures: string[];
  migrationRequired: boolean;
}

export interface EvidenceRecord {
  sourceUrl: string;
  sourceType: "official_docs" | "release_notes" | "source_code" | "peer_review" | "community";
  reviewDate: string;
  claim: string;
  notes?: string;
}

export interface PlatformSupport {
  os: "linux" | "macos" | "windows_wsl" | "windows_native" | "container";
  tested: boolean;
  notes?: string;
}

export interface FunctionObjectCapability {
  id: string;
  displayName: string;
  status: CompatibilityStatus;
  modes: PostProcessingMode[];
  requiredFields: string[];
  requiredSolverContext?: boolean;
  requiredLibraries?: string[];
  dictionarySchemaId: string;
  outputSchemaIds: string[];
  knownLimitations: string[];
  evidence: EvidenceRecord[];
}

export interface PostProcessingProfileExtension {
  runtimeConfigurationLocation:
    | "system/controlDict.functions"
    | "system/functions"
    | "version_specific";
  runtimeIncludeSyntax?: string;
  offlineExecutable?: string;
  solverPostProcessSyntax?: string;
  functionObjects: Record<string, FunctionObjectCapability>;
  exportUtilities: Record<string, CompatibilityStatus>;
  pythonInterop: PythonInteropProfile[];
}

export interface PythonInteropProfile {
  readerType: string;
  supportedMeshTypes: string[];
  decomposedCase: boolean;
  cellFieldSupport: boolean;
  pointFieldSupport: boolean;
  lagrangianSupport: boolean;
  limitations: string[];
  tested: boolean;
}

export interface SoftwareProfile {
  id: string; // e.g. "foundation-14", "opencfd-2606"
  family: OpenFOAMFamily;
  version: string;
  releaseDate?: string;
  documentation: DocumentationLink[];
  applications: Record<string, CompatibilityStatus>;
  boundaryConditions: Record<string, CompatibilityStatus>;
  models: Record<string, CompatibilityStatus>;
  utilities: Record<string, CompatibilityStatus>;
  templatePacks: string[];
  platformSupport: PlatformSupport[];
  knownChanges: ChangeNote[];
  lastReviewed: string;
  evidence: EvidenceRecord[];
  postProcessing?: PostProcessingProfileExtension;
}

// ─── DIMENSIONAL SYSTEM ───────────────────────────────────────────────────────

/**
 * SI base dimensions: [M, L, T, Θ, N, I, J]
 * M=mass, L=length, T=time, Θ=temperature, N=amount, I=current, J=luminous intensity
 */
export type SIDimensions = [number, number, number, number, number, number, number];

export interface PhysicalQuantity {
  value: number;
  unit: string;
  dimension: SIDimensions;
  siValue: number; // canonical SI value after conversion
}

// ─── PARAMETER SYSTEM ────────────────────────────────────────────────────────

export type ParameterStatus =
  | "user_supplied"
  | "derived"
  | "template_default"
  | "requires_review";

export type ParameterRole =
  | "required"
  | "derived"
  | "defaulted"
  | "optional"
  | "conditional"
  | "expert_only";

export interface DependencyRule {
  parameterId: string;
  condition: "enabled" | "disabled" | "equals" | "greater_than" | "less_than";
  value?: unknown;
}

export interface ValidationRule {
  ruleId: string;
  description: string;
  check: "range" | "positive" | "non_zero" | "unit_dimension" | "allowed_values" | "custom";
  min?: number;
  max?: number;
  allowedValues?: unknown[];
  errorMessage: string;
  severity: "fatal" | "error" | "warning" | "info";
}

export interface EngineeringParameter<T = unknown> {
  id: string;
  label: string;
  description: string;
  value: T;
  unit?: string;
  canonicalSIValue?: number;
  dimension?: SIDimensions;
  status: ParameterStatus;
  role: ParameterRole;
  required: boolean;
  min?: number;
  max?: number;
  allowedValues?: T[];
  dependsOn?: DependencyRule[];
  validationRules: ValidationRule[];
  derivation?: {
    equationId: string;
    inputs: string[];
    explanation: string;
  };
  defaultEvidence?: {
    sourceUrl: string;
    templateId: string;
    rationale: string;
  };
}

// ─── PROJECT TYPES ────────────────────────────────────────────────────────────

export type ProjectFamily = "cfd" | "fea" | "fsi" | "cht" | "scientific_ml";

export type SolverSteadiness = "steady" | "transient";

export type SolverDimension = "2d" | "2d_axisymmetric" | "3d";

export type CoordinateSystem = "cartesian" | "cylindrical" | "spherical";

export type TurbulenceApproach = "laminar" | "rans" | "les" | "des" | "hybrid";

export type PhysicsType =
  | "incompressible"
  | "compressible"
  | "multiphase_vof"
  | "multiphase_euler"
  | "heat_transfer"
  | "conjugate_heat_transfer"
  | "reacting"
  | "porous_media"
  | "rotating_machinery"
  | "free_surface";

// ─── BOUNDARY CONDITIONS ──────────────────────────────────────────────────────

export interface BoundaryPatch {
  name: string;
  type: string; // openFOAM patch type (wall, patch, symmetry, etc.)
  geometryRole: "inlet" | "outlet" | "wall" | "symmetry" | "periodic" | "interface" | "other";
  conditions: Record<string, PatchFieldCondition>;
}

export interface PatchFieldCondition {
  field: string;
  type: string; // openFOAM BC class name (e.g. fixedValue, zeroGradient)
  value?: unknown;
  unit?: string;
  dimension?: SIDimensions;
  extraEntries?: Record<string, unknown>;
}

// ─── MATERIAL / FLUID PROPERTIES ─────────────────────────────────────────────

export interface FluidProperties {
  name: string;
  density?: EngineeringParameter<number>;        // kg/m³
  dynamicViscosity?: EngineeringParameter<number>; // Pa·s
  kinematicViscosity?: EngineeringParameter<number>; // m²/s
  thermalConductivity?: EngineeringParameter<number>; // W/(m·K)
  specificHeatCp?: EngineeringParameter<number>; // J/(kg·K)
  thermalExpansion?: EngineeringParameter<number>; // 1/K
  referenceTemperature?: EngineeringParameter<number>; // K
  referencePressure?: EngineeringParameter<number>; // Pa
  compressible: boolean;
}

export interface SolidProperties {
  name: string;
  density: EngineeringParameter<number>;         // kg/m³
  youngsModulus?: EngineeringParameter<number>;  // Pa
  poissonsRatio?: EngineeringParameter<number>;  // dimensionless
  thermalConductivity?: EngineeringParameter<number>; // W/(m·K)
  specificHeatCp?: EngineeringParameter<number>; // J/(kg·K)
  thermalExpansion?: EngineeringParameter<number>; // 1/K
}

// ─── MESH STRATEGY ────────────────────────────────────────────────────────────

export type MeshGenerator =
  | "blockMesh"
  | "snappyHexMesh"
  | "imported_openfoam"
  | "imported_vtk"
  | "calculix_gmsh"
  | "elmer_gmsh";

export interface MeshStrategy {
  generator: MeshGenerator;
  cellCount?: number;
  maxNonOrthogonality?: number;
  maxSkewness?: number;
  boundaryLayerLayers?: number;
  boundaryLayerExpansionRatio?: number;
  firstCellHeight?: number;
  yPlusTarget?: number;
  refinementRegions?: string[];
}

// ─── NUMERICAL CONTROLS ───────────────────────────────────────────────────────

export interface NumericalControls {
  deltaT?: EngineeringParameter<number>;
  endTime?: EngineeringParameter<number>;
  writeInterval?: EngineeringParameter<number>;
  maxCo?: number;
  adjustTimeStep?: boolean;
  nOuterCorrectors?: number; // PIMPLE loops
  nCorrectors?: number;      // PISO correctors
  nNonOrthogonalCorrectors?: number;
  relaxationFactors?: Record<string, number>;
  residualControl?: Record<string, number>;
  linearSolvers?: Record<string, LinearSolverConfig>;
}

export interface LinearSolverConfig {
  solver: string;
  preconditioner?: string;
  smoother?: string;
  tolerance: number;
  relTol: number;
  nSweeps?: number;
}

// ─── PROJECT SPECIFICATION ────────────────────────────────────────────────────

export interface ProjectIdentity {
  id: string;
  name: string;
  researchTitle: string;
  objective: string;
  authors: string[];
  institution?: string;
  caseId: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  templateId: string;
  templateRevision: string;
}

export interface ProjectSpec {
  identity: ProjectIdentity;
  family: ProjectFamily;
  softwareProfileId: string;
  physics: {
    steadiness: SolverSteadiness;
    dimension: SolverDimension;
    coordinateSystem: CoordinateSystem;
    physicsTypes: PhysicsType[];
    turbulenceApproach?: TurbulenceApproach;
    turbulenceModel?: string;
  };
  geometry: {
    type: "canonical" | "parametric" | "user_supplied";
    templateGeometryId?: string;
    parameters?: Record<string, EngineeringParameter<number>>;
    uploadedFile?: string; // filename only, not path
    units: "m" | "mm" | "cm" | "inch";
    scaleFactor: number;
  };
  materials: {
    fluids: FluidProperties[];
    solids: SolidProperties[];
  };
  boundaries: BoundaryPatch[];
  meshStrategy: MeshStrategy;
  numerics: NumericalControls;
  computation: {
    parallel: boolean;
    nCores?: number;
    decompositionMethod?: "scotch" | "simple" | "hierarchical";
    scheduler?: "slurm" | "pbs" | "none";
  };
  outputs: {
    writeFields: string[];
    functionObjects: string[];
    probeLocations?: Array<[number, number, number]>;
  };
  validationState: ValidationState;
  generationTimestamp?: string;
}

// ─── VALIDATION ───────────────────────────────────────────────────────────────

export type ValidationSeverity = "fatal" | "error" | "warning" | "info";

export type ProjectStatus =
  | "BLOCKED"
  | "GENERATED_STATIC_CHECKS_PASSED"
  | "READY_FOR_LOCAL_SMOKE_TEST"
  | "SOLVER_SMOKE_TEST_PASSED"
  | "NUMERICALLY_CONVERGED"
  | "VERIFIED_AGAINST_REFERENCE";

export interface ValidationIssue {
  id: string;
  stage: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";
  severity: ValidationSeverity;
  affectedParameter?: string;
  affectedFile?: string;
  message: string;
  explanation: string;
  recommendation: string;
  blocked: boolean;
  evidenceUrl?: string;
}

export interface ValidationState {
  status: ProjectStatus;
  issues: ValidationIssue[];
  lastValidated: string;
  passedStages: string[];
  failedStages: string[];
}

// ─── ML / POST-PROCESSING ────────────────────────────────────────────────────

export type ModelFamily =
  | "baseline"
  | "classical_ml"
  | "deep_learning_tabular"
  | "time_series"
  | "spatial_cnn"
  | "graph_neural_network"
  | "physics_informed"
  | "reduced_order"
  | "uncertainty_sensitivity"
  | "classification_anomaly";

export type ModelRole = "baseline" | "recommended" | "advanced" | "not_recommended";

export interface ModelRecommendationContext {
  projectFamily: ProjectFamily;
  solverProfileId: string;
  physicsModels: string[];
  outputFields: string[];
  outputModality: string[];
  meshType: "structured" | "unstructured" | "hybrid" | "point-sampled" | "unknown";
  meshMoves: boolean;
  independentCaseCount?: number;
  snapshotCount?: number;
  timeSeriesCount?: number;
  temporalSampling: "uniform" | "nonuniform" | "steady" | "unknown";
  geometryVaries: boolean;
  parameterSweepAvailable: boolean;
  compute: {
    cpuCores?: number;
    ramGb?: number;
    gpuAvailable?: boolean;
    gpuMemoryGb?: number;
  };
  researchGoal: string[];
  physicsConstraints: string[];
}

export interface ModelRecommendation {
  modelId: string;
  role: ModelRole;
  score: number;
  reasons: string[];
  prerequisites: string[];
  cautions: string[];
  expectedDataShape: string;
  generatedTemplateId?: string;
  evidence: string[];
}
