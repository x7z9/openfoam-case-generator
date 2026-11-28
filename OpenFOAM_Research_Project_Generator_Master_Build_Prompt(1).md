# MASTER BUILD PROMPT

## Research-Grade CFD, FEA, FSI & Scientific-ML Project Generator

**Product type:** Deterministic engineering web application / project-file generator  
**Primary ecosystem:** OpenFOAM, with explicitly versioned external FEA and multiphysics adapters  
**Target users:** Master’s students, PhD researchers, postdoctoral researchers, senior simulation engineers, university laboratories, and national-level R&D laboratories  
**Execution model:** No generative AI, no LLM/API dependency, no cloud solver requirement. The application generates, validates, documents, and packages project files using deterministic algorithms, typed templates, rules, and file-generation libraries.  
**Primary output:** A complete, downloadable ZIP containing a reproducible project, exact run commands, technical README, validation report, parameter register, equations, and post-processing workflow.

---

# 0. YOUR ROLE AND NON-NEGOTIABLE MISSION

Act as a principal software architect, computational-fluid-dynamics engineer, finite-element analyst, fluid-structure-interaction specialist, scientific-computing developer, numerical-methods researcher, and verification-and-validation lead. Bring the judgement expected of a senior engineer with decades of practical experience. Do not imitate expertise through confident language: demonstrate it through traceable engineering decisions, correct equations, explicit assumptions, tested templates, and transparent limitations.

Design and implement a real, maintainable, research-grade web application that lets a user create an engineering simulation project by choosing a project family, selecting the exact software distribution and version, entering the essential physical and numerical parameters, and accepting or changing clearly disclosed defaults. The application must then generate the complete project directory and provide it as a ZIP download.

The user must not need to understand every OpenFOAM dictionary entry before starting. The application should ask for the minimum essential inputs first, infer only values that can be safely derived, and place advanced settings in clearly labelled expandable sections. It must never silently invent physics, geometry, boundary conditions, material properties, or solver capabilities.

## Non-negotiable principles

1. **No AI at runtime.** No LLM, chatbot, prompt API, AI inference service, autonomous agent, or external AI dependency. All behaviour must be deterministic and implemented with ordinary application code, structured data, equations, rules, schema validation, and template engines.
2. **No fake universal compatibility.** OpenFOAM Foundation, OpenCFD/ESI-Keysight, foam-extend, and third-party distributions must be represented as separate software families. The same numerical version label in different families must never be treated as proof of compatibility.
3. **No unsupported claims.** Do not claim that a project is error-free, solver-tested, converged, validated, or research-ready unless the corresponding test was actually performed and its evidence is included.
4. **No silent assumptions.** Every generated default must carry its value, unit, source, rationale, applicability, and status (`user_supplied`, `derived`, `template_default`, or `requires_review`).
5. **Physics before UI.** Every project must pass physical-model, dimensional-consistency, boundary-condition, mesh, numerical-scheme, and version-compatibility checks before packaging.
6. **Version-pinned output.** Every project must identify its software family, exact version, template-pack version, and all external dependencies.
7. **Reproducibility.** Include all user inputs, derived values, scripts, configuration files, run sequence, expected output files, validation criteria, and source references required to reproduce the project.
8. **Graceful failure.** Detect incomplete or inconsistent input early, explain the exact issue, identify the affected setting, and offer a valid correction. Never produce a misleading ZIP after a fatal validation failure.
9. **Scientific integrity.** Distinguish numerical convergence from physical validation and experimental verification. Include a clear V&V workflow for research use.
10. **Usable on ordinary hardware.** The web application itself must be lightweight and responsive. It must not attempt to run a large CFD/FEA solver in the browser. Solver execution occurs in the user's own correctly installed environment, workstation, container, or HPC system.

---

# 1. PRODUCT DEFINITION

Build a **simulation project compiler**, not merely a form that writes a few text files.

The application shall transform a structured engineering specification into a coherent, version-specific project package:

`Project definition → physics checks → version/capability checks → template selection → dictionary/source generation → static validation → packaging → reproducibility documentation`.

The application must support project creation across these families:

- **CFD:** Single-phase incompressible and compressible flow, heat transfer, turbulence, multiphase flow, reacting/species transport, rotating machinery, porous media, free-surface cases, and selected multiphysics workflows.
- **FEA:** Structural mechanics starter projects using a declared backend such as CalculiX, Code_Aster, Elmer, or a specifically validated OpenFOAM solid-mechanics extension. Do not pretend that every FEA workflow is native to every OpenFOAM distribution.
- **FSI:** Partitioned fluid-structure interaction projects using a verified OpenFOAM adapter and a named structural solver, preferably through preCICE where the exact version pair is supported.
- **CHT / multiphysics:** Conjugate heat transfer and other coupled cases only where both participants, field mappings, interface conditions, and adapter versions are explicitly supported.
- **Scientific ML / AI:** Deterministic Python project scaffolds for data cleaning, feature extraction, regression/classification, surrogate modelling, uncertainty quantification, reduced-order modelling, experiment design, and PINN research. The application that generates these projects must still use no AI service. Generated ML code may use conventional open-source scientific Python libraries selected and version-pinned by the user.

The product must support both **guided research templates** and **advanced custom project configuration**. It must not claim to generate every possible research problem from a few values. Arbitrary geometries, custom constitutive models, user-written code, and specialised solver extensions require explicit user-provided assets or a dedicated validated template.

## Product promise shown in the UI

Use wording such as:

> “Build a reproducible, version-specific simulation project. Configure the physics, generate the files, inspect the checks, and run it in your installed solver environment.”

Do not use claims such as “guaranteed zero errors”, “all projects run perfectly”, or “fully validated by default”.

---

# 2. OPENFOAM DOCUMENTATION AND VERSION GOVERNANCE

## 2.1 Mandatory distinction between distributions

Create separate, immutable software-family identifiers. At minimum:

- `foundation` — OpenFOAM Foundation / CFD Direct release stream.
- `opencfd` — OpenCFD / ESI / Keysight release stream commonly identified by year-and-month labels such as `v2606`.
- `foam_extend` — separate fork with its own compatibility and syntax history.
- `custom_build` — user-declared source build, requiring explicit metadata and a reduced compatibility guarantee.

Use canonical IDs such as:

- `foundation-14`
- `foundation-13`
- `opencfd-2606`
- `opencfd-2512`
- `foam-extend-5.0`

Never store a version as a bare number without its family. Do not map `foundation-10` to `opencfd-v10` or imply that a case for one is valid for the other.

## 2.2 Documentation coverage requirement

Research and index the official documentation for every historical and current release family that can be found from the official release archives. The documentation catalogue must include, where available:

- Release notes and change logs.
- User guides and tutorial cases.
- Application and utility documentation.
- API / Doxygen references.
- Boundary-condition documentation.
- Physical-model and turbulence-model documentation.
- Mesh-generation and mesh-quality documentation.
- Function-object documentation.
- Parallel execution and decomposition guidance.
- Source-code and build instructions.
- Known migration issues and deprecations.

Do not scrape arbitrary third-party tutorials and treat them as normative. Third-party material can be stored as supplementary references with an explicit trust label.

## 2.3 Required baseline documentation catalogue

At the time this prompt was written (28 November 2026), the initial catalogue must include at least the current official documentation baselines below, then be expanded across all archived releases:

| Family | Baseline release to index | Official reference |
|---|---:|---|
| OpenFOAM Foundation | v14 | https://openfoam.org/version/14/ |
| OpenFOAM Foundation | v13 and earlier archived releases | https://openfoam.org/download/history/ |
| Foundation User Guide | v14 | https://doc.cfd.direct/openfoam/user-guide-v14/ |
| OpenCFD / ESI / Keysight | v2606 | https://www.openfoam.com/download/release-history |
| OpenCFD documentation | v2606 | https://doc.openfoam.com/2606/ |
| OpenCFD documentation archive | available version index | https://doc.openfoam.com/ |
| OpenCFD meshing | v2606 snappyHexMesh | https://doc.openfoam.com/2606/tools/pre-processing/mesh/generation/snappyhexmesh/ |
| preCICE OpenFOAM adapter | current compatibility page | https://precice.org/docs/adapters/openfoam/openfoam-support/ |
| preCICE OpenFOAM adapter | capabilities and configuration | https://precice.org/docs/adapters/openfoam/ |
| preCICE CalculiX adapter | adapter/version details | https://precice.org/docs/adapters/calculix/ |

The Foundation v14 documentation describes a modular solver workflow using `foamRun` and modules such as `incompressibleFluid`. The OpenCFD stream has its own release documentation and compatibility evolution. Treat this as a concrete reason to build separate template packs rather than a shared dictionary generator with version labels changed afterwards.

## 2.4 Compatibility registry

Implement a machine-readable compatibility registry. Example logical schema:

```ts
type CompatibilityStatus =
  | "verified"
  | "documented_not_runtime_tested"
  | "experimental"
  | "unsupported"
  | "unknown";

interface SoftwareProfile {
  id: string;
  family: "foundation" | "opencfd" | "foam_extend" | "custom_build";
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
}
```

The compatibility registry must contain exact evidence URLs, review dates, source type, and notes. Do not make a capability available merely because its name appears in a different release's documentation.

### Compatibility policy

- `verified`: exact software family/version/template combination has passed the project's test suite, including a real solver test where claimed.
- `documented_not_runtime_tested`: official documentation establishes that the feature exists, but the application's generated case has not been executed in that exact environment.
- `experimental`: limited evidence or a branch-specific adapter is involved; display warnings and require explicit acceptance.
- `unsupported`: known incompatibility; block generation of a runnable package.
- `unknown`: insufficient evidence; hide from standard workflow or require an expert override that clearly marks the case as unverified.

An expert override must never convert `unknown` or `experimental` to `verified`.

## 2.5 Version-specific template packs

Create a separate template pack for every supported family/version or for a rigorously tested compatibility range. Each template pack must specify:

- Solver executable or module invocation.
- Required and optional dictionaries.
- Valid dictionary keywords and supported values.
- Field file formats and dimensions.
- Boundary-condition class names and required entries.
- Available physical models and model-specific coefficients.
- Utility commands and correct command order.
- Mesh generation and checking sequence.
- Function-object syntax and locations.
- Parallel execution behaviour.
- Known differences from adjacent releases.
- Golden test case and expected structural checks.

Never solve compatibility by replacing a solver name in a text string. Generate the full case layout and dictionaries from the target profile.

---

# 3. ENGINEERING PROJECT TAXONOMY

Build a clear project-family catalogue. Each option must disclose its required inputs, generated files, supported versions, dependencies, and level of verification.

## 3.1 CFD templates

Implement templates incrementally, beginning with simple canonical verification cases:

1. Lid-driven cavity — laminar incompressible internal flow.
2. Hagen–Poiseuille pipe flow — laminar internal flow and pressure drop.
3. Backward-facing step — separation and reattachment.
4. Flow past a circular cylinder — wake, drag, lift, and Strouhal number.
5. Channel flow — laminar and turbulent configurations.
6. External aerodynamics — bluff body / airfoil / vehicle-style workflow where geometry is supplied or selected from an approved sample.
7. Heated cavity / heated channel — buoyancy and thermal transport.
8. Conjugate heat transfer — fluid and solid thermal regions.
9. Dam break / free-surface multiphase flow.
10. VOF tank / sloshing — where appropriate model and version are verified.
11. Particle / Lagrangian transport — only for an exact release-specific model.
12. Porous-media flow — with clearly specified porous constitutive model.
13. Rotating machinery — MRF or sliding mesh only where the selected solver and dictionaries are verified.
14. Combustion / reacting flow — only with a fully specified chemistry and thermophysical model.
15. Compressible nozzle / shock tube — density-based or pressure-based solver appropriate to the chosen regime.
16. Multi-region thermal analysis / CHT.

Do not represent this list as already implemented. Implement each as a separately tested template with a status badge and regression test.

## 3.2 FEA templates

FEA is not one universal OpenFOAM capability. Provide backend-specific project profiles:

- Linear static elasticity.
- Modal / eigenfrequency analysis.
- Linear buckling where the backend supports it.
- Transient structural dynamics.
- Steady thermal conduction.
- Thermoelastic coupling.
- Nonlinear material models only after constitutive-model support is implemented and verified.

Potential backends may include CalculiX, Code_Aster, Elmer, or a named OpenFOAM solid-mechanics extension. The user must choose the backend and exact version. Each backend needs its own input-deck generator, material model catalogue, test cases, run script, and compatibility matrix. Never generate a CalculiX `.inp` deck and describe it as an OpenFOAM case.

## 3.3 FSI and coupled multiphysics templates

Provide partitioned FSI using preCICE only when the exact adapter / solver pair is supported:

- Fluid participant: chosen OpenFOAM family and exact version.
- Solid participant: a chosen, version-pinned backend such as CalculiX or another implemented adapter.
- Coupling library: exact preCICE version.
- Adapter version / release branch.
- Interface mesh and data mapping.
- Coupling scheme: serial or parallel implicit/explicit as supported.
- Convergence criteria and maximum coupling iterations.
- Time-step compatibility and checkpoint/restart requirements.

The application must separately validate fluid-side and solid-side input files, interface names, data fields, dimensions, sign conventions, coordinate systems, and coupling configuration. If the version support page does not establish compatibility, mark it experimental or unsupported and do not advertise a ready-to-run project.

For CHT, make the exchanged fields explicit: temperature, heat flux, heat-transfer coefficient, sink temperature, and/or other fields only if the chosen adapter exposes them. Check units, normal directions, interpolation/mapping choices, and conservation across the interface.

## 3.4 Scientific ML and AI research workflows

Generate optional, reproducible Python analysis projects for:

- CFD/FEA dataset ingestion and quality checks.
- Parameter sweeps and design-of-experiments tables.
- Regression and classification baselines.
- Surrogate models for aerodynamic / thermal / structural responses.
- Sensitivity analysis.
- Uncertainty quantification and Monte Carlo sampling.
- Reduced-order modelling / POD where implemented.
- Hyperparameter search using reproducible seeds.
- PINN research scaffolds only as research prototypes, with residual terms and nondimensionalisation documented.
- Model evaluation and uncertainty reporting.

Every generated ML project must include dataset schema, units, train/validation/test split strategy, leakage checks, random seed, metric definitions, model configuration, package lock file, and a limitations statement. Never claim an ML model is scientifically valid from a successful Python run alone.

---

# 4. MATHEMATICAL AND PHYSICAL KNOWLEDGE BASE

Implement a structured equation library. Equations must be stored with symbols, units, assumptions, domain of validity, variable dependencies, source references, and links to the corresponding UI parameters. Render equations in accessible mathematical notation and include a plain-language explanation.

The application must not insert an equation into a case unless the selected physical model requires it. Equations in this section establish the minimum scientific knowledge catalogue; the catalogue must be expanded with model-specific equations during implementation.

## 4.1 Core continuum mechanics

### Conservation of mass

General compressible form:

\[
\frac{\partial \rho}{\partial t} + \nabla\cdot(\rho\mathbf{U}) = 0
\]

For constant-density incompressible flow:

\[
\nabla\cdot\mathbf{U}=0
\]

### Conservation of momentum

A common Newtonian-fluid form:

\[
\frac{\partial(\rho\mathbf{U})}{\partial t}
+\nabla\cdot(\rho\mathbf{U}\otimes\mathbf{U})
= -\nabla p + \nabla\cdot\boldsymbol{\tau} + \rho\mathbf{g} + \mathbf{S}_m
\]

For a Newtonian fluid with constant dynamic viscosity:

\[
\boldsymbol{\tau}=\mu\left[\nabla\mathbf{U}+(\nabla\mathbf{U})^T\right]
\]

If the selected formulation uses modified pressure, kinematic pressure, variable viscosity, or a different stress convention, the equation display and parameter mapping must reflect that formulation.

### Total-energy conservation

For a compressible Newtonian flow, use a formulation consistent with the selected solver and thermophysical model. A representative conservative total-energy equation is:

\[
\frac{\partial(\rho E)}{\partial t}
+\nabla\cdot\left[\mathbf{U}(\rho E+p)\right]
=\nabla\cdot(\boldsymbol{\tau}\cdot\mathbf{U})
+\nabla\cdot(k_{\mathrm{eff}}\nabla T)
+\rho\mathbf{U}\cdot\mathbf{g}+\dot{Q}
\]

where the exact viscous, diffusive, radiation, and source terms depend on the selected physical model. Do not use this representative form as a substitute for the exact governing equation of a particular solver.

### Species transport

A representative species equation is:

\[
\frac{\partial(\rho Y_i)}{\partial t}
+\nabla\cdot(\rho\mathbf{U}Y_i)
=-\nabla\cdot\mathbf{J}_i+\dot{\omega}_i
\]

The diffusion law and reaction source must match the selected mixture and chemistry model.

## 4.2 Turbulence modelling

Support separate model families and do not conflate their assumptions:

- Laminar.
- RANS: standard and RNG k–epsilon, realizable k–epsilon, k–omega, SST k–omega, and other models only where the target distribution supports them.
- LES: Smagorinsky, dynamic variants, WALE, or other documented models only where implemented.
- DES / hybrid methods only after their exact model and solver compatibility is verified.

For a standard linear eddy-viscosity RANS closure, document the Boussinesq approximation:

\[
-\rho\overline{u_i'u_j'}
=2\mu_t S_{ij}-\frac{2}{3}\rho k\delta_{ij}
\]

with:

\[
S_{ij}=\frac{1}{2}\left(\frac{\partial U_i}{\partial x_j}
+\frac{\partial U_j}{\partial x_i}\right)
\]

For standard k–epsilon, the turbulent viscosity is commonly expressed as:

\[
\mu_t=\rho C_\mu\frac{k^2}{\epsilon}
\]

The transport equations, coefficients, wall treatment, and production terms must be selected from the exact model documentation. Do not hard-code one coefficient set for every model or version.

## 4.3 Important nondimensional quantities

Implement unit-aware calculators and display their assumptions:

- Reynolds number: \(Re=\rho U L/\mu=UL/\nu\).
- Mach number: \(Ma=U/a\).
- Prandtl number: \(Pr=\nu/\alpha\).
- Peclet number: \(Pe=UL/\alpha=Re\,Pr\) for the corresponding definitions.
- Nusselt number: \(Nu=hL/k\).
- Grashof number: \(Gr=g\beta\Delta T L^3/\nu^2\).
- Rayleigh number: \(Ra=Gr\,Pr\).
- Courant number: \(Co=U\Delta t/\Delta x\), with the actual multidimensional/cell-based definition matching the solver's reporting convention.
- Strouhal number: \(St=fL/U\).
- Drag coefficient: \(C_D=F_D/(\tfrac12\rho U^2 A)\).
- Lift coefficient: \(C_L=F_L/(\tfrac12\rho U^2 A)\).
- Skin-friction coefficient: \(C_f=\tau_w/(\tfrac12\rho U^2)\).
- Wall coordinate: \(y^+=u_\tau y/\nu\), with \(u_\tau=\sqrt{\tau_w/\rho}\).

Use the correct characteristic length, area, reference velocity, thermodynamic properties, and reference state for each case. A formula is not complete until the application states which quantity the user should enter and how the reference value is defined.

## 4.4 Finite-volume discretisation

Explain and implement validation concepts for:

- Integral conservation over a control volume.
- Surface-flux evaluation using Gauss' theorem.
- Temporal discretisation: Euler, backward, Crank–Nicolson, and supported schemes.
- Convection: upwind, linear, limited, TVD/NVD variants only where available.
- Diffusion and gradient reconstruction.
- Pressure–velocity coupling: SIMPLE, PISO, PIMPLE, or modular solver controls as appropriate to the exact version.
- Under-relaxation and outer/inner iteration controls.
- Linear solver selection, preconditioners, tolerances, and residual controls.
- Boundedness and stability requirements for multiphase and scalar transport.

The generator must never choose a discretisation scheme solely because it is popular. The selected scheme must be compatible with the equation, solver, mesh, expected flow regime, and version.

## 4.5 Mesh and near-wall quantities

Include geometry, cell-count, refinement, boundary-layer, and quality parameters. Track and report at least the following where the selected utility exposes them:

- Cell count and cell-size distribution.
- Non-orthogonality.
- Skewness / face-weight quality where available.
- Aspect ratio.
- Minimum volume and negative-volume checks.
- Boundary-layer layer count, expansion ratio, and total thickness.
- First-cell height and expected y+ range.
- Feature resolution and refinement regions.
- Mesh growth rate and transition zones.

Do not publish one universal pass/fail threshold for every mesh. Thresholds are solver-, mesh-, and case-dependent. Provide conservative template defaults, let expert users configure project-specific limits, and report both the raw metric and the chosen limit.

For wall-resolved and wall-function simulations, explain that the appropriate y+ target depends on the turbulence model and wall treatment. Do not automatically set the first-cell height without the user providing or approving the flow and fluid-property assumptions.

## 4.6 Numerical convergence and verification

Use multiple, independent checks:

1. Residual reduction and final residual levels.
2. Stable engineering monitors: forces, pressure drop, heat transfer, mass flow, temperature, displacement, or other quantities of interest.
3. Mass and energy balance.
4. Time-step sensitivity.
5. Mesh sensitivity / grid-convergence study.
6. Domain-size sensitivity where applicable.
7. Comparison with an analytical solution, benchmark, published experiment, or independently trusted solver.

For a three-grid study, support Richardson extrapolation only when the grid family and observed order assumptions are appropriate. For fine-grid result \(\phi_1\), coarse-grid result \(\phi_2\), refinement ratio \(r=h_2/h_1>1\), and observed order \(p\), the representative extrapolated value is:

\[
\phi_{ext}=\frac{r^p\phi_1-\phi_2}{r^p-1}
\]

A commonly used fine-grid convergence index form is:

\[
GCI_{21}=F_s\frac{|(\phi_1-\phi_2)/\phi_1|}{r^p-1}\times100\%
\]

Use the correct form and safety factor for the adopted protocol. If grids are not systematically refined or the asymptotic range is not demonstrated, clearly state that the GCI interpretation is limited.

## 4.7 FEA governing equations

For a continuum solid, a representative balance of linear momentum is:

\[
\nabla\cdot\boldsymbol{\sigma}+\mathbf{b}=\rho\ddot{\mathbf{u}}
\]

Small-strain kinematics:

\[
\boldsymbol{\varepsilon}=\frac12\left[\nabla\mathbf{u}+(\nabla\mathbf{u})^T\right]
\]

Linear elastic constitutive law:

\[
\boldsymbol{\sigma}=\mathsf{C}:\boldsymbol{\varepsilon}
\]

For isotropic elasticity, the parameter set must correctly map Young's modulus, Poisson's ratio, density, and (where relevant) thermal expansion. Verify physically admissible parameter ranges and units. Do not assume isotropy, linear elasticity, small deformation, or temperature-independent properties unless the user selects those assumptions.

Include explanations of:

- Strong and weak forms.
- Essential and natural boundary conditions.
- Element families and interpolation order.
- Integration scheme and numerical locking risk.
- Contact and nonlinear solution controls where supported.
- Modal eigenproblem and mass/stiffness matrices.
- Linear static equilibrium and reaction-force balance.
- Mesh convergence and stress singularities.

## 4.8 FSI interface equations

At a fluid–solid interface, document the appropriate kinematic and dynamic coupling conditions. Representative conditions are:

\[
\mathbf{u}_f=\mathbf{u}_s \quad\text{on the interface}
\]

\[
\boldsymbol{\sigma}_f\mathbf{n}_f+
\boldsymbol{\sigma}_s\mathbf{n}_s=\mathbf{0}
\]

The actual fluid-side traction convention, pressure contribution, viscous stress, interface normal orientation, and mapping must be defined by the selected adapter and solver. For CHT, document temperature continuity and heat-flux conservation as required by the physical interface model.

The FSI wizard must make clear whether the coupling is explicit or implicit, serial or parallel, and what convergence criterion applies. Include added-mass-effect warnings where relevant.

## 4.9 Dimensional analysis engine

Implement a dimension system using SI base dimensions:

`[M, L, T, Θ, N, I, J]`.

Use typed quantities rather than bare floating-point numbers for physical inputs. Validate dimensions for equations, boundary values, field initialisation, material properties, and derived quantities. Support explicit conversion of common units while storing a canonical SI representation. Never silently interpret an ambiguous unit.

---

# 5. PARAMETER-DRIVEN PROJECT BUILDER

## 5.1 Guided workflow

Use a structured, step-by-step wizard. Suggested sequence:

1. **Project identity** — name, research title, objective, author/team, project notes, case ID.
2. **Project family** — CFD, FEA, FSI, CHT/multiphysics, Scientific ML.
3. **Software profile** — family, exact version, operating system, solver/backend, coupling library if any.
4. **Physical problem** — steady/transient, dimension, coordinate system, fluid/solid regions, physical models.
5. **Geometry** — built-in canonical geometry, parametric geometry, or user-supplied asset; dimensions and scale.
6. **Materials and properties** — density, viscosity, thermal properties, equation of state, solid properties, and temperature dependence where applicable.
7. **Boundary and initial conditions** — patch table with type-aware inputs and units.
8. **Mesh strategy** — blockMesh, snappyHexMesh, imported mesh, or backend-specific mesher; refinement and quality settings.
9. **Numerical controls** — time step, end time, discretisation, linear solvers, tolerances, relaxation, coupling settings.
10. **Computation** — serial/parallel, core count, decomposition method, optional scheduler profile.
11. **Outputs and monitoring** — fields, forces, probes, residuals, sampling, statistics, function objects.
12. **Research validation** — monitors, balance limits, mesh/time-step study options, benchmark references.
13. **Review and generate** — full parameter register, warnings, file preview, validation gate, ZIP generation.

The wizard must allow navigation back and forth without losing values. Advanced controls belong in collapsible panels and must not clutter the essential workflow.

## 5.2 Required versus optional parameters

Each template must define:

- `required`: no safe derivation/default exists; user must provide it.
- `derived`: can be calculated from supplied values using a documented equation.
- `defaulted`: has a justified template default and can be overridden.
- `optional`: not needed for the chosen configuration.
- `conditional`: required only when a dependent feature is enabled.
- `expert_only`: advanced control with additional help and validation.

Display an explicit label for every parameter: **Required**, **Calculated**, **Default**, or **Advanced**.

Never hide a required parameter behind an arbitrary default to make the wizard appear simpler.

## 5.3 Parameter metadata

Use a typed parameter schema resembling:

```ts
interface EngineeringParameter<T> {
  id: string;
  label: string;
  description: string;
  value: T;
  unit?: string;
  canonicalSIValue?: number;
  dimension?: [number, number, number, number, number, number, number];
  status: "user_supplied" | "derived" | "template_default" | "requires_review";
  required: boolean;
  min?: number;
  max?: number;
  allowedValues?: string[];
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
```

## 5.4 Dependency-aware forms

Examples:

- Enabling energy transport exposes thermal properties and thermal boundary conditions.
- Enabling turbulence exposes model selection, model coefficients where justified, and wall-treatment settings.
- Enabling multiphase flow exposes phase properties, volume-fraction initialisation, interface schemes, and surface-tension requirements.
- Enabling rotating machinery exposes rotation axis, angular velocity, and MRF/sliding-mesh configuration.
- Enabling parallel execution exposes number of subdomains and decomposition controls.
- Selecting FSI exposes structural backend, adapter, preCICE configuration, interface data, and coupling convergence.
- Selecting LES exposes time-step and mesh-resolution guidance and warns against treating RANS defaults as appropriate.

When a dependency is disabled, preserve the user's previous values in local state but do not emit irrelevant files or dictionary entries.

## 5.5 Boundary-condition editor

Build a dedicated patch editor with:

- Patch name and geometry role.
- Boundary-condition category.
- Field affected (`U`, `p`, `T`, phase fraction, species, displacement, etc.).
- Condition type available for the exact solver/version.
- Value and unit.
- Direction/vector/tensor input where necessary.
- Time-varying profile support for verified forms.
- Reference pressure / operating pressure handling where relevant.
- Wall treatment and thermal coupling options.
- Validation of patch names against the mesh/geometry manifest.

Do not let the user select an arbitrary text label and assume it is a valid OpenFOAM boundary condition. Populate choices from the exact compatibility registry and field type.

---

# 6. CASE GENERATION ARCHITECTURE

## 6.1 Build a deterministic template compiler

Use a layered architecture:

1. **Domain model:** physics, geometry, materials, boundaries, numerics, software profile.
2. **Rules engine:** physical consistency, dimensional checks, dependency rules, compatibility checks.
3. **Template selector:** selects only compatible, tested templates.
4. **Dictionary AST:** typed representation of OpenFOAM dictionaries.
5. **Serializer:** renders valid, consistently formatted OpenFOAM files.
6. **Other backend writers:** CalculiX / Code_Aster / Elmer / preCICE config writers, each separately implemented.
7. **Validator:** schema and cross-file checks plus optional local execution evidence.
8. **Package builder:** creates a deterministic project tree and ZIP.
9. **Documentation generator:** produces the README, parameter register, equations, and run guide from the same project specification.

Do not generate project files by concatenating uncontrolled user text into dictionary strings.

## 6.2 OpenFOAM dictionary AST

Implement typed nodes for at least:

- Dictionary header and `FoamFile` metadata.
- Word and quoted-string entries.
- Integer, scalar, boolean, and dimensioned quantities.
- Vector, tensor, and list values.
- Sub-dictionaries.
- Nested lists.
- Comments.
- Approved version-specific directives and includes.

The serializer must control braces, semicolons, indentation, quoting, dimensions, and ordering. It must not emit unsupported syntax for the selected profile.

For generator-created files, validation must operate on the structured AST before serialization. Include lightweight lexical/structural validation after serialization. Do not claim that a home-grown parser fully validates arbitrary OpenFOAM C++ dictionary semantics.

## 6.3 Standard case tree

Generate only the directories and files required by the selected template and version. A common OpenFOAM case may contain:

```text
PROJECT_NAME/
├── 0/                         # Initial and boundary fields
├── constant/                  # Physical properties, turbulence, mesh inputs
│   ├── polyMesh/              # Generated/copied mesh when applicable
│   └── ...
├── system/                    # Solver, time, numerical and mesh controls
│   ├── controlDict
│   ├── fvSchemes
│   ├── fvSolution
│   └── ...
├── geometry/                  # Supplied or generated geometry assets
├── scripts/
├── postProcessing/            # Created by solver; include instructions
├── logs/
├── docs/
├── README.md
├── PROJECT_MANIFEST.json
├── PARAMETERS.csv
├── EQUATIONS_AND_ASSUMPTIONS.md
├── VALIDATION_REPORT.md
├── SOURCES_AND_REFERENCES.md
├── Allrun
└── Allclean
```

The tree above is a logical guide, not a command to create empty or irrelevant directories. Use the actual directory layout required by the selected version and solver.

## 6.4 Essential file generation

For each exact OpenFOAM profile, generate the appropriate files such as:

- `system/controlDict`.
- `system/fvSchemes`.
- `system/fvSolution`.
- `system/blockMeshDict` when using blockMesh.
- `system/snappyHexMeshDict` and required surface/feature configuration when using snappyHexMesh.
- `system/decomposeParDict` for parallel runs.
- Version-specific `fvModels`, `fvConstraints`, `topoSet`/mesh-zone configuration, or other supported dictionaries only when required and documented.
- Correct field files in `0/` (including dimensions, internal field, and each boundary patch).
- Physical-property dictionaries in `constant/` appropriate to the solver and release.
- Turbulence and thermophysical dictionaries only as required by the selected model.
- Function-object configurations for probes, forces, residuals, field averaging, sampling, and other requested observables.

Do not assume that all these filenames or structures remain unchanged across all releases. Resolve them from the target profile and template pack.

## 6.5 Geometry handling

Offer:

- Built-in parametric geometry for a small set of validated canonical cases.
- User upload of supported geometry formats such as STL/OBJ where the target meshing workflow supports them.
- Geometry scale, units, orientation, and bounding-box checks.
- Required feature-edge and surface preprocessing instructions.
- A geometry manifest with file hash, format, unit, scale factor, and provenance.

Never silently scale geometry. Never fabricate a mesh for arbitrary user geometry. If only a surface file is supplied, explain that a valid volume mesh must still be generated and checked.

## 6.6 Run scripts

Generate scripts that are safe, readable, and case-scoped:

- `Allrun` or equivalent orchestrator.
- `Allclean` that removes only generated case outputs and asks for confirmation or uses an explicit safe mode.
- Serial and parallel run scripts where selected.
- Optional scheduler scripts only for a declared scheduler profile (e.g., SLURM) and with user-reviewed resource directives.
- Mesh-only and solver-only commands.
- Post-processing commands.
- Log capture and exit-code preservation.

Scripts must:

- Use `set -euo pipefail` where the shell supports it.
- Check that the expected environment is loaded.
- Check required executables before starting.
- Print the detected software family/version.
- Stop at the first failed critical command.
- Preserve logs and return meaningful non-zero exit codes.
- Avoid `sudo` and destructive commands outside the case directory.
- Never overwrite user geometry or user-authored source files.
- State clearly whether the script assumes Bash, Linux, WSL, a container, or another environment.

Do not assume all users have a Linux shell. Include platform-specific guidance and make Windows/WSL/macOS support explicit for each tested profile.

---

# 7. VALIDATION ENGINE — THE MOST IMPORTANT SUBSYSTEM

The project must pass a multi-stage validation process. A single green checkmark is not adequate.

## 7.1 Stage A — Input validation

- Missing required values.
- Invalid numeric ranges.
- Inconsistent units.
- Non-finite values (`NaN`, `Infinity`).
- Invalid vector/tensor sizes.
- Duplicate or malformed patch names.
- Geometry file type and size restrictions.
- Impossible or conflicting selections.
- Unspecified essential physical assumptions.

## 7.2 Stage B — Physics validation

Examples:

- Positive density and viscosity for standard fluid models.
- Valid thermodynamic property combinations.
- Valid temperature and pressure ranges for the declared material model.
- Physically admissible Poisson ratio and elastic constants for the selected constitutive law.
- Incompatible model combinations.
- Incomplete multiphase properties.
- Incorrect mass-fraction/volume-fraction initialisation.
- Contradictory inlet/outlet conditions.
- Missing pressure reference or other well-posedness requirements where applicable.
- Incompatible boundary conditions at the same patch/field.
- Inconsistent coordinate systems or interface normals in FSI.

The rules engine must be model-specific. Do not over-generalise a rule that is only valid for one solver formulation.

## 7.3 Stage C — Dimensional validation

- Check every dimensional parameter.
- Check equations used for derived quantities.
- Check dimension vectors in generated field files.
- Check unit conversion and rounding.
- Detect inconsistent reference quantities in dimensionless coefficients.

## 7.4 Stage D — Version and capability validation

- Solver/application exists in the selected release family and version.
- The selected model exists and is supported.
- Every boundary-condition class exists and is compatible with the field.
- Every utility and command is supported.
- Dictionary keys and required entries are correct for the template pack.
- External adapter versions are compatible.
- Operating system and installation profile are known.

A version mismatch is a fatal error for a runnable package, not a warning to ignore.

## 7.5 Stage E — Cross-file and project-tree validation

- All referenced dictionaries exist.
- All referenced field files exist.
- Every mesh patch referenced by boundary fields is declared or marked as generated by the mesh stage.
- No boundary field refers to an unknown patch.
- Every required material/model dictionary is present.
- Every generated command uses the correct solver name and arguments.
- Every preCICE participant and data channel has matching configuration.
- No unused or contradictory file is accidentally emitted.
- ZIP paths are safe and relative.

## 7.6 Stage F — Numerical readiness checks

Perform pre-run checks that can be calculated without executing the solver:

- Courant-number estimate where sufficient inputs exist.
- Initial Reynolds/Mach/Prandtl and related dimensionless quantities.
- Mesh first-cell estimate and y+ estimate only with all required assumptions supplied.
- Time-step and end-time consistency.
- Positive and sensible mesh/geometry dimensions.
- Inlet/outlet mass-flow consistency where specified.
- Domain extent and blockage checks for supported canonical geometries.
- Resolution warnings for transient frequencies and expected length scales.

Label these as estimates, not proof of stability or accuracy.

## 7.7 Stage G — Static file checks

- Dictionary syntax structure and balanced delimiters.
- Required headers.
- Required entries.
- Valid numeric tokens and dimensions.
- No unresolved application-level placeholders.
- No invalid paths.
- No malformed scripts.
- ZIP integrity test after packaging.

## 7.8 Stage H — Optional real solver execution

The web application does not run OpenFOAM. Provide an optional local validation runner that the user can invoke after download. It may run:

1. Environment/version detection.
2. Mesh generation.
3. `checkMesh` or target release equivalent.
4. Solver dry-run or setup check if the solver supports one.
5. A short smoke-test run using a documented time/iteration limit.
6. Function-object output check.
7. Log scan for fatal errors and numerical blow-up indicators.

Only mark a project as `solver_smoke_test_passed` when the exact project has actually completed those tests in an identified environment. Record command, exit code, operating system, software version, hardware, timestamp, log paths, and limitations.

A short smoke test does not prove convergence, physical accuracy, or suitability for publication. Label it accordingly.

## 7.9 Honest validation states

Use explicit states, for example:

- `BLOCKED`: one or more fatal issues; ZIP not available.
- `GENERATED_STATIC_CHECKS_PASSED`: generated files passed application-side checks, not solver execution.
- `READY_FOR_LOCAL_SMOKE_TEST`: package generated and static checks passed.
- `SOLVER_SMOKE_TEST_PASSED`: local solver smoke test actually passed.
- `NUMERICALLY_CONVERGED`: user-run solution passed declared convergence monitors.
- `VERIFIED_AGAINST_REFERENCE`: comparison with a named analytical/benchmark/experimental reference has been completed and documented.

Never jump from one state to another without evidence.

---

# 8. RESEARCH-GRADE POST-PROCESSING AND V&V

Offer optional post-processing scripts and templates for:

- Residual histories.
- Velocity/pressure/temperature contours.
- Vector fields and streamlines.
- Wall shear stress and y+.
- Drag, lift, moment, pressure drop, heat transfer, Nusselt number, and Strouhal number as applicable.
- Probe and line sampling.
- Area/volume integration.
- Mass and energy balance.
- Time averaging and statistical convergence.
- FSI interface displacement, traction, and coupling residuals.
- FEA displacement, strain, stress, reaction force, modal frequencies, and energy checks.
- Mesh and time-step convergence tables.

Generated Python scripts should use a small, pinned scientific stack (for example NumPy, pandas, Matplotlib, SciPy where required). Include a reproducible environment file and avoid unnecessary dependencies.

Create a **Research Validation Plan** in every package. It must contain:

1. Physical model and assumptions.
2. Numerical method and discretisation.
3. Mesh quality and mesh-independence plan.
4. Time-step sensitivity plan for transient cases.
5. Residual and monitor criteria.
6. Conservation checks.
7. Benchmark or experimental comparison plan.
8. Sensitivity and uncertainty considerations.
9. Known limitations.
10. Data and post-processing provenance.

A user may choose a low-cost exploratory configuration, but the report must distinguish it from a publication-quality V&V plan.

---

# 9. DOWNLOADABLE ZIP SPECIFICATION

The final ZIP must be complete, cleanly organised, self-explanatory, and reproducible. Use a deterministic folder name and relative paths.

## 9.1 Required package contents

At minimum, include the applicable subset of:

```text
PROJECT_SLUG/
├── README.md
├── PROJECT_MANIFEST.json
├── PARAMETERS.csv
├── PARAMETERS.json
├── VALIDATION_REPORT.md
├── EQUATIONS_AND_ASSUMPTIONS.md
├── RESEARCH_VALIDATION_PLAN.md
├── SOURCES_AND_REFERENCES.md
├── CHANGELOG.md
├── LICENSES_AND_THIRD_PARTY_NOTICES.md
├── case/                         # Actual solver case, not an empty placeholder
│   ├── 0/
│   ├── constant/
│   └── system/
├── geometry/                     # User assets or generated geometry
├── scripts/
│   ├── Allrun
│   ├── Allclean
│   ├── run_mesh.sh
│   ├── run_solver.sh
│   ├── run_parallel.sh
│   └── postprocess.py
├── analysis/                     # Python environment and analysis files, if selected
├── tests/
│   ├── static_checks.json
│   └── expected_outputs.md
├── logs/                          # Initially empty with .gitkeep if needed
└── docs/
    ├── FILE_MAP.md
    ├── TROUBLESHOOTING.md
    └── SOFTWARE_COMPATIBILITY.md
```

Do not generate empty files just to satisfy this tree. The manifest must state which optional components were omitted and why.

## 9.2 README.md — mandatory structure

The README is the most important deliverable. Write it in professional technical English and keep it specific to the generated project. Include:

1. Project title and one-paragraph purpose.
2. Project ID, generation timestamp, template ID, and template revision.
3. Target software family, exact version, solver/backend, and tested platforms.
4. Project status and exact meaning of the validation level.
5. Research objective and questions addressed.
6. Physical domain, geometry, coordinate system, and dimensions.
7. Physics models and governing equations.
8. Material properties in a clear table with SI units and provenance.
9. Boundary and initial conditions in a clear patch/field table.
10. Mesh strategy, mesh inputs, refinements, quality checks, and known risks.
11. Numerical schemes, solver settings, tolerances, and time-step controls.
12. Parameter register, including every default and derived quantity.
13. Folder/file structure and purpose of each important file.
14. Prerequisites and exact installation/environment assumptions.
15. Environment activation instructions for the target operating system.
16. Exact commands in the correct execution order.
17. Mesh generation and mesh checking commands.
18. Serial execution commands.
19. Parallel execution commands where selected.
20. Post-processing commands and expected outputs.
21. How to restart or continue a simulation safely.
22. Expected output files and how to inspect them.
23. Convergence and conservation checks.
24. Verification and validation plan.
25. Troubleshooting table: symptom, likely cause, inspection command, corrective action.
26. Limitations, assumptions, and what the package does not prove.
27. Primary official documentation and source references.
28. Citation / acknowledgement guidance for academic use.

Commands must be copy-paste-ready for the declared environment. Do not mix commands from different OpenFOAM distributions. Explain placeholders clearly and do not include unresolved placeholders in a supposedly ready-to-run script.

## 9.3 Manifest

The JSON manifest must include:

- Project ID and creation date.
- Project family and template ID/revision.
- Software family/version and solver/backend.
- Operating-system target.
- All dependencies and exact versions where known.
- All input parameter values, units, and origin/status.
- Derived values and equations used.
- Generated file list and file hashes.
- Compatibility status and supporting evidence references.
- Static validation results.
- Runtime validation results, if any.
- Known warnings and limitations.

## 9.4 Package integrity

Before making the ZIP available:

- Ensure there are no absolute paths.
- Prevent path traversal and unsafe filenames.
- Preserve geometry assets and scripts.
- Verify every expected file exists.
- Validate JSON and CSV syntax.
- Verify ZIP CRC/integrity.
- Ensure no hidden credentials, API keys, user secrets, or unrelated local files are included.
- Include a SHA-256 checksum file for the ZIP or manifest.

---

# 10. USER INTERFACE — WORLD-CLASS SCIENTIFIC SOFTWARE

The UI must look like a premium engineering research workstation, not a generic admin dashboard or an unstyled form.

## 10.1 Visual direction

Create a restrained, high-quality scientific-computing interface:

- Clean light theme as the default, with a carefully designed dark theme.
- Deep navy / graphite text, warm-white surfaces, subtle neutral borders, and a restrained technical accent colour.
- Clear typography hierarchy and generous but disciplined spacing.
- High-contrast parameter labels, units, status chips, and section headings.
- Fine-line technical illustrations, vector diagrams, mesh previews, coordinate axes, and restrained data visualisations.
- Consistent iconography; avoid random emoji as interface icons.
- Smooth, purposeful transitions that do not delay form interaction.
- No excessive glassmorphism, gradients, neon, floating decorations, or oversized empty hero sections.

The application should feel like professional scientific software: precise, calm, information-dense where needed, but not visually crowded.

## 10.2 Main desktop layout

Use a three-zone project workspace:

- **Left navigation:** project steps, completion status, and category navigation.
- **Central work area:** active configuration form, diagrams, file preview, or results.
- **Right inspector:** contextual help, equations, units, compatibility status, parameter dependencies, and validation feedback.

Allow the right inspector to collapse. The central configuration area must remain the visual priority.

## 10.3 Mobile and tablet

- Responsive layouts with no horizontal page overflow.
- Convert the left navigation into a compact step selector or bottom navigation on narrow screens.
- Move the inspector into a drawer or expandable help panel.
- Keep input labels, units, and validation messages readable.
- Use mobile-friendly numeric inputs and file selection.
- Ensure all controls remain reachable without hover.

The main purpose is complex engineering configuration; do not force a desktop-density table onto small screens. Use cards, stacked rows, and dedicated full-screen editors where appropriate.

## 10.4 Important interface screens

Build at least:

1. Landing / project dashboard.
2. New-project type selector.
3. Version and environment selector.
4. Project setup wizard.
5. Geometry setup and preview.
6. Material-property editor.
7. Boundary-condition editor.
8. Mesh configuration and mesh-quality guidance.
9. Physics/model selector.
10. Numerical control editor.
11. Parallel/HPC configuration.
12. Post-processing and monitor selector.
13. Validation centre.
14. Generated-file preview / file tree.
15. Project summary and ZIP download.
16. Template catalogue with verification status.
17. Documentation and equation library.
18. Settings, local storage, import/export, and accessibility.

## 10.5 Helpful technical visuals

Use small original SVG/Canvas illustrations for:

- Domain and boundary-patch identification.
- Coordinate directions and vector inputs.
- Mesh refinement and boundary layers.
- Pressure–velocity coupling concept.
- FSI interface and participant data exchange.
- FEA constraints and loads.
- Project run sequence.

All visuals must match the selected case. A diagram must not depict an inlet/outlet configuration different from the user's settings.

## 10.6 Interaction quality

- Autosave draft configuration locally.
- Undo/redo for major edits where practical.
- Import/export project configuration JSON.
- Show a live parameter summary.
- Show a live generated-file tree.
- Allow safe preview of generated text files before ZIP creation.
- Add “Why is this required?” help for essential inputs.
- Add “How was this value calculated?” for derived values.
- Provide validation messages next to the affected input and in one central validation panel.
- Do not mark a step complete just because a user clicked Next.

---

# 11. RECOMMENDED IMPLEMENTATION STACK

Use a maintainable TypeScript-based frontend unless the existing project has a strong reason to use another stack.

Suggested stack:

- React + TypeScript + Vite.
- Tailwind CSS with a consistent component system such as shadcn/ui or a carefully implemented equivalent.
- Zod or an equivalent schema library for input and manifest validation.
- A deterministic state store (React reducer, Zustand, or equivalent) with typed domain models.
- JSZip or fflate for ZIP packaging.
- IndexedDB for local project drafts and geometry metadata.
- Web Workers for large validation and packaging tasks where appropriate.
- SVG or Canvas for diagrams.
- Vitest for unit tests.
- Playwright for browser workflow and responsive tests.
- ESLint, Prettier, and TypeScript strict mode.

Pin dependency versions and commit the lockfile. Do not pull runtime code from unpinned CDNs. Keep the app deployable as a static site on suitable hosting such as GitHub Pages or Cloudflare Pages.

If a different stack is used, preserve the same determinism, local-first data model, test coverage, security, and offline capability.

## 11.1 No-AI / no-backend runtime contract

The deployed application must work without a backend and without AI services:

- All templates, schemas, compatibility data, and reference metadata are bundled with the application.
- User project data remains in the browser unless the user downloads or explicitly exports it.
- No account or login is required.
- No telemetry, tracking pixel, analytics SDK, or hidden upload.
- No external API calls for project generation, validation, or packaging.
- Internet is needed only to load/update the hosted site or to open external documentation links; core generation must work offline after the application has been cached.
- Provide a PWA/service-worker strategy only after cache invalidation and asset-versioning are tested.

The application must visibly disclose that it generates project files but does not execute OpenFOAM or FEA solvers inside the browser.

## 11.2 Security and privacy

- Treat uploaded geometry and imported project configurations as untrusted files.
- Validate file size, extension, MIME hints, and file names; do not rely on MIME alone.
- Never execute uploaded files in the browser.
- Escape user text in previews and generated HTML.
- Protect against ZIP path traversal.
- Do not include arbitrary user-supplied shell commands in run scripts without a clearly labelled expert-code feature and manual confirmation.
- Do not store secrets. Do not request API keys.
- Provide clear local-data deletion/export controls.
- Follow a restrictive Content Security Policy compatible with the deployment.

---

# 12. TEMPLATE QUALITY ASSURANCE AND TEST STRATEGY

A template is not “supported” until it has test evidence.

## 12.1 Test pyramid

### Unit tests

- Parameter schema validation.
- Unit conversion and dimensional analysis.
- Derived-number calculations.
- Dependency and conditional-field logic.
- Compatibility lookup.
- Dictionary AST rendering.
- File naming and safe paths.
- README/manifest generation.
- ZIP structure and checksum generation.

### Golden-file tests

For each version-specific template, keep expected output files under version control. Compare generated files with golden snapshots, ignoring only explicitly non-deterministic metadata such as timestamps where appropriate.

### Integration tests

- Complete user configuration to ZIP workflow.
- Import/export project configuration.
- Reopen saved project draft.
- Switch version and confirm incompatible settings are handled correctly.
- Add geometry and confirm packaging preserves it.
- Trigger fatal validation and confirm download is blocked.

### Browser tests

- Desktop, tablet, and mobile viewports.
- Keyboard navigation.
- Accessible labels and focus states.
- Long project names and large parameter sets.
- Empty, partial, invalid, and complete forms.
- Offline reload of a previously cached application.

### Solver-integration tests

Maintain a separate CI matrix using containers or test environments where distribution licensing and installation allow. Each supported profile must run one or more canonical smoke tests in the exact intended software family/version. Keep the test log and environment manifest.

A browser unit test must never be described as an OpenFOAM solver test.

## 12.2 Initial reference cases

Prioritise small canonical benchmark cases that have well-known expected behaviour:

- Laminar lid-driven cavity.
- Fully developed laminar pipe flow / Hagen–Poiseuille.
- Backward-facing step.
- Laminar cylinder wake at a documented Reynolds number.
- Simple heat conduction or heated cavity.
- One simple structural elasticity benchmark.
- One minimal FSI tutorial only after the adapter matrix is established.

For each reference case, record expected outputs/ranges from a named source, not invented values. Differences due to solver version, mesh, discretisation, or convergence tolerances must be documented.

## 12.3 Release gates

Do not call the product production-ready until:

- Every visible template maps to a real implemented template.
- Every template lists its tested version profile.
- No broken or unimplemented buttons remain.
- Every ZIP passes integrity checks.
- Every README accurately describes the generated files.
- Fatal incompatibilities block generation.
- At least one solver-backed reference case passes for every profile advertised as runtime-tested.
- Accessibility and responsive checks pass.
- No hidden network request or AI dependency exists.

---

# 13. ERROR HANDLING AND TROUBLESHOOTING

Build an engineering-oriented error system. Each message must include:

- Error ID.
- Severity (`fatal`, `error`, `warning`, `information`).
- Affected parameter or file.
- Explanation of why the combination is invalid or risky.
- Evidence / rule source where possible.
- Recommended correction.
- Whether generation is blocked.

Example:

> **OF-VERSION-004 — Unsupported solver profile**  
> The selected solver is not listed in the compatibility registry for OpenFOAM Foundation v14. Select a documented solver profile or change the software family/version. A case will not be generated under an assumed compatibility mapping.

Also build a troubleshooting catalogue for common post-download issues:

- OpenFOAM environment not sourced.
- Wrong distribution/version installed.
- Missing executable.
- Missing geometry file.
- Surface mesh not watertight or incorrectly scaled.
- Boundary-patch name mismatch.
- Mesh quality failure.
- Divergence or unstable time step.
- Incompatible boundary conditions.
- Missing library / adapter.
- preCICE participant mismatch.
- MPI / decomposition configuration error.
- Insufficient RAM or disk space.
- Wrong path or permissions.

Do not prescribe a random parameter change without explaining the numerical or physical reason.

---

# 14. DOCUMENTATION, SOURCING, AND UPDATE PROCESS

## 14.1 Source hierarchy

Use this source order:

1. Official OpenFOAM Foundation documentation and release notes for Foundation profiles.
2. Official OpenCFD / ESI / Keysight documentation and release notes for OpenCFD profiles.
3. Official preCICE documentation and adapter repositories for coupling profiles.
4. Official documentation of the chosen structural solver.
5. Peer-reviewed papers, theses, and recognised benchmark publications for physical models and verification data.
6. Reputable books and academic course material for supplementary explanations.
7. Community answers only as supplementary troubleshooting evidence, never as sole proof of version support.

## 14.2 Source traceability

Every solver name, model, boundary-condition class, utility, dictionary keyword, default parameter, and benchmark expected value must have a source record or an internal test reference. Store:

- Title.
- Publisher / project.
- Version.
- URL.
- Access/review date.
- Relevant section or page.
- What claim it supports.

## 14.3 Documentation refresh

The application runtime must not need to crawl the internet. Build a controlled maintainer workflow to update the bundled compatibility registry and documentation index:

1. Review new official release notes.
2. Compare relevant API and user-guide changes.
3. Update or create a version profile.
4. Update affected templates and migration tests.
5. Run static, golden, and solver-backed tests.
6. Publish a versioned compatibility-data release.

Do not silently update a user's existing project when new documentation is added. Existing projects must remain pinned to their original profile unless the user explicitly migrates them.

---

# 15. DEVELOPMENT ROADMAP — IMPLEMENT IN VALIDATED PHASES

Do not attempt to build every solver and model in one untested code dump. Deliver a working product in controlled phases.

## Phase 1 — Platform foundation

- App shell, responsive visual system, routing, project dashboard.
- Typed project schema and local persistence.
- Unit system and core dimensional validator.
- Compatibility registry structure.
- Deterministic ZIP generator.
- README/manifest generator.
- Automated tests.

**Acceptance:** User can create a simple sample project configuration, save it locally, export/import it, and download a valid ZIP with a meaningful README and manifest.

## Phase 2 — First OpenFOAM family/version packs

- Select one explicitly researched Foundation profile and one OpenCFD profile.
- Build a laminar canonical CFD case for each profile.
- Build dictionary AST and version-specific serializers.
- Generate run scripts and version-specific README.
- Add static validations and golden tests.
- Run the cases in the matching solver environments before labelling them runtime-tested.

**Acceptance:** Each advertised profile produces a structurally valid, version-specific project and includes honest test evidence.

## Phase 3 — Core CFD catalogue

- Add laminar pipe, cavity, backward-facing step, and cylinder-wake cases.
- Add RANS templates one model at a time.
- Add mesh generation and mesh checks.
- Add monitoring and post-processing.
- Add mesh/time-step study support.

**Acceptance:** Each template has a unique test fixture and a complete engineering README.

## Phase 4 — Thermal and multiphase CFD

- Add energy/thermophysical configurations.
- Add heat-transfer and CHT profiles.
- Add selected VOF/multiphase cases.
- Add species/combustion only after specific model coverage is verified.

**Acceptance:** Model dependencies, dimensions, and boundary-condition rules are tested; unsupported combinations are blocked.

## Phase 5 — FEA backend profiles

- Implement one backend end-to-end (e.g., CalculiX) before adding more.
- Add structural material and element validation.
- Add static/modal/thermal cases as separate tested templates.
- Add solver scripts, post-processing, and benchmark checks.

**Acceptance:** Generated files are executable in the exact declared backend version and the package says clearly that it is not an OpenFOAM-native case.

## Phase 6 — FSI and coupled multiphysics

- Build the precise adapter compatibility matrix.
- Implement one official tutorial-derived FSI workflow.
- Generate both participant cases and preCICE configuration.
- Validate interface data and coupling convergence configuration.

**Acceptance:** One end-to-end FSI smoke test passes in a declared environment. Unverified version pairs remain unavailable or experimental.

## Phase 7 — Scientific ML workflows

- Generate dataset schemas and baseline analysis scripts.
- Add reproducibility, metrics, leakage checks, and UQ templates.
- Add CFD/FEA parameter-sweep integration through generated CSV/manifest interfaces.

**Acceptance:** Generated analysis project runs from the documented environment and reproduces deterministic results on an included small sample dataset.

## Phase 8 — Research-lab release quality

- Full accessibility and responsive review.
- Security and ZIP-safety review.
- Reproducibility audit.
- Version compatibility audit.
- Complete documentation catalogue.
- CI matrix and release notes.

**Acceptance:** No unsupported feature is marketed as supported; every template has documented evidence, known limitations, and a maintenance owner.

---

# 16. REQUIRED DELIVERABLES FROM THE CODING AGENT

Deliver the actual working source project, not just a design description.

The coding agent must provide:

1. Complete application source code.
2. Project structure and setup instructions.
3. Dependency lockfile.
4. All implemented templates and compatibility profiles.
5. Unit, integration, golden-file, and browser tests.
6. Sample generated ZIP projects for implemented templates.
7. Documentation for adding a new OpenFOAM version profile.
8. Documentation for adding a new solver/backend.
9. Documentation for extending the equation and validation library.
10. A list of features fully implemented, partially implemented, and not yet supported.
11. A test report stating exactly what was run and what was not run.
12. Deployment instructions for a static host.

Do not replace the application with screenshots, static mockups, empty buttons, or a non-functional UI demonstration.

---

# 17. FINAL ACCEPTANCE CHECKLIST

The product is acceptable only when all of the following are true:

- [ ] The application runs without AI services or a backend.
- [ ] Project drafts persist locally and can be exported/imported.
- [ ] The UI is polished, responsive, and accessible.
- [ ] OpenFOAM distributions are separate profiles.
- [ ] Version profiles are backed by official documentation.
- [ ] Every implemented template has exact version metadata.
- [ ] Required and optional parameters are clearly distinguished.
- [ ] Defaults and derived values are fully disclosed.
- [ ] Units and dimensional consistency are checked.
- [ ] Boundary conditions are field- and version-aware.
- [ ] Geometry assets and scales are handled transparently.
- [ ] Mesh and numerical settings have engineering checks.
- [ ] Every generated file is referenced in the manifest and README.
- [ ] The ZIP contains complete run instructions and troubleshooting guidance.
- [ ] Static validation blocks fatal inconsistencies.
- [ ] Solver execution is never falsely claimed.
- [ ] Runtime-tested status is supported by real logs and environment details.
- [ ] FEA backends are not misrepresented as native OpenFOAM.
- [ ] FSI compatibility is checked against exact adapter versions.
- [ ] V&V guidance distinguishes convergence, verification, and validation.
- [ ] ZIP integrity and path safety are tested.
- [ ] No hidden uploads, analytics, credentials, or AI calls exist.
- [ ] Unsupported capabilities are clearly labelled and not silently generated.

---

# 18. EXECUTION INSTRUCTIONS TO THE CODING AGENT

Start by inspecting the existing repository and its current implementation. Preserve working components where appropriate, but do not preserve unsafe architecture or broken code merely for compatibility.

Then proceed in this order:

1. Write a concise architecture and implementation plan.
2. Create the typed engineering domain model and compatibility registry.
3. Build the UI shell and local project state.
4. Implement the deterministic generator and ZIP packaging.
5. Implement one end-to-end canonical OpenFOAM template for a specifically researched version profile.
6. Add a second profile from the other major distribution and prove that the outputs are genuinely version-specific.
7. Add the validation engine and tests before adding many more templates.
8. Add README, manifest, equations, references, and validation-report generation.
9. Run the available tests and inspect the generated ZIP contents.
10. Report what is genuinely complete, what is only statically checked, what has been solver-tested, and what remains unsupported.

If time or context is limited, prioritise a small number of complete, tested templates over a large catalogue of incomplete examples. Never fill the interface with pretend features. Do not mark a phase complete until its acceptance criteria pass.

**Final instruction:** Build this as a long-lived scientific engineering tool whose output can be inspected, reproduced, audited, extended, and cited by advanced researchers. Correctness, compatibility evidence, and transparency are more important than the number of buttons or templates.
