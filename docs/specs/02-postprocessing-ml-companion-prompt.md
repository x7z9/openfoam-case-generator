# COMPANION MASTER PROMPT

## Automated OpenFOAM Post-Processing, Scientific Data Engineering, and ML/DL Research Workbench

**Companion to:** `OpenFOAM_Research_Project_Generator_Master_Build_Prompt.md`  
**Purpose:** Extend the OpenFOAM Research Project Generator with automated in-solver instrumentation, offline post-processing, research data preparation, and deterministic ML/DL model recommendation and execution packages.  
**Target users:** Master's students, PhD researchers, postdoctoral researchers, CFD/FEA/FSI engineers, scientific-computing teams, and national research laboratories.  
**Execution philosophy:** The website itself uses structured rules and algorithms only. It does not call generative AI or LLM services. Generated research workflows may use conventional, explicitly selected scientific Python and ML/DL libraries.  
**Primary deliverable:** A complete, version-pinned project ZIP containing OpenFOAM function-object configuration, post-processing scripts, datasets/schema, model implementations, model evaluation, plots, documentation, and reproducible run commands.

---

# 0. INTEGRATION INSTRUCTION — READ THE PARENT PROMPT FIRST

You are extending the application specified in `OpenFOAM_Research_Project_Generator_Master_Build_Prompt.md`. Treat that parent prompt as the governing specification for project generation, version compatibility, engineering validation, ZIP safety, privacy, visual design, and release quality.

Do not replace or weaken the parent requirements. Integrate this extension into the same typed project model, compatibility registry, versioned template system, parameter engine, validation engine, and ZIP compiler.

The application must remain a deterministic engineering tool. Do not add an AI assistant, LLM API, generative-AI recommendation service, telemetry, hidden upload, mandatory account, paid API dependency, or remote execution service.

The extension has four connected subsystems:

1. **OpenFOAM measurement and instrumentation generator** — selects and writes the correct function-object configuration for the exact OpenFOAM family and version.
2. **Automated post-processing engine** — executes supported OpenFOAM post-processing commands and generated Python/ParaView workflows, then validates the resulting data.
3. **Scientific data engineering layer** — converts solver outputs into documented, physically meaningful, ML-ready datasets without losing mesh, time, unit, region, or provenance information.
4. **ML/DL model catalogue and execution workbench** — recommends suitable algorithms using transparent rules, creates runnable model packages, supports automatic and manual model selection, and compares results against physical and statistical baselines.

The system must not claim that every generated script will run on every user's machine. It must check installed executables, Python environment, library versions, input files, mesh topology, field availability, and model prerequisites, and report exactly what has or has not been tested.

# 1. NON-NEGOTIABLE ENGINEERING RULES

1. **Version before syntax.** Never generate a `controlDict`, `functions` file, function-object library entry, post-processing command, or solver invocation until the OpenFOAM family and exact version have been resolved.
2. **Runtime instrumentation and offline post-processing are different modes.** A function object may be supported at run time but not by the standalone post-processing utility, or may need solver context. The capability registry must distinguish these cases.
3. **Do not blindly put every function object in `controlDict`.** OpenFOAM Foundation v14 documents a preferred separate `system/functions` workflow using `#includeFunc`; older Foundation releases used a `functions` sub-dictionary in `system/controlDict`. OpenCFD releases document the `functions` sub-dictionary in `controlDict`. The selected profile decides the correct location and syntax.
4. **Do not assume identical syntax across distributions.** Entries such as `libs`, `functionObjectLibs`, include directives, command names, library names, and function-object availability must come from the exact version template pack.
5. **No fabricated numerical data.** Never invent solver fields, time directories, mesh coordinates, probe outputs, convergence history, training samples, validation scores, or experimental measurements.
6. **Physics-aware feature engineering.** Every calculated quantity must identify its formula, dimensions, sign convention, coordinate system, reference values, averaging interval, and source fields.
7. **No ML leakage.** Do not split correlated CFD/FEA/FSI data randomly when that causes temporal, spatial, geometry, parameter-family, or case leakage. Use grouped, blocked, chronological, or leave-one-geometry/parameter-family-out validation as appropriate.
8. **Baselines before deep learning.** Every ML task must compare against a physically meaningful baseline and a simple statistical/ML baseline before accepting an advanced architecture.
9. **No universal best architecture.** Choose models based on data shape, sample count, mesh topology, physical constraints, output type, temporal structure, and research objective. Explain rejected models as well as recommended ones.
10. **Numerical validity remains primary.** ML must not conceal a divergent CFD run, invalid mesh, non-conservative field, incorrect boundary condition, or physically impossible prediction.
11. **Reproducible training.** Record seeds, data hashes, software versions, preprocessing, split IDs, hyperparameters, checkpoint hashes, metrics, and hardware details where available.
12. **Human control.** Automatic suggestions may prepare a default workflow, but users must review assumptions, data splits, target quantities, and physical constraints before training or launching expensive parameter sweeps.

# 2. SOFTWARE VERSION AND CAPABILITY REGISTRY EXTENSION

Extend the parent `SoftwareProfile` / compatibility registry with explicit post-processing support. Do not create a second conflicting version registry.

Example typed structure (adapt it to the parent application's actual domain model):

```ts
type PostProcessingMode =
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

interface FunctionObjectCapability {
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

interface PostProcessingProfileExtension {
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
```

The registry must distinguish at least:

- Runtime function-object support.
- Offline execution support.
- Solver-context requirement.
- Required fields and whether they are written at selected times.
- Serial/parallel behaviour.
- Output file format and path pattern.
- Whether the object writes a volume/surface field, scalar time series, log entry, or sampled dataset.
- Whether it can be combined with other function objects.
- Known limitations, version-introduced information, and official reference links.

At application startup, a user may optionally run a local environment-detection script from the generated project. The script may inspect executable availability and version output. It must not run arbitrary source files or silently change the project profile. Detected version data must be compared with the project's declared target; mismatch is a blocking or explicit review condition.

# 3. OPENFOAM FUNCTION OBJECTS AND `controlDict` AUTOMATION

## 3.1 Purpose of function objects

Use OpenFOAM function objects to extract or calculate selected quantities during the solver run and, where supported, during offline post-processing. They can reduce the need to store every raw time-step field, make measurement reproducible, and write scalar histories or derived fields for downstream Python processing.

The generator must choose a function object only when its required fields, solver context, library, mesh region, patch names, dimensions, and exact-version support are known.

## 3.2 The configuration-location rule

**Do not hardcode one global location for function objects.** Implement version-specific strategies:

### Strategy A — OpenCFD / ESI / Keysight profile

For profiles whose official documentation specifies runtime function objects under `system/controlDict`, insert or update the `functions` sub-dictionary without destroying unrelated control entries.

Typical structural pattern (illustrative only; each real function object must be generated from the selected version's schema):

```foam
// system/controlDict — OpenCFD-style example only
application     <solverApplication>;

// Existing time controls and write controls remain here.

functions
{
    <functionObjectName>
    {
        type            <exactFunctionObjectType>;
        libs            (<exactLibraryFromVersionProfile>);

        // Function-object-specific entries are generated from its schema.

        enabled         true;
        log             true;
        writeControl    writeTime;
    }
}
```

Never copy the placeholder values. Never emit a function object with missing required entries. For example, `forceCoeffs` requires correctly selected patches and reference quantities/directions; `probes` requires valid points and fields; `fieldAverage` requires exact field averaging settings.

### Strategy B — OpenFOAM Foundation v14 profile

The Foundation v14 user guide documents a preferred separate `system/functions` file and the `#includeFunc` mechanism. The guide notes that earlier releases used a `functions` sub-dictionary inside `controlDict`; that older arrangement is not the default strategy for v14.

For a v14 profile:

- Generate the appropriate `system/functions` file using the version's documented format.
- Use the exact packaged function template and `#includeFunc` directive where appropriate.
- Do not automatically put the old `functions { ... }` block into `controlDict` merely because that was used in older projects.
- Generate any additional `controlDict` entries only when required by the selected solver and function-object workflow.
- Use the correct `foamPostProcess` commands and version-specific options.

Foundation v14's documented example begins with a `functions` file in the case `system` directory and includes a configured function using `#includeFunc`. It also explains that before v12, function objects were commonly placed inside a `functions` sub-dictionary in `controlDict`.

### Strategy C — Other Foundation releases

Use a specific release profile. For each release, determine whether the preferred location is `controlDict`, `system/functions`, or another documented arrangement. Do not infer v13 syntax from v14 or vice versa without evidence.

### Strategy D — foam-extend / custom builds

Require a separately verified template pack. If configuration location or syntax is unknown, block automatic function-object generation and show the user which compatibility evidence is missing.

## 3.3 Safe dictionary editing

The function-object generator must operate on the parent prompt's structured OpenFOAM dictionary AST. It must:

- Preserve all existing `controlDict` keys and user comments where feasible.
- Insert or merge a `functions` block without duplicating it.
- Detect duplicate function-object names.
- Never overwrite the solver `application`, `startFrom`, `stopAt`, `writeControl`, `writeInterval`, `deltaT`, or adaptive time-step settings unless the user explicitly changes them.
- Detect name collisions between object output folders and existing files.
- Validate patch names against the mesh boundary file or generated mesh topology.
- Validate field names against the solver and the actual fields available in the selected time directories.
- Validate units and reference quantities.
- Write the exact version and generation timestamp into the project manifest, not into invalid dictionary syntax.
- Produce a before/after diff for the generated dictionaries.

If an uploaded user case contains an existing `functions` block, parse and preserve its supported entries. If the parser cannot safely interpret arbitrary directives, show the file to the user for review instead of rewriting it destructively.

## 3.4 Function-object catalogue

Implement a registry of useful observables. Availability and syntax must be confirmed per exact profile.

| Research output | Candidate function object / mechanism | Required inputs or checks |
|---|---|---|
| Drag, lift, moments | `forceCoeffs`, `forces` | Correct wall patches, pressure convention, density, `U`, reference area/length, directions, centre of rotation |
| Pressure and viscous force | `forces` | Patch names, pressure field dimensions, stress model, density treatment |
| Residual histories | `residuals` or solver residual logging | Correct field names, solver control entries, output frequency |
| Point histories | `probes` | Coordinates inside/near valid mesh domain, fields, interpolation choice |
| Line sampling | `sets` with line sampling scheme | Start/end/axis/point count, fields, interpolation, output format |
| Surface sampling | `surfaces` / `sampledSurfaces` where supported | Surface definition, fields, interpolation, output format |
| Time averages | `fieldAverage` | Field type, averaging base, start time, transient sampling interval, restart behaviour |
| Velocity gradients | `grad`, `vorticity` | Correct velocity field and supported operations |
| Vorticity | `vorticity` | Velocity field and field dimensions |
| Q criterion | `Q` | Velocity-gradient data / supported field calculation |
| Lambda2 | `Lambda2` | Velocity-gradient tensor and exact implementation availability |
| Turbulence quantities | `yPlus`, `turbulenceIntensity`, `turbulenceFields` | Turbulence model, wall patch, correct turbulence fields |
| Wall shear stress | `wallShearStress` | Wall patch list, fluid region, viscosity/stress convention |
| Heat flux | `wallHeatFlux`, `heatFlux`, `energyFlux` | Thermal solver, temperature/energy fields, material properties and wall patches |
| Courant number | `CourantNo` | Correct face flux and time-step information |
| Mach number | `MachNo` | Velocity and sound speed / thermophysical state |
| Enstrophy | `enstrophy` | Velocity-gradient or vorticity data |
| Field components/magnitude | `components`, `mag`, `magSqr` | Source field and output field type |
| Flow rate | `patchFlowRate` or version-specific equivalent | Valid inlet/outlet patches, face flux or velocity-density treatment |
| Volume/area integrals | `volIntegrate`, `surfaceFieldValue`, or exact release equivalent | Correct region, field dimensions, operation and weighting |
| FSI interface | Adapter and interface diagnostics | Coupling participant, mesh mapping, displacement/traction fields and convergence history |

This table is a discovery list, not a universal guarantee. Do not generate an item until the selected release's documentation and template registry confirm it.

## 3.5 Correct function-object scheduling

Function-object execution and writing controls must be chosen according to the scientific quantity:

- `executeControl` / `executeInterval` control when calculations are updated where the selected function object supports these settings.
- `writeControl` / `writeInterval` control when output is written, according to the selected release and function object.
- Use `writeTime` when the sampling must align with solver field writes.
- Use `timeStep` only when a physical or numerical reason requires step-level monitoring and the resulting output volume is acceptable.
- For time-averaging, define the physical averaging start time after transient spin-up; do not automatically average the initial transient.
- Do not use a write interval that skips important frequencies for vortex shedding, oscillation, transient thermal response, or FSI coupling analysis.
- For periodic phenomena, estimate the required sampling frequency from the target phenomenon and Nyquist considerations; include margin for spectral accuracy.
- Explain how adaptive time-step changes affect actual sample spacing.

Always record the real solver time stamps. Never assume samples are uniformly spaced merely because a nominal `deltaT` was entered.

## 3.6 Reference-value correctness

For aerodynamic coefficients, calculate or request the correct values and record them:

\[
C_D = \frac{F_D}{\tfrac12\rho_\infty U_\infty^2 A_{ref}},\qquad
C_L = \frac{F_L}{\tfrac12\rho_\infty U_\infty^2 A_{ref}}
\]

\[
C_M = \frac{M}{\tfrac12\rho_\infty U_\infty^2 A_{ref}L_{ref}}
\]

Check whether the selected solver stores pressure as kinematic pressure or physical pressure. For incompressible solvers with kinematic pressure, do not accidentally interpret `p` as Pa. Use the release's documented `rho`/`rhoInf` handling or convert consistently in a post-processing calculation.

For heat transfer, document the exact definitions used for:

\[
Nu = \frac{hL_c}{k},\qquad
Re = \frac{\rho U L_c}{\mu},\qquad
Pr = \frac{\mu c_p}{k}
\]

For periodic wakes, define the dominant frequency `f` and use:

\[
St = \frac{fL_c}{U_\infty}
\]

The selected characteristic length, reference velocity, density, viscosity, heat capacity, conductivity, area, and direction must be stored with units and provenance.

# 4. AUTOMATED POST-PROCESSING PIPELINE

## 4.1 End-to-end processing sequence

Generate a configurable post-processing workflow with this logical order:

```text
Solver completion / selected time range
        |
        v
Environment and case verification
        |
        v
OpenFOAM function-object execution (if applicable)
        |
        v
Field export / sampling / time-series extraction
        |
        v
Raw data integrity checks
        |
        v
Unit, coordinate, region, and time normalization
        |
        v
Derived engineering quantities
        |
        v
Plots, tables, and automated research report
        |
        v
ML-ready feature and target datasets
        |
        v
Optional ML/DL training and evaluation
        |
        v
Results manifest, provenance, and reproducibility package
```

Each stage must be independently runnable. A failure in ML training must not erase raw post-processing outputs. A failed CSV parse must not cause the solver case to be rewritten.

## 4.2 Generated directory layout

Create directories only when relevant, but use a predictable layout such as:

```text
PROJECT/
├── system/
│   ├── controlDict
│   └── functions                  # Foundation profile where required
├── postProcessing/                # OpenFOAM-generated source outputs
├── analysis/
│   ├── config/
│   │   ├── postprocess.yaml
│   │   └── quantities.yaml
│   ├── src/
│   │   ├── inspect_case.py
│   │   ├── extract_fields.py
│   │   ├── derive_quantities.py
│   │   ├── validate_data.py
│   │   ├── generate_plots.py
│   │   ├── generate_report.py
│   │   └── build_ml_dataset.py
│   ├── notebooks/
│   │   └── research_analysis.ipynb
│   ├── data/
│   │   ├── raw/
│   │   ├── interim/
│   │   └── processed/
│   ├── figures/
│   ├── tables/
│   ├── reports/
│   └── tests/
├── ml/
│   ├── model_registry.yaml
│   ├── experiment.yaml
│   ├── src/
│   ├── notebooks/
│   ├── data/                       # references/manifests; avoid duplicate huge fields
│   ├── outputs/
│   ├── checkpoints/
│   └── reports/
├── scripts/
│   ├── postprocess.sh
│   ├── postprocess.ps1              # only if platform is tested
│   ├── run_analysis.sh
│   ├── run_ml.sh
│   └── environment_check.py
├── docs/
│   ├── POST_PROCESSING_GUIDE.md
│   ├── DATA_DICTIONARY.md
│   ├── ML_MODEL_SELECTION.md
│   ├── MODEL_VALIDATION.md
│   └── RESEARCH_WORKFLOW.md
└── README.md
```

Keep raw solver data under the case's correct OpenFOAM paths. Do not silently copy terabytes of field data into a ZIP. Provide a manifest and a user-selectable packaging option for data inclusion, sampled data only, or scripts/configuration only.

## 4.3 Runtime function-object and offline processing modes

Support three user-selectable modes:

- **Runtime monitoring:** attach approved function objects during solver execution.
- **Offline OpenFOAM processing:** process existing time directories using the exact version's supported utility and solver context.
- **Python/ParaView processing:** read generated output files or exported fields and run analysis outside OpenFOAM.

Offer an explicit “recommended hybrid” mode where appropriate: capture inexpensive scalar diagnostics during the run, then process selected saved fields offline. This balances monitoring and storage cost.

Do not assume all function objects can be executed offline. For example, the OpenCFD v2606 documentation marks `fieldAverage` offline `postProcess` usage as unavailable. The registry must represent such restrictions, and the system must select runtime averaging or a supported Python alternative rather than issuing an invalid offline command.

## 4.4 Version-specific command generation

Generate the correct commands from the selected profile, not from a global template.

Examples of command families to support where documented:

**OpenCFD profiles:**

```bash
postProcess -list
postProcess -latestTime
postProcess -time '1:10'
postProcess -func <functionObjectName>
postProcess -dict <customDictionary>
```

**Foundation v14 profiles:**

```bash
foamPostProcess -list
foamPostProcess -latestTime
foamPostProcess -time '1:10'
foamPostProcess -func <functionObjectName>
foamPostProcess -solver <solverName> -latestTime
```

These are command-family examples only. Verify each flag against the exact target version, region, solver, and utility before writing it to the user's `Allrun` script. Do not issue a command simply because the executable name exists on another distribution.

Generated scripts must:

- Check that the OpenFOAM environment is loaded.
- Check the executable path and version.
- Check for `system/controlDict`, `system/functions` when required, `constant/polyMesh`, and selected time directories.
- Confirm the requested fields exist at the selected times.
- Preserve the full command line and exit code in a log.
- Stop on critical failure and report the exact failed command.
- Support `--dry-run` / preview mode.
- Accept explicit time ranges, regions, fields, and serial/parallel settings.
- Avoid deleting raw data.
- Be idempotent where practical.

## 4.5 Python post-processing stack

Provide a minimal, modular Python environment. Select packages by actual task and pin versions in a lockfile or constraints file. Do not install every package for every case.

Core options:

- Python standard library: file paths, JSON/YAML config, logging, checksums, command orchestration.
- NumPy: arrays and numerical operations.
- pandas: tabular measurements and time-series datasets.
- SciPy: interpolation, signal processing, integration, statistics, and optimization.
- Matplotlib: reproducible static figures.
- h5py / xarray: structured multi-dimensional datasets where beneficial.
- PyVista / VTK: mesh and field reading, geometric operations, scientific visualization.
- meshio: conversion for supported mesh formats; confirm format support and preserve cell/point data semantics.
- ParaView `pvpython`: batch visualization or large-dataset processing where available.
- SALib: global sensitivity analysis.
- scikit-learn: conventional ML and preprocessing.
- PyTorch: deep learning and custom differentiable models.
- PhysicsNeMo or DeepXDE: optional physics-informed and operator-learning workflows when compatible with the selected environment.
- PySINDy / PyDMD: system identification and modal/reduced-order analysis.

The application must not make Python libraries a requirement for simple OpenFOAM case generation. Post-processing and ML dependencies are optional, task-specific environment profiles.

## 4.6 Data readers and export strategy

Implement a reader registry:

1. OpenFOAM-native function-object outputs (for example `.dat`, `.csv`, or other version-generated text output).
2. OpenFOAM field/time-directory data through a supported VTK/PyVista reader if verified for the file layout and release.
3. OpenFOAM-to-VTK export using the version-supported export utility.
4. ParaView/VTK batch pipeline.
5. User-provided CSV/HDF5/VTK/VTU/XDMF data with a user-visible schema mapping.

Never claim PyVista can read an arbitrary OpenFOAM field layout without testing. The reader profile must record supported mesh types, decomposed/undecomposed cases, cell/point field behaviour, regions, lagrangian data support, and limitations. Where direct reading is uncertain, use a version-verified export route.

For large meshes, support streaming/chunked processing and selected fields/times. Do not load every field and every time directory into RAM by default.

# 5. ENGINEERING POST-PROCESSING AND DATA VALIDATION

## 5.1 Core outputs by project type

### Incompressible/laminar/turbulent CFD

Where relevant and available, extract:

- Pressure and velocity fields, velocity magnitude and components.
- Vorticity, Q criterion, Lambda2, enstrophy.
- Drag, lift, moment, pressure coefficient, surface pressure.
- Wall shear stress, skin-friction coefficient, y+.
- Flow rate, mass balance, pressure drop.
- Turbulence quantities (`k`, `epsilon`, `omega`, Reynolds stresses) only where the selected turbulence model produces them.
- Probe and line histories, spectra, dominant frequencies, Strouhal number.
- Volume/area averages and integral quantities.

### Thermal CFD / CHT

Where relevant:

- Temperature, enthalpy, heat flux, wall heat flux.
- Surface-averaged and local heat transfer coefficient.
- Nusselt number with documented characteristic length and conductivity.
- Region-wise energy balance, heat input/output, interface heat-flux continuity.
- Thermal gradients and hot-spot location/volume.

### Multiphase / free-surface CFD

Where relevant:

- Phase fraction, interface location, volume of each phase.
- Phase mass conservation and total mass balance.
- Interface statistics, free-surface elevation, wave frequency/amplitude.
- Droplet/bubble size/velocity distributions only when the solver model and output make them available.
- Phase-specific pressure and velocity quantities.

### FEA / structural mechanics

Where relevant:

- Displacement, velocity, acceleration, strain, stress tensor, principal stresses.
- von Mises stress only where appropriate for the constitutive material model.
- Reaction forces and moment balance.
- Strain energy, external work, energy balance.
- Modal frequencies, mode shapes, orthogonality checks.
- Mesh convergence for stress/displacement/frequency quantities.

### FSI

Where relevant:

- Interface displacement, velocity, traction, force transfer.
- Fluid-to-solid and solid-to-fluid data mapping diagnostics.
- Coupling residuals, iteration count, convergence history.
- Interface force and work/energy consistency.
- Added-mass sensitivity and time-step/coupling-window sensitivity where applicable.

## 5.2 Mandatory raw-data checks

Before computing derivatives or training ML models, check:

- Expected files and selected time directories exist.
- Time values parse correctly and are ordered.
- No duplicate time stamps unless explicitly justified.
- Time-step sizes and nonuniform time sampling are detected.
- Required fields exist for every selected time, or missing data are flagged.
- Field dimensions and units match the data dictionary.
- Mesh/region/cell counts are consistent across snapshots, unless moving mesh/topology change is declared.
- Cell and point data are not confused.
- NaN, infinity, overflow, and impossible sentinel values are reported.
- Coordinates are in the declared coordinate system and unit.
- Surface/volume integrals use correct face areas or cell volumes.
- Decomposed parallel output is reconstructed or read with a tested parallel-aware reader.
- Raw solver outputs remain unchanged.

Never silently interpolate across failed or missing time steps. Require a declared repair rule, preserve original data, and quantify any effect.

## 5.3 Conservation and consistency diagnostics

Where the selected equations and data permit, calculate and report:

- Mass-flow inlet/outlet imbalance.
- Domain mass accumulation for transient cases.
- Momentum/force balance where all relevant terms are available.
- Thermal energy input/output/storage balance.
- Phase mass/volume balance for multiphase cases.
- FSI interface action-reaction mismatch and work balance where available.
- FEA reaction-force and energy consistency.

For a generic normalized balance diagnostic:

\[
\epsilon_{balance} = \frac{|Q_{in}-Q_{out}-Q_{stored}-Q_{source}|}
{\max(|Q_{in}|,|Q_{out}|,|Q_{stored}|,|Q_{source}|,Q_{floor})}
\]

Use the correct physical balance equation for the case. `Q_floor` is a documented numerical scale to avoid division by zero, not a universal magic constant. Define acceptable thresholds from the problem, discretization, and research objective. Report the formula and all terms.

## 5.4 Spectral and transient analysis

For unsteady cases, support:

- Mean, RMS, standard deviation, min/max, and windowed statistics.
- Autocorrelation and cross-correlation.
- FFT / Welch power spectral density.
- Dominant frequency and uncertainty in frequency estimate.
- Phase averaging where the signal is periodic and phase is correctly defined.
- Transient removal / spin-up detection with user-reviewable criteria.

Handle nonuniform time steps correctly. Do not apply a standard FFT as though samples were uniform when actual time stamps are irregular. Resampling must be explicit, use a declared interpolation method, and document the original and resampled spacing.

## 5.5 Automated figures and research report

Generate high-quality, publication-ready but editable figures, including only plots relevant to the case:

- Residual versus iteration/time.
- Drag/lift/moment versus time or iteration.
- Pressure/velocity/temperature contours.
- Probe and line plots.
- Velocity profiles and benchmark overlays.
- Mean/RMS fields.
- Q-criterion/vorticity visualizations.
- y+ and wall shear-stress distributions.
- Mesh-quality distributions and convergence studies.
- Grid/time-step sensitivity plots.
- Energy/mass balance plots.
- ML parity plots, residual plots, learning curves, feature importance, uncertainty bands, and error distributions.

Every figure must include the quantity, units, case ID, time/range, region, and relevant reference data. Save source data and plotting scripts. Use a configurable style system; do not embed uneditable charts only.

The generated report must contain: case summary, software and version, fields processed, formulas, units, time range, mesh metadata, data integrity report, convergence diagnostics, conservation checks, key results, limitations, exact commands, and links to the generated CSV/figures/notebook.

# 6. RESEARCH DATA MODEL — CFD/FEA/FSI TO ML

## 6.1 Dataset manifest

Every dataset must have a machine-readable manifest. Include at least:

```json
{
  "dataset_id": "stable-project-dataset-id",
  "project_id": "parent-project-id",
  "source_solver": {
    "family": "foundation-or-opencfd",
    "version": "exact-version",
    "application": "exact-solver-or-module"
  },
  "physics": ["incompressible", "laminar"],
  "mesh": {
    "mesh_hash": "sha256-value",
    "cell_count": 0,
    "point_count": 0,
    "topology": "fixed-or-moving",
    "regions": ["region0"]
  },
  "sampling": {
    "time_values_file": "time_values.csv",
    "time_is_uniform": false,
    "sampling_method": "probes-or-volume-field-or-surface"
  },
  "fields": [],
  "features": [],
  "targets": [],
  "units": {},
  "coordinate_system": "declared-coordinate-system",
  "split_strategy": "grouped-or-blocked-or-chronological",
  "source_files": [],
  "preprocessing": [],
  "created_utc": "ISO-8601",
  "software_environment_hash": "sha256-value"
}
```

Use the actual project ID, actual values, and real hashes. Never retain placeholder zeros as if they were measured data.

## 6.2 Data modalities

Support these modalities explicitly:

1. **Scalar case-level data:** Inputs such as Reynolds number, geometry ratios, material properties, mesh metrics; targets such as mean drag, pressure drop, frequency, max displacement, or heat-transfer coefficient.
2. **Time-series data:** Probe values, coefficients, residuals, interface displacement, modal response.
3. **Spatial field snapshots:** Cell/point values of `U`, `p`, `T`, stress, strain, phase fraction, etc.
4. **Surface/patch data:** Pressure, wall shear stress, heat flux, traction.
5. **Mesh graph data:** Cells/vertices and adjacency, geometric features, face connectivity, boundary labels.
6. **Multi-region / multiphysics data:** Fluid/solid/phase regions and coupling interface correspondence.
7. **Parameter-sweep data:** Many independently generated solver cases with their actual input parameters and completed outputs.
8. **Experimental/reference data:** Explicitly labelled measured data, source, units, uncertainty, and alignment method.

Do not flatten a 3D field into an arbitrary one-dimensional vector and discard spatial topology without a documented reason. Choose a data representation that fits the target architecture.

## 6.3 Feature and target registry

Every feature and target must include:

- Name and unique ID.
- Physical meaning.
- Source field or input parameter.
- Formula / extraction method.
- Units and dimensions.
- Spatial/temporal support.
- Aggregation method.
- Missing-data rule.
- Whether it is safe for prediction at inference time.
- Whether it could leak target information.

Prevent target leakage from post-solution outputs that would not exist at prediction time. Separate design-time inputs from simulation-derived labels and from diagnostic values unavailable before solving.

## 6.4 Dataset splits

Provide a split-strategy engine:

- Random split only for genuinely independent i.i.d. observations.
- Group split for multiple time snapshots from the same simulation, geometry, or parameter point.
- Chronological split for forecasting.
- Spatial block split for spatially correlated samples.
- Leave-one-geometry-out for generalization across unseen shapes.
- Leave-one-Reynolds-number-range-out or parameter-range-out for extrapolation tests.
- Leave-one-operating-condition-out for operating-envelope generalization.
- External holdout for experimental or independent solver validation.

The tool must explain the chosen split and show the case IDs in each partition. Never use adjacent snapshots from the same run in both train and test by default when evaluating generalization to new cases.

# 7. ML/DL MODEL REGISTRY AND MODEL SUGGESTION ENGINE

## 7.1 Purpose

Create a browsable library of widely used and scientifically useful algorithms. The system must recommend models based on actual project metadata and dataset properties, not on popularity alone.

The library must distinguish:

- Baseline statistical methods.
- Classical machine learning.
- Deep learning for tabular/time-series/fields.
- Physics-informed models.
- Neural operators and surrogate models.
- Graph neural networks for unstructured meshes.
- Reduced-order modelling and system identification.
- Uncertainty quantification and calibration.
- Optimization and active learning.

The website's selection logic must be a deterministic rules/scoring engine with visible reasons and transparent prerequisites. It must not use an AI API to select or generate model configurations.

## 7.2 Required model families

### A. Classical ML / tabular surrogate models

Include, as applicable:

- Mean/median and linear regression baselines.
- Ridge, Lasso, Elastic Net.
- Polynomial regression with regularization.
- Support Vector Regression (SVR).
- k-nearest neighbours regression/classification.
- Decision trees.
- Random Forest.
- Extra Trees.
- Gradient Boosting.
- HistGradientBoosting.
- XGBoost / LightGBM / CatBoost as optional add-on packages, only when explicitly selected and license/dependency reviewed.
- Gaussian Process Regression for small-to-medium datasets where scaling and kernel assumptions are suitable.
- Partial Least Squares where correlated input features or low-sample regimes make it suitable.

Use scikit-learn pipelines for scaling, categorical encoding, feature selection, and model estimation where appropriate. Prevent preprocessing leakage by fitting transforms on training folds only.

### B. Deep learning for tabular and scalar quantities

Include:

- Multilayer Perceptron (MLP).
- Residual MLP where depth is justified.
- Tabular attention / Transformer variants only when dataset size and categorical/numerical representation support them.
- Deep ensembles for uncertainty estimation where appropriate.

Do not present a Transformer as the default for a small CFD parameter sweep with only tens or hundreds of independent simulations. Compare against tree ensembles and Gaussian processes first.

### C. Time-series and dynamic response models

Include:

- Persistence / previous-value baseline.
- Linear autoregression and appropriate statistical baselines.
- ARIMA/SARIMA only when the signal and stationarity assumptions are suitable.
- Gradient-boosted trees with lagged and windowed features.
- 1D CNN / Temporal Convolutional Network (TCN).
- LSTM.
- GRU.
- Sequence-to-sequence models.
- Temporal Transformer only where sequence length, number of independent trajectories, and compute justify it.
- DMD / optimized DMD / variants through PyDMD.
- SINDy through PySINDy for interpretable governing-dynamics discovery.

Handle irregular time stamps and nonstationary signals carefully. Train/test splits must respect time and independent trajectories. Report forecasting horizon and whether the model is one-step or rollout.

### D. Spatial field prediction on structured grids

Include:

- Linear / POD-based field reconstruction.
- CNN and U-Net baselines.
- Residual CNN.
- Fourier Neural Operator (FNO).
- U-FNO / other operator architectures only if the specific implementation and dependencies are maintained and documented.
- DeepONet where a function-to-function mapping is appropriate.
- PINN coordinate MLP for selected PDE forward/inverse tasks.

Use appropriate normalization, boundary representation, coordinate channels, grid resolution handling, and mesh/domain masks. FNO is not a universal replacement for a CFD solver; disclose resolution, geometry, and boundary-condition generalization limits.

### E. Unstructured mesh and graph learning

Include:

- POD + regression on mesh snapshots.
- Graph Neural Network (GNN) baselines.
- Message Passing Neural Network (MPNN).
- MeshGraphNet-style architecture for mesh-based spatiotemporal mechanics/flow, when node/edge/mesh connectivity is correctly available.
- Graph U-Net or graph operator approaches only when suitable.
- Geometry-aware graph models where the mesh/shape varies.

The generator must explicitly encode node types, cell/face adjacency, boundary patches, edge vectors, face areas, cell volumes, coordinates, physical fields, and mesh connectivity as needed. Check rotation/translation invariance or equivariance requirements. Do not train on a graph stripped of physical topology.

### F. Physics-informed and hybrid models

Include:

- PINNs for selected forward and inverse PDE problems.
- Physics-informed MLPs / Fourier feature networks.
- Weak-form / variational PINN approaches where suitable.
- Hybrid data + physics residual loss.
- Physics-informed neural operators where supported.
- Physics-based correction models / residual learning.

A PINN must encode the correct governing equations, dimensions, boundary conditions, initial conditions, constitutive assumptions, and nondimensionalization. Do not auto-generate a generic Navier–Stokes PINN for an arbitrary solver or multiphysics case without a verified equation specification.

### G. Reduced-order modelling / scientific system identification

Include:

- Proper Orthogonal Decomposition (POD) / SVD.
- Galerkin/POD reduced models where projection terms are available and stable.
- Dynamic Mode Decomposition (DMD).
- Optimized / exact / total-least-squares DMD where supported.
- DMD with control where input/control data are available.
- Sparse Identification of Nonlinear Dynamics (SINDy).
- Autoencoder-based nonlinear latent ROM, only when enough snapshots exist and it can be validated.

Always compare reconstruction error, long-horizon stability, modal energy, and physics consistency. A low snapshot reconstruction error does not prove accurate extrapolation.

### H. Uncertainty, sensitivity, optimization, and active learning

Include:

- Bootstrap uncertainty.
- Cross-validation uncertainty.
- Gaussian-process predictive uncertainty.
- Quantile regression.
- Ensemble variance.
- Conformal prediction where exchangeability assumptions are assessed.
- Sensitivity analysis using Morris, Sobol, FAST, or suitable alternatives via SALib.
- Parameter optimization using SciPy optimizers or Optuna.
- Active learning / sequential design based on uncertainty and physical constraints.

Keep sensitivity analysis, uncertainty quantification, and model error conceptually distinct. Do not report confidence/credible intervals without specifying how they were estimated and their assumptions.

### I. Classification and anomaly detection

Include only when appropriate:

- Logistic regression.
- SVM classification.
- Random Forest / gradient boosting classification.
- Isolation Forest / robust statistical anomaly detection.
- Autoencoder anomaly detection if training data volume and validation support it.

Potential applications include regime classification, convergence-state classification, or anomaly flagging. A model must never silently declare a simulation physically valid or safe based only on a learned classifier.

## 7.3 Model suitability matrix

Use a deterministic rule matrix. Scores must be inspectable and configurable.

| Data / research objective | First-choice baseline | Candidate advanced model | Main caution |
|---|---|---|---|
| 20–500 independent parameter-sweep cases; scalar KPI | Ridge, Random Forest, Extra Trees, Gaussian Process | MLP only if justified | Small sample size; use grouped CV and uncertainty |
| 500–10,000 scalar cases with mixed nonlinearities | Gradient boosting / Random Forest | MLP, tuned boosting | Extrapolation beyond sampled envelope |
| Drag/lift/pressure drop across geometry/flow parameters | GP, Extra Trees, gradient boosting | Deep ensemble / MLP | Geometry features must be meaningful |
| Sequential probe / coefficient histories | Persistence, AR/lagged baseline | TCN, GRU, LSTM | Trajectory leakage and nonuniform time steps |
| Periodic wake / modal dynamics | FFT/Welch, DMD | DMD variants, SINDy, TCN | Adequate sampling and multiple cycles |
| Regular-grid field snapshots | POD + regression, CNN/U-Net | FNO, DeepONet | Grid/geometry and boundary generalization |
| Unstructured mesh snapshots | POD and mesh-aware baseline | MeshGraphNet/GNN | Mesh graph construction and topology consistency |
| Forward PDE solution with sparse/no data | Verified numerical solver baseline | PINN / operator network | PINN training can be difficult and non-unique |
| Inverse parameter estimation with measured/synthetic data | Least squares / Bayesian calibration | PINN / hybrid inverse model | Parameter identifiability and measurement noise |
| CHT scalar or field surrogate | Linear/tree baseline, POD | U-Net/FNO/GNN by grid/mesh | Interface heat-flux and energy consistency |
| FSI response prediction | Coupling-aware reduced baseline | GNN/operator model with interface features | Coupling stability and interface conservation |
| ROM / coherent structure analysis | POD, DMD | SINDy, autoencoder ROM | Long-time stability and mode interpretation |
| Parameter sensitivity | Morris screening | Sobol / FAST | Number of expensive simulations |
| Optimization with expensive CFD evaluations | DOE + GP surrogate | Bayesian optimization / active learning | Enforce feasible domain and solver failure handling |
| Anomaly / outlier detection | Robust statistics | Isolation Forest / autoencoder | Distinguish data anomaly from real flow physics |

The exact row chosen must be derived from user project inputs and actual dataset metadata. Do not promise that the numerical sample-count bands above are universal thresholds; treat them as initial heuristics configurable by the engineering team.

## 7.4 Deterministic recommendation engine

Implement a scoring engine, for example:

```ts
interface ModelRecommendationContext {
  projectFamily: "cfd" | "fea" | "fsi" | "cht" | "multiphysics";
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

interface ModelRecommendation {
  modelId: string;
  role: "baseline" | "recommended" | "advanced" | "not_recommended";
  score: number;
  reasons: string[];
  prerequisites: string[];
  cautions: string[];
  expectedDataShape: string;
  generatedTemplateId?: string;
  evidence: string[];
}
```

The algorithm must:

1. Filter models that do not support the required data modality or output.
2. Reject models with missing prerequisites.
3. Score suitability for sample count, mesh type, time structure, physics, target, and compute resources.
4. Penalize unnecessarily complex architectures for small datasets.
5. Reward transparent physical baselines and interpretable models when data are scarce.
6. Consider uncertainty requirements and extrapolation risk.
7. Recommend one baseline, one principal candidate, and optionally one advanced comparison.
8. Show a human-readable explanation of each score.
9. Allow manual selection and override with a recorded reason.
10. Never silently discard a model selected manually; instead show its prerequisite and risk warnings.

Do not expose an unexplained single “AI recommends” label. Call it **Rule-based model suitability** or **Engineering model recommendations**.

## 7.5 Output-type mapping

Implement a detailed map from solver outputs to model input/target structures:

| OpenFOAM/FEA output | ML representation | Candidate models |
|---|---|---|
| `Cd`, `Cl`, `Cm`, pressure drop, mean `Nu` | One row per independent case | GP, Random Forest, Extra Trees, Gradient Boosting, SVR, MLP |
| Probe `U(t)`, `p(t)`, `T(t)` | Ordered multivariate sequences | AR/boosted lag model, TCN, GRU, LSTM, Transformer if enough data |
| Vortex shedding snapshots | Time-aligned spatial snapshots | POD/DMD, CNN/FNO on regular grids, MeshGraphNet on meshes |
| `U`, `p`, `T` volume fields | Grid tensor or mesh graph | CNN/U-Net/FNO or GNN/operator networks |
| Wall pressure / shear-stress distribution | Surface mesh / point sequence | POD, graph/surface CNN, geometry-aware model |
| Stress/strain/displacement field | Structural mesh graph or grid field | POD, GNN, CNN/FNO where data fit |
| FSI interface displacement/traction | Paired interface graph/time sequence | Coupling-aware GNN, temporal GNN, operator model |
| Residual and convergence diagnostics | Solver iteration time series | Change-point/anomaly detection, statistical baselines |
| Parameter response surface | Parameter vector → scalar or field | GP, boosting, MLP, neural operator depending on target |
| Sparse PDE measurements and unknown coefficients | Coordinates, observations, PDE residuals | Inverse PINN, Bayesian/least-squares calibration |

The system must verify that the selected output exists for the selected solver. For example, do not recommend an `epsilon`-based turbulence feature if the selected laminar solver does not generate `epsilon`.

# 8. MODEL CONFIGURATION, TRAINING, AND EXECUTION

## 8.1 Generated ML project structure

For each selected model, generate a complete runnable package with:

- `config/model.yaml` — architecture, data, preprocessing, optimizer, loss, metrics, and resource settings.
- `config/experiment.yaml` — run ID, random seeds, data manifest, split strategy, target, and output paths.
- `src/data.py` — deterministic dataset loader.
- `src/preprocess.py` — train-only fitted transforms and feature engineering.
- `src/model.py` — explicit model implementation.
- `src/train.py` — training entry point.
- `src/evaluate.py` — holdout evaluation and metrics.
- `src/predict.py` — inference with saved preprocessing and model artifact.
- `src/physics_checks.py` — relevant dimensional, conservation, and range checks.
- `src/plots.py` — figures and diagnostics.
- `src/registry.py` — model metadata and configuration validation.
- `tests/` — synthetic sample tests and data-shape checks.
- `requirements.txt` or a platform-appropriate lockfile.
- `README.md` — installation, run, expected outputs, limitations, and troubleshooting.

Create separate environment profiles for CPU-only classical ML, CPU deep learning, NVIDIA CUDA deep learning, and optional specialised frameworks. Do not force-install CUDA or heavy frameworks when the user does not have compatible hardware.

## 8.2 Execution commands

Generate clear local run commands, such as:

```bash
# Environment check
python -m ml.src.environment_check

# Build/validate data
python -m ml.src.build_dataset --config ml/config/experiment.yaml

# Train selected model
python -m ml.src.train --config ml/config/model.yaml

# Evaluate saved model
python -m ml.src.evaluate --run-id <run-id>

# Run inference
python -m ml.src.predict --input <input-file> --output ml/outputs/predictions.csv
```

Use the actual package/module structure and ensure commands match the generated code. Do not put placeholder commands in the final README unless clearly identified as examples.

## 8.3 “Direct Run” buttons — honest browser behaviour

The website is a static/local-first browser application; ordinary web pages cannot safely start arbitrary Python processes on the user's operating system. Do not create fake buttons that claim to launch training when they merely display a message.

Implement the following truthful actions:

- **Generate model package** — creates the exact scripts/configuration and updates the ZIP.
- **Download training notebook** — creates a runnable `.ipynb` with matching environment and data references.
- **Copy run command** — copies the correct local command.
- **Open official model documentation** — links to the framework's documentation.
- **Prepare local run bundle** — creates the CLI runner and environment-check script.
- **Run now (optional local runner)** — available only when the user explicitly installs and starts a separate localhost bridge service.

If a localhost bridge is implemented, it must be optional and disabled by default. It must bind to loopback only, require a one-time local pairing token, accept only allow-listed project IDs and predeclared tasks, never execute arbitrary user shell strings, show the exact command and working directory before launch, enforce resource/time limits, and log all actions locally. Never expose it to a public interface or remote network. If these safeguards are not implemented, do not provide an in-browser Run Now button.

An optional “Open in hosted notebook” path must only be displayed if the selected notebook and data are accessible to that service. Never upload private case files in the background or construct a broken Colab/Kaggle link to a file that is not publicly accessible.

## 8.4 Training requirements

Each training script must:

- Validate dataset manifest and feature/target schema.
- Confirm independent sample/case count.
- Confirm split strategy and prevent leakage.
- Fit preprocessing on training data only.
- Set and record random seeds where deterministic execution is available.
- Handle non-finite values explicitly.
- Save model checkpoints and the fitted preprocessing pipeline.
- Save hyperparameters, metrics, logs, and software versions.
- Support early stopping only when validation data are valid and separate from the final test set.
- Record best epoch/iteration and training duration.
- Save failure diagnostics if training stops unexpectedly.
- Never silently tune against the final holdout test set.

For deep learning:

- Include batch size, optimizer, learning rate, scheduler, weight decay, initialization, activation, dropout, normalization, and checkpoint policy.
- Check tensor dimensions and device availability before training.
- Estimate memory needs where possible.
- Provide CPU-safe miniature smoke tests.
- Avoid assuming GPU availability.
- Include gradient clipping or stability checks where appropriate.
- Use mixed precision only when hardware and numerical stability justify it.

## 8.5 Classical ML training and validation

For tabular data:

- Establish simple mean/median, linear, and tree-based baselines as appropriate.
- Use pipelines to avoid preprocessing leakage.
- Use nested cross-validation for hyperparameter selection when sample size permits.
- Use grouped CV for multiple observations from the same CFD case/geometry.
- Report MAE, RMSE, R², median absolute error, and task-specific normalized errors where relevant.
- Report calibration/interval coverage for uncertainty-capable models.
- Inspect residuals against inputs and operating regime.
- Report extrapolation tests separately from interpolation tests.

Do not use R² alone as a measure of model suitability. An R² value can be misleading on narrow output ranges or small test sets.

## 8.6 Deep learning metrics and validation

For scalar prediction, report MAE, RMSE, R², bias, and normalized error using a documented scale.

For fields, report:

- Relative L2 error.
- Absolute L2 error.
- Field-wise normalized error.
- Maximum absolute error.
- Spatial error maps.
- Boundary error separately.
- Conservation / divergence residual where appropriate.
- Integral quantity error (e.g. drag, mass flow, heat transfer).

For time-series prediction, report:

- One-step error.
- Multi-step rollout error.
- Error growth versus horizon.
- Frequency/amplitude error for periodic signals.
- Stability and drift diagnostics.

For PINNs, report data loss, PDE residual loss, boundary/initial condition loss, and each loss component separately. Do not report only a combined weighted loss.

## 8.7 Physics-aware losses and constraints

Only implement a physics loss after the governing equations and field units are verified.

For incompressible flow, a possible continuity residual is:

\[
r_c = \nabla\cdot\mathbf{u}
\]

For momentum, under a stated constant-density Newtonian incompressible assumption:

\[
r_m = \frac{\partial\mathbf{u}}{\partial t}
+ (\mathbf{u}\cdot\nabla)\mathbf{u}
+ \frac{1}{\rho}\nabla p
- \nu\nabla^2\mathbf{u}
- \mathbf{f}
\]

For a scalar transport equation with a declared diffusivity:

\[
r_T = \frac{\partial T}{\partial t}
+ \mathbf{u}\cdot\nabla T
- \alpha\nabla^2T - S_T
\]

The above are example residuals, not universal equations for every OpenFOAM solver. Compressible, variable-density, turbulent, rotating, multiphase, reactive, non-Newtonian, CHT, and FSI cases require their correct governing equations and constitutive terms.

Nondimensionalize coordinates, time, velocity, pressure, temperature, and residuals with documented reference quantities. Poor scaling can dominate PINN optimization. Use a dimensionless residual or physically justified scaling weights.

For data-driven field prediction, add penalties only for constraints that are mathematically and physically valid for the case. Do not enforce incompressible continuity on a compressible case.

# 9. MODEL CATALOGUE UI AND DIRECT REFERENCE LINKS

## 9.1 Model card requirements

Each model card must display:

- Name and model family.
- Intended engineering problem.
- Appropriate data type and expected tensor/table shape.
- Minimum prerequisites and a warning about data volume.
- Advantages and known limitations.
- Why the deterministic engine recommends or rejects it for the current case.
- CPU/GPU suitability and estimated resource tier.
- Baseline comparison required.
- “Configure model”, “Generate runnable package”, “Download notebook”, “Copy run command”, and official documentation links where applicable.

The card must show a clear label such as `Baseline`, `Recommended`, `Advanced comparison`, `Needs more data`, or `Not suitable for current dataset`. Do not use a green “best model” label based on an unverified heuristic.

## 9.2 Model catalogue links

Use official documentation and maintained project sources as the default references. Verify URLs before release and periodically refresh them. These links are references, not a claim that the application has integrated or tested every library.

### Classical ML

- scikit-learn: https://scikit-learn.org/stable/
- scikit-learn model selection / validation: https://scikit-learn.org/stable/model_selection.html
- XGBoost: https://xgboost.readthedocs.io/
- LightGBM: https://lightgbm.readthedocs.io/
- CatBoost: https://catboost.ai/docs/
- Optuna: https://optuna.readthedocs.io/

### Deep learning

- PyTorch: https://pytorch.org/docs/stable/
- PyTorch neural network modules: https://pytorch.org/docs/stable/nn.html
- PyTorch Geometric: https://pytorch-geometric.readthedocs.io/

### PINNs and neural operators

- DeepXDE: https://deepxde.readthedocs.io/en/latest/
- NVIDIA PhysicsNeMo: https://docs.nvidia.com/physicsnemo/latest/
- PhysicsNeMo PINN tutorials: https://docs.nvidia.com/physicsnemo/latest/user-guide/pinns-tutorials/index.html
- NeuralOperator / Fourier Neural Operator library: https://neuraloperator.github.io/dev/
- DeepONet paper/reference (Nature Machine Intelligence): https://www.nature.com/articles/s42256-021-00302-5

### Reduced-order modelling and system identification

- PyDMD: https://pydmd.github.io/PyDMD/
- PySINDy: https://pysindy.readthedocs.io/en/stable/
- pyMOR: https://pymor.org/

### Sensitivity and uncertainty

- SALib: https://salib.readthedocs.io/en/stable/
- SciPy: https://docs.scipy.org/doc/scipy/
- MAPIE (conformal prediction for scikit-learn): https://mapie.readthedocs.io/

### Data and visualization

- NumPy: https://numpy.org/doc/
- pandas: https://pandas.pydata.org/docs/
- SciPy: https://docs.scipy.org/doc/scipy/
- PyVista: https://docs.pyvista.org/
- VTK: https://vtk.org/documentation/
- ParaView: https://www.paraview.org/documentation/
- xarray: https://docs.xarray.dev/
- meshio: https://meshio.readthedocs.io/

The application must distinguish an official framework link from an application-generated run command. A framework's tutorial is not automatically a turnkey workflow for the user's solver case.

# 10. AUTOMATIC AND MANUAL WORKFLOWS

## 10.1 Automatic workflow

When the user selects **Automatic engineering workflow**, do the following:

1. Read project family, solver, exact software version, physics, mesh type, fields, and parameter inputs from the parent project manifest.
2. Determine which outputs must be extracted to answer the research question.
3. Check that each output is available from the selected solver and version.
4. Select runtime function objects, offline utilities, Python readers, or export methods with evidence.
5. Generate the function-object configuration in the correct version-specific file location.
6. Generate post-processing commands and Python scripts.
7. Generate the data dictionary and dataset manifest.
8. Run static validation of every config and script.
9. Inspect available data and build the dataset only after the user has run the solver or supplied result files.
10. Recommend a baseline and a main ML/DL candidate using the deterministic scoring engine.
11. Generate model config, data loaders, training, evaluation, and prediction scripts.
12. Provide a preview of the run sequence and expected computational resources.
13. Package everything into the project ZIP.

Automatic mode must not decide that a CFD run is converged, select a scientific conclusion, or train on missing/nonexistent data.

## 10.2 Manual workflow

Advanced users must be able to:

- Select individual function objects.
- Edit patches, field lists, probe locations, sampling surfaces, output frequency, start/end time, and interpolation settings.
- Select a custom post-processing method or Python reader.
- Add custom derived quantities with formula, units, and source-field definitions.
- Choose a model architecture, loss, optimizer, preprocessing, and split strategy.
- Tune hyperparameters and set resource constraints.
- Compare more than one architecture.
- Import a user dataset and map columns/fields.
- Export the project manifest and configuration for code review.

Show warnings for any manual override that conflicts with the solver profile, field dimensions, sample count, or compatibility registry.

## 10.3 Guided research-question selection

Include a research objective selector, for example:

- Predict scalar performance metrics from operating conditions.
- Predict full flow/thermal/structural fields.
- Forecast a transient response.
- Discover dominant flow structures or modes.
- Estimate unknown model/material parameters.
- Build a reduced-order model.
- Quantify uncertainty or sensitivity.
- Optimize geometry or operating conditions.
- Detect anomalous runs or identify flow regimes.
- Compare CFD against experiments or a reference solution.

The research question must affect what quantities are captured and which data types/models are recommended. Do not generate all function objects and all ML models by default.

# 11. VALIDATION AND TESTING REQUIREMENTS

## 11.1 Function-object tests

For every supported function object/version pair, test:

- The correct configuration location.
- The correct dictionary syntax and library names.
- Required fields and patches.
- Exact command line.
- Output path and file format.
- Serial execution.
- Parallel/decomposed behaviour where claimed.
- Runtime execution vs offline execution distinctions.
- Missing-field failure behaviour.
- Restart and append behaviour where relevant.

Golden-file tests must compare generated dictionaries against known-good version-specific examples. These tests validate structure, not solver physics.

## 11.2 Post-processing tests

Create small reference cases with known outputs. Test:

- CSV/dat parser.
- Time parsing and ordering.
- Unit conversion and dimension handling.
- Integral and average calculations.
- Probe/line output handling.
- Surface/volume field extraction.
- FFT and dominant-frequency estimation with known synthetic signals.
- Nonuniform time sampling detection.
- Conservation diagnostics.
- Plot generation in a headless environment.
- Repeatability and output hashes for deterministic calculations.

Include analytical/simple benchmark cases whenever possible. A test should state its expected tolerance and why that tolerance is appropriate.

## 11.3 ML/DL tests

- Synthetic scalar dataset with known relationship.
- Time-series dataset with known frequency and forecasting structure.
- Structured-grid dataset with known analytical field.
- Small unstructured-mesh graph fixture with checked connectivity.
- PINN benchmark only for a specifically chosen PDE with an available reference solution.
- Dataset leakage detection tests.
- Feature scaling fit only on training data.
- Checkpoint save/load and prediction round trip.
- Reproducibility test with a fixed seed where supported.
- CPU smoke test for every core generated model.
- GPU test only where a compatible CI runner exists.

Do not use a synthetic test score as evidence that a model is accurate for the user's CFD case.

## 11.4 Execution status labels

Use separate statuses for every workflow stage:

- `CONFIG_GENERATED` — structured configuration was generated.
- `STATIC_CHECKS_PASSED` — schema/AST/file and dependency checks passed.
- `POSTPROCESS_COMMAND_PREVIEWED` — command was prepared but not run.
- `POSTPROCESS_EXECUTED` — command ran and exited successfully, with logs.
- `DATA_VALIDATION_PASSED` — data checks passed.
- `ML_PACKAGE_GENERATED` — model code and configuration generated.
- `ML_SMOKE_TEST_PASSED` — a tiny test dataset/model run passed.
- `MODEL_TRAINING_COMPLETED` — user dataset training completed and metrics/checkpoints exist.
- `MODEL_VALIDATED` — an independent holdout and appropriate scientific diagnostics passed.
- `RESEARCH_VERIFIED` — external/reference or experimental comparison is documented.

Never conflate generated code with executed code or model training completion with scientific validity.

# 12. ZIP PACKAGE AND README EXTENSIONS

Extend the parent ZIP contract. Include the following where selected:

- `system/functions` or correct version-specific runtime config.
- Updated `system/controlDict` with safe, version-correct edits.
- `FUNCTION_OBJECTS_REFERENCE.md` listing each object, purpose, required inputs, exact version evidence, mode, output path, and known limitations.
- `analysis/` scripts, configuration, environment lock, tests, and notebook.
- `DATA_DICTIONARY.md` describing every field/feature/target, units, dimensions, coordinate system, and aggregation.
- `DATASET_MANIFEST.json` and data hashes.
- `ML_MODEL_SELECTION.md` giving rule-engine inputs, recommended model(s), scores, reasons, rejected alternatives, prerequisites, and cautions.
- `ml/` generated scripts, model config, tests, and minimal sample data if licensed and small enough.
- `MODEL_VALIDATION_REPORT.md` with split design, metrics, uncertainty, residual checks, and limitations.
- `POST_PROCESSING_REPORT.md` with exact commands, exit statuses, logs, data quality checks, plots, and generated results.
- Dependency files, platform instructions, and resource estimates.

Extend `README.md` with these exact subsections:

1. Software family/version and environment activation.
2. What is measured during the solver run.
3. Why each function object was selected.
4. Which file contains the function-object definitions for this version.
5. Runtime vs offline post-processing differences.
6. Exact post-processing command sequence.
7. Python environment creation and package installation.
8. How to build/validate the dataset.
9. Dataset schema and units.
10. Recommended ML/DL models and the reason for each recommendation.
11. How to train, evaluate, and run inference.
12. How to choose a different architecture manually.
13. How to reproduce figures and reports.
14. Known limitations, compatibility caveats, and expected resource use.
15. Troubleshooting and clean-up instructions.

README commands must be copied from the generated scripts/config and tested in the declared environment. Never document `postProcess` for a Foundation profile that requires `foamPostProcess`, or `controlDict` function objects for a profile configured through `system/functions`.

# 13. SECURITY, PRIVACY, AND RESOURCE GOVERNANCE

- Do not upload CFD, FEA, experimental, or ML data to third-party servers.
- Do not send datasets to LLMs or external model APIs.
- All default processing occurs locally after ZIP download.
- Treat user CSV, VTK, mesh, and notebook files as untrusted inputs.
- Prevent path traversal, unsafe deserialization, and arbitrary notebook execution by default.
- Never use Python `pickle` to load untrusted model files. Prefer safer state dictionaries and declarative data formats.
- Make model checkpoints user-owned and stored locally.
- Allow users to exclude raw fields from project ZIPs.
- Estimate dataset size and memory requirement before loading full snapshots.
- For expensive models, provide a low-cost smoke-test configuration first.
- Do not run an automatic parameter sweep without user-visible estimated run count and resource warning.
- Do not execute unreviewed arbitrary user shell commands through the optional localhost runner.

# 14. WORLD-CLASS UI/UX EXTENSION

Preserve the parent product's premium scientific-software design language. Do not turn the application into a generic dashboard full of cards, gradients, or decorative graphs.

Create a research workflow workspace with the following screens:

1. **Measurements:** Select research quantities and configure function objects.
2. **OpenFOAM configuration:** Display the correct file target (`controlDict`, `system/functions`, or version-specific location) and a syntax-highlighted diff.
3. **Processing pipeline:** Show each post-processing stage and its status.
4. **Data inspector:** Preview fields, units, dimensions, mesh/time metadata, missing values, and sample records.
5. **Research objectives:** Select what the user wants to predict, discover, optimize, or validate.
6. **Model advisor:** Compare recommended baselines and advanced architectures with transparent reasons.
7. **Model configuration:** Edit architecture, train/validation split, optimizer, loss, batch size, epochs, and resource profile.
8. **Run console:** Show generated local commands, logs, exit codes, and copy/download actions. Do not fake browser-side execution.
9. **Results and report:** Compare models, plots, uncertainty, physical metrics, and generated report files.
10. **Package builder:** Choose scripts only, sampled data, full data, notebooks, models, and reports for ZIP inclusion.

Use a compact status system with clear semantics. Distinguish `Not run`, `Ready`, `Passed`, `Warning`, `Failed`, and `Requires review`. Never use color as the only status indication.

On mobile, allow users to inspect and configure workflows, but explain that large field rendering and local training generally require a workstation. Keep controls accessible and prevent overflow of long dictionary lines or command outputs.

# 15. IMPLEMENTATION PHASES

Implement this extension in validated phases. Do not expose an incomplete feature as fully working.

## Phase A — Version-specific instrumentation foundation

- Extend version profiles with function-object capability metadata.
- Implement a safe AST merge for `controlDict` and `system/functions`.
- Add the correct Foundation v14 strategy.
- Add one explicitly tested OpenCFD profile.
- Generate residual, forces/forceCoeffs, and probe examples only where validated.
- Add diff preview and golden-file tests.

**Acceptance:** The same project objective generates genuinely different, correct configuration for the two tested software families/profiles. No cross-family syntax substitution is used.

## Phase B — Post-processing orchestrator

- Build environment checks and command previews.
- Add exact-version `postProcess` / `foamPostProcess` command builders.
- Add logs, time range selection, field checks, and safe failure behaviour.
- Test a complete small canonical case.

**Acceptance:** A supported canonical case can be post-processed through the declared utility and its outputs are validated.

## Phase C — Python data and report pipeline

- Implement time-series and scalar output parsing.
- Add unit-aware quantities, validation, and plots.
- Add field readers/export workflows one at a time.
- Add report and dataset manifests.

**Acceptance:** One canonical CFD case produces reproducible CSVs, figures, and a report with provenance.

## Phase D — Classical ML foundation

- Implement leakage-aware dataset splits.
- Implement linear/regularized, tree ensemble, gradient boosting, SVR, and Gaussian Process baselines where applicable.
- Add automatic rule-based recommendation and manual override.
- Add metrics, uncertainty, and model reports.

**Acceptance:** An included sample parameter-sweep dataset can train/evaluate multiple baselines with reproducible results and no split leakage.

## Phase E — Deep learning and sequence models

- Add PyTorch MLP, 1D CNN/TCN, GRU/LSTM, and selected Transformer templates.
- Add CPU smoke tests and optional GPU execution.
- Add model/resource estimates.

**Acceptance:** Each implemented architecture has at least one data-compatible smoke test and a documented use case.

## Phase F — Field models, PINNs, GNNs, and ROMs

- Add POD/DMD/SINDy first where data support them.
- Add CNN/U-Net/FNO on validated structured-grid data.
- Add mesh graph preparation and a GNN/mesh-based model only after graph tests.
- Add one narrowly scoped PINN/PhysicsNeMo or DeepXDE benchmark with a known reference.

**Acceptance:** No architecture is marketed as general-purpose; each has a documented geometry, field, PDE, and data limitation.

## Phase G — Research-grade release

- Add model registry review, updated external reference links, documentation, security checks, ZIP tests, and end-to-end workflow validation.
- Confirm no external AI or hidden upload is introduced.
- Publish a feature matrix separating generated, statically checked, runtime-tested, and scientifically validated capabilities.

**Acceptance:** A reviewer can reproduce the generated case post-processing and ML workflow using only the ZIP, listed dependencies, and declared local software.

# 16. REQUIRED DELIVERABLES

Deliver working code integrated into the parent application. Include:

1. Updated typed domain model and version-specific function-object registry.
2. `controlDict` / `system/functions` AST generation and safe merge implementation.
3. OpenFOAM post-processing command builder for each implemented profile.
4. Runtime and offline function-object validation tests.
5. Python analysis pipeline and dependency profiles.
6. Data dictionary and dataset manifest generator.
7. Rule-based ML/DL model recommendation engine with visible explanations.
8. Model registry with official reference links and compatibility notes.
9. Generated classical ML and DL templates for the models actually implemented.
10. Notebook and local CLI runner generation.
11. Training/evaluation/inference scripts and tests.
12. Automated figures, reports, and model-validation reports.
13. Updated README and parent ZIP package.
14. Sample end-to-end project ZIP.
15. A test report with actual commands, environment, results, and untested features.

Do not submit mock cards, empty model buttons, fake training progress, placeholder datasets disguised as real CFD data, or unexecuted command logs presented as successful runs.

# 17. FINAL ACCEPTANCE CHECKLIST

- [ ] Parent prompt architecture and deterministic/no-AI contract are preserved.
- [ ] Exact OpenFOAM family/version controls every function-object decision.
- [ ] Foundation v14 uses the documented preferred `system/functions` workflow where appropriate.
- [ ] Historical Foundation versions use their own verified configuration strategy.
- [ ] OpenCFD profiles use the correct version-specific `controlDict`/function-object syntax.
- [ ] Function-object configuration is inserted without corrupting other dictionary settings.
- [ ] Unsupported runtime/offline combinations are blocked or clearly warned.
- [ ] Required fields, patches, regions, units, and reference values are validated.
- [ ] Runtime frequency and write frequency are selected for the physics and output volume.
- [ ] Post-processing commands match the exact distribution and release.
- [ ] Python/ParaView readers are versioned and tested for actual output formats.
- [ ] Raw data remain unchanged and provenance is retained.
- [ ] Time, mesh, field, units, and conservation checks are implemented.
- [ ] Dataset splits prevent case/time/geometry leakage.
- [ ] Model recommendations are deterministic and explainable.
- [ ] Baselines are included before complex DL models.
- [ ] PINN residuals and physics constraints match the actual governing equations.
- [ ] GNNs preserve mesh topology and geometric/physical attributes.
- [ ] Model training scripts are reproducible and resource-aware.
- [ ] Direct-run UI actions are honest about browser limitations.
- [ ] No private data are uploaded to third-party services.
- [ ] ZIP includes exact commands, dependencies, manifests, reports, and limitations.
- [ ] Generated, statically checked, executed, trained, and scientifically validated statuses remain distinct.

# 18. FINAL EXECUTION INSTRUCTION

Inspect the parent application before coding. Integrate this extension into its existing software-profile system, AST, data model, validator, UI, and package builder. Begin with one canonical CFD case and two genuinely different OpenFOAM version strategies. Demonstrate runtime capture, offline processing, Python extraction, validated datasets, and at least one baseline ML workflow end-to-end before expanding the architecture catalogue.

Prefer a small set of correct, reproducible, tested workflows over dozens of unverified function-object or model options. Every generated result must be traceable to the solver version, case inputs, exact commands, processing configuration, dataset hashes, model configuration, and validation report.

**The final product must behave like a professional scientific research workbench: it should automate repetitive engineering work, expose its assumptions, preserve physical meaning, and make every computational result auditable.**

---

# APPENDIX A — DOCUMENTATION STARTING POINTS

Use official documentation as the primary source. Verify the exact version when implementing; do not rely on this list as proof that a capability is supported in every release.

## OpenFOAM Foundation

- Foundation v14 User Guide — post-processing: https://doc.cfd.direct/openfoam/user-guide-v14/postprocessing
- Foundation v14 CLI post-processing: https://doc.cfd.direct/openfoam/user-guide-v14/post-processing-cli
- Foundation v14 controlDict: https://doc.cfd.direct/openfoam/user-guide-v14/controldict
- Foundation v14 `foamPostProcess` API: https://cpp.openfoam.org/v14/foamPostProcess_8C.html
- Foundation release archive: https://openfoam.org/download/history/

## OpenCFD / ESI / Keysight

- OpenCFD v2606 `postProcess`: https://doc.openfoam.com/2606/tools/post-processing/utilities/postProcess/
- OpenCFD v2606 function objects: https://doc.openfoam.com/2606/tools/post-processing/function-objects/
- OpenCFD v2606 `fieldAverage`: https://doc.openfoam.com/2606/tools/post-processing/function-objects/field/fieldAverage/
- OpenCFD v2606 `forceCoeffs`: https://doc.openfoam.com/2606/tools/post-processing/function-objects/forces/forceCoeffs/
- OpenCFD v2606 `forces`: https://doc.openfoam.com/2606/tools/post-processing/function-objects/forces/forces/
- OpenCFD v2606 `probes`: https://doc.openfoam.com/2606/tools/post-processing/function-objects/sampling/probes/
- OpenCFD release history: https://www.openfoam.com/download/release-history

## Scientific Python and ML/DL

- scikit-learn: https://scikit-learn.org/stable/
- PyTorch: https://pytorch.org/docs/stable/
- PyTorch Geometric: https://pytorch-geometric.readthedocs.io/
- DeepXDE: https://deepxde.readthedocs.io/en/latest/
- NVIDIA PhysicsNeMo: https://docs.nvidia.com/physicsnemo/latest/
- NeuralOperator: https://neuraloperator.github.io/dev/
- PyDMD: https://pydmd.github.io/PyDMD/
- PySINDy: https://pysindy.readthedocs.io/en/stable/
- SALib: https://salib.readthedocs.io/en/stable/
- Optuna: https://optuna.readthedocs.io/
- PyVista: https://docs.pyvista.org/
- ParaView: https://www.paraview.org/documentation/

**Source governance:** Store exact documentation URLs, release identifiers, access/review dates, capability notes, and evidence records in the application's compatibility registry. Re-check links and version claims during each release.
