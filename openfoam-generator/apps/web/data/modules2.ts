import type { Module } from "@/lib/site/types";

export const modules2: Module[] = [
  {
    id: "m7-hpc",
    n: 7,
    title: "Parallel computing and HPC workflows",
    level: "Advanced",
    hours: 5,
    blurb: "Domain decomposition, scaling laws, SLURM scripts and containers for reproducible cluster runs.",
    outcomes: ["Decompose and run in parallel; reconstruct results.", "Predict and measure speed-up and efficiency.", "Write robust batch scripts and containerised workflows."],
    lessons: [
      {
        title: "Domain decomposition",
        body: ["OpenFOAM parallelises by domain decomposition with MPI: each rank owns a block of cells; processor patches exchange halo data. 'scotch' minimises the cut with no user input; 'hierarchical' or 'simple' give structured splits."],
        code: { title: "Workflow", lang: "bash", text: `# system/decomposeParDict:  numberOfSubdomains 64;  method scotch;
decomposePar -copyZero
mpirun -np 64 simpleFoam -parallel > log.simpleFoam 2>&1
reconstructPar -latestTime          # only if you need a single-domain result
# ParaView can read decomposed cases directly: paraview --data=case.foam (Decomposed Case)` },
        bullets: ["Rule of thumb: ≥ 20–50 k cells per core for good efficiency (memory-bandwidth bound).", "Use 'writeFormat binary' and 'collated' file handler for large runs: -fileHandler collated.", "snappyHexMesh in parallel: decomposePar → runParallel snappyHexMesh -overwrite → reconstructParMesh -constant (see P10)."],
      },
      {
        title: "Scaling laws",
        body: ["Strong scaling keeps the problem size fixed; weak scaling keeps the work per core fixed. Amdahl's law bounds speed-up by the serial fraction s."],
        math: [
          { label: "Speed-up and efficiency", tex: "S(N)=\\frac{T_1}{T_N},\\quad E(N)=\\frac{S(N)}{N}" },
          { label: "Amdahl", tex: "S(N)=\\frac{1}{s+(1-s)/N}\\le\\frac1s" },
        ],
      },
      {
        title: "SLURM job script and containers",
        body: ["Use a container (Apptainer/Singularity) built from the official OpenFOAM image to guarantee the same toolchain on laptop and cluster."],
        code: { title: "job.sbatch", lang: "bash", text: `#!/bin/bash
#SBATCH -J ahmed
#SBATCH -N 2 --ntasks-per-node=32
#SBATCH -t 12:00:00
#SBATCH -o slurm-%j.out
module load openmpi
source /opt/openfoam2312/etc/bashrc
cd $SLURM_SUBMIT_DIR
decomposePar -force -copyZero > log.decomposePar
srun -n $SLURM_NTASKS simpleFoam -parallel > log.simpleFoam
reconstructPar -latestTime > log.reconstructPar` },
      },
    ],
    exercises: ["Run P10 with 1, 2, 4, 8 ranks, compute S(N) and E(N) and fit the Amdahl serial fraction.", "Compare scotch vs simple decomposition for P08 (cells per rank, processor-boundary faces).", "Write a SLURM array job that runs the P11 sweep with one case per task."],
    projects: ["ahmed", "les-channel", "ml-surrogate"],
    refs: ["ofguide", "greenshields2022"],
  },
  {
    id: "m8-heat-transfer",
    n: 8,
    title: "Heat transfer, buoyancy and conjugate problems",
    level: "Advanced",
    hours: 7,
    blurb: "Energy equation forms, Boussinesq vs. variable-density buoyancy, CHT coupling conditions and radiation models.",
    outcomes: ["Choose between Boussinesq and compressible buoyant solvers.", "Set up multi-region CHT with correct interface conditions.", "Compute and validate Nusselt numbers."],
    lessons: [
      {
        title: "Energy equation and buoyancy modelling",
        body: ["With small density variations (β ΔT ≲ 0.1) the Boussinesq approximation keeps ρ constant except in the buoyancy term. Otherwise use the compressible formulation with an equation of state (perfectGas, rhoConst, Boussinesq in thermo)."],
        math: [
          { label: "Enthalpy form", tex: "\\frac{\\partial(\\rho h)}{\\partial t}+\\nabla\\!\\cdot(\\rho\\mathbf u h)=\\frac{Dp}{Dt}+\\nabla\\!\\cdot(\\alpha_{eff}\\nabla h)+S_h" },
          { label: "Boussinesq buoyancy", tex: "\\mathbf f_b=-\\rho_0\\,\\beta\\,(T-T_{ref})\\,\\mathbf g" },
          { label: "Churchill–Chu (vertical plate)", tex: "\\overline{Nu}_L=\\left\\{0.825+\\frac{0.387\\,Ra_L^{1/6}}{\\left[1+(0.492/Pr)^{9/16}\\right]^{8/27}}\\right\\}^2" },
          { label: "Dittus–Boelter (turbulent pipe)", tex: "Nu_D=0.023\\,Re_D^{0.8}Pr^{n},\\;n=0.4\\,(\\text{heating})" },
        ],
      },
      {
        title: "Solver map (OpenFOAM-ESI v2312)",
        body: ["Solver names differ between distributions. In ESI v2312 'buoyantFoam' no longer exists:"],
        bullets: [
          "buoyantBoussinesqPimpleFoam / buoyantBoussinesqSimpleFoam – Boussinesq, transient/steady (used in P05).",
          "buoyantPimpleFoam / buoyantSimpleFoam – compressible, thermophysical models, p_rgh formulation.",
          "chtMultiRegionFoam / chtMultiRegionSimpleFoam – fluid + solid regions with coupled interfaces.",
          "solidFoam – conduction only; fvDOM/P1 radiation available in the compressible solvers.",
          "(OpenFOAM-Foundation: buoyantFoam / buoyantPimpleFoam / chtMultiRegionFoam via foamRun modules)",
        ],
      },
      {
        title: "Conjugate heat transfer",
        body: ["At a fluid–solid interface temperature and normal heat flux are continuous. In OpenFOAM the mixed condition turbulentTemperatureCoupledBaffleMixed enforces this implicitly between regions created by splitMeshRegions."],
        math: [{ label: "Interface conditions", tex: "T_f=T_s,\\qquad k_f\\frac{\\partial T_f}{\\partial n}=k_s\\frac{\\partial T_s}{\\partial n}" }],
        code: { title: "0/T interface patch (fluid side)", lang: "foam", text: `fluid_to_solid
{
    type            compressible::turbulentTemperatureCoupledBaffleMixed;
    neighbourFieldName T;
    kappaMethod     fluidThermo;      // solid side: solidThermo
    value           $internalField;
}` },
        bullets: ["Workflow: blockMesh/snappyHexMesh with cellZones → splitMeshRegions -cellZones -overwrite → per-region 0/ & constant/ → chtMultiRegionFoam.", "Typical application: heat sinks, heat exchangers, battery packs, turbine blade cooling."],
      },
      {
        title: "Thermal radiation",
        body: ["Radiation couples via the radiative transfer equation; P1 is cheap for optically thick media, fvDOM (discrete ordinates) is general, viewFactor for surface-to-surface in transparent media."],
        math: [{ label: "RTE", tex: "\\frac{dI}{ds}=-(\\kappa+\\sigma_s)I+\\kappa\\frac{\\sigma T^4}{\\pi}+\\frac{\\sigma_s}{4\\pi}\\int_{4\\pi}I\\,d\\Omega'" }],
      },
    ],
    exercises: ["Run P05 for Ra = 10³…10⁶ and fit Nu = C·Ra^m; compare with Churchill–Chu type scaling.", "Add a 5 mm solid wall to P05 using chtMultiRegionFoam (steel vs. glass) and report the change in Nu_eff.", "Estimate β ΔT/T for water vs. air and justify Boussinesq limits."],
    projects: ["natconv"],
    refs: ["devahl1983", "versteeg2007", "moukalled2016", "ofguide"],
  },
  {
    id: "m9-multiphase",
    n: 9,
    title: "Multiphase flows: VOF, Euler–Euler and Lagrangian methods",
    level: "Advanced",
    hours: 7,
    blurb: "Interface capturing, surface tension, interpenetrating continua and discrete particles.",
    outcomes: ["Select VOF, Euler–Euler or Lagrangian approach by phase topology.", "Apply capillary and Courant time-step restrictions.", "Set up interFoam and understand MULES."],
    lessons: [
      {
        title: "Volume of fluid with algebraic compression",
        body: ["VOF solves a single momentum equation for the mixture and transports the phase fraction α. MULES (multidimensional universal limiter with explicit solution) keeps α bounded between 0 and 1 while the compression velocity u_r keeps the interface sharp (see P06)."],
        math: [
          { label: "α-transport", tex: "\\frac{\\partial\\alpha}{\\partial t}+\\nabla\\!\\cdot(\\mathbf u\\alpha)+\\nabla\\!\\cdot[\\mathbf u_r\\alpha(1-\\alpha)]=0" },
          { label: "Interface Courant number", tex: "Co_\\alpha=\\max\\left(\\frac{|\\mathbf u_f\\!\\cdot\\mathbf S_f|\\Delta t}{V}\\right)_{0.01<\\alpha<0.99}\\le1" },
        ],
      },
      {
        title: "Surface tension and capillary time-step",
        body: ["The continuum surface force (CSF) model turns surface tension into a body force localised at the interface. Explicit treatment imposes a capillary time-step constraint (Brackbill et al.)."],
        math: [
          { label: "CSF", tex: "\\mathbf f_\\sigma=\\sigma\\kappa\\nabla\\alpha,\\quad \\kappa=-\\nabla\\!\\cdot\\frac{\\nabla\\alpha}{|\\nabla\\alpha|}" },
          { label: "Capillary constraint", tex: "\\Delta t<\\sqrt{\\frac{(\\rho_1+\\rho_2)\\,\\Delta x^3}{4\\pi\\sigma}}" },
        ],
        bullets: ["Spurious currents ∝ σ/μ: reduce by finer meshes, curvature smoothing, or sharp-surface-force models."],
      },
      {
        title: "Euler–Euler and Lagrangian approaches",
        body: ["Dispersed flows with many bubbles/droplets/particles: Euler–Euler (multiphaseEulerFoam in ESI) treats each phase as a continuum with interphase momentum exchange. Euler–Lagrange tracks individual (parcels of) particles coupled via source terms."],
        math: [
          { label: "Euler–Euler momentum (phase k)", tex: "\\frac{\\partial(\\alpha_k\\rho_k\\mathbf u_k)}{\\partial t}+\\nabla\\!\\cdot(\\alpha_k\\rho_k\\mathbf u_k\\mathbf u_k)=-\\alpha_k\\nabla p+\\nabla\\!\\cdot(\\alpha_k\\boldsymbol\\tau_k)+\\alpha_k\\rho_k\\mathbf g+\\sum_l K_{kl}(\\mathbf u_l-\\mathbf u_k)" },
          { label: "Particle equation of motion", tex: "m_p\\frac{d\\mathbf v_p}{dt}=\\tfrac12 C_D\\rho_f A_p|\\mathbf u-\\mathbf v_p|(\\mathbf u-\\mathbf v_p)+m_p\\mathbf g\\left(1-\\frac{\\rho_f}{\\rho_p}\\right)+\\mathbf F_{other}" },
          { label: "Schiller–Naumann drag", tex: "C_D=\\frac{24}{Re_p}\\left(1+0.15Re_p^{0.687}\\right),\\;Re_p<1000" },
        ],
        bullets: ["Regime guide: α_d < 10 % and dilute → Lagrangian; 10–50 % and bubble columns → Euler–Euler; separated phases with resolved interface → VOF."],
      },
    ],
    exercises: ["P06: run m = 1, 2, 3 and compute the order of convergence of the front-arrival time.", "Add a second column of oil (ρ = 850 kg/m³, ν = 5×10⁻⁵ m²/s) using multiphase interFoam.", "Compute the capillary time-step limit for P06 at m = 3 and compare it with the adaptive Δt in the log."],
    projects: ["dambreak"],
    refs: ["hirt1981", "brackbill1992", "martin1952", "ofguide"],
  },
  {
    id: "m10-compressible",
    n: 10,
    title: "Compressible flow, thermophysics and shock capturing",
    level: "Advanced",
    hours: 7,
    blurb: "Pressure- vs. density-based solvers, thermophysical model hierarchy, central-upwind schemes, characteristic boundary conditions.",
    outcomes: ["Pick the compressible solver by Mach regime.", "Configure thermoType and transport models.", "Understand flux functions and limiters for shock capturing."],
    lessons: [
      {
        title: "Solver selection",
        body: ["Pressure-based segregated solvers (rhoPimpleFoam, rhoSimpleFoam) work from low Mach to transonic. Density-based explicit solvers (rhoCentralFoam) with Riemann/central flux resolve shocks sharply but have an acoustic time-step restriction."],
        bullets: ["Ma < 0.3: incompressible or low-Mach.", "0.3 < Ma < 1.2: rhoPimpleFoam / rhoSimpleFoam (transonic aerodynamics, turbomachinery).", "Ma > 1.2 with strong shocks: rhoCentralFoam, sonicFoam (legacy).", "Hypersonic with real-gas effects: use JANAF thermo, consider specialised codes (SU2, hy2Foam)."],
        math: [{ label: "Acoustic CFL", tex: "\\Delta t\\le Co\\,\\frac{\\Delta x}{|\\mathbf u|+a},\\quad a=\\sqrt{\\gamma RT}" }],
      },
      {
        title: "Thermophysical model hierarchy",
        body: ["thermophysicalProperties defines a stack: thermo type (hePsiThermo, heRhoThermo) → mixture → transport (const, sutherland) → thermo (hConst, eConst, janaf) → equationOfState (perfectGas, rPolynomial, perfectFluid) → energy variable."],
        code: { title: "constant/thermophysicalProperties – air at ambient conditions", lang: "foam", text: `thermoType
{
    type            hePsiThermo;
    mixture         pureMixture;
    transport       sutherland;
    thermo          hConst;
    equationOfState perfectGas;
    specie          specie;
    energy          sensibleEnthalpy;
}
mixture
{
    specie        { molWeight 28.96; }
    thermodynamics{ Cp 1005; Hf 0; }
    transport     { As 1.4792e-06; Ts 116; }
}` },
        math: [{ label: "Sutherland viscosity", tex: "\\mu=\\frac{A_sT^{3/2}}{T+T_s}" }],
      },
      {
        title: "Shock capturing and central-upwind fluxes",
        body: ["Finite-volume methods capture shocks as steep gradients smeared over 2–3 cells by limiting. The Kurganov–Tadmor flux in rhoCentralFoam avoids exact Riemann solvers by using local one-sided speeds of propagation."],
        math: [
          { label: "One-sided speeds", tex: "a^{+}=\\max(u_f^{+}+c_f^{+},\\,u_f^{-}+c_f^{-},\\,0),\\quad a^{-}=\\min(u_f^{+}-c_f^{+},\\,u_f^{-}-c_f^{-},\\,0)" },
          { label: "Sod shock-tube initial states", tex: "(\\rho,u,p)_L=(1,0,1),\\quad(\\rho,u,p)_R=(0.125,0,0.1)" },
        ],
        bullets: ["Reconstruct with limiters (vanLeer, vanAlbada, Minmod) on ρ, U, T.", "Verify with the exact Riemann solution (Toro 2009) — rhoCentralFoam shockTube tutorial."],
      },
      {
        title: "Compressible boundary conditions",
        body: ["Use characteristic-based BCs for subsonic open boundaries to avoid spurious wave reflections."],
        bullets: ["waveTransmissive (p) with advectiveSpeed; totalPressure/totalTemperature at inlets; supersonic inlet fixedValue; inletOutlet/zeroGradient for supersonic outlet; symmetryPlane for centre-lines."],
      },
    ],
    exercises: ["P07: vary Mach 2, 3, 5 and compare the stagnation pressure with Rayleigh pitot.", "Run the shockTube tutorial and compare ρ(x) at t = 0.007 s with the exact Riemann solution (write a Python solver).", "Show that rhoCentralFoam is formally second-order away from discontinuities by smooth-wave convergence."],
    projects: ["forwardstep"],
    refs: ["kurganov2000", "woodward1984", "versteeg2007", "ofguide"],
  },
  {
    id: "m11-fsi-fea",
    n: 11,
    title: "Dynamic meshes, fluid–structure interaction and FEA",
    level: "PhD",
    hours: 12,
    blurb: "ALE framework, mesh motion, rigid-body dynamics, partitioned coupling stability, finite-element essentials and preCICE.",
    outcomes: ["Formulate ALE and satisfy the geometric conservation law.", "Analyse added-mass instability and choose coupling schemes.", "Set up a rigid-body FSI in OpenFOAM and a multi-solver FSI with preCICE."],
    lessons: [
      {
        title: "ALE formulation and mesh motion",
        body: ["On a moving mesh the convective flux uses the relative velocity (u − u_m). The mesh velocity must satisfy the geometric conservation law (GCL) so that uniform flow is preserved. OpenFOAM mesh-motion solvers: solidBody (prescribed), sixDoFRigidBodyMotion (dynamic), displacementLaplacian/velocityComponentLaplacian (deformation), overset, AMI/ACMI (sliding)."],
        math: [
          { label: "ALE convection", tex: "\\frac{\\partial\\mathbf u}{\\partial t}\\Big|_{\\chi}+\\nabla\\!\\cdot\\big[(\\mathbf u-\\mathbf u_m)\\mathbf u\\big]=-\\nabla p+\\nu\\nabla^2\\mathbf u" },
          { label: "Laplacian mesh deformation", tex: "\\nabla\\!\\cdot(\\gamma\\nabla\\mathbf d)=0,\\;\\mathbf d|_{wall}=\\mathbf d_{wall},\\;\\gamma=\\frac1{r^2}\\ (\\text{inverseDistance})" },
          { label: "MRF source (rotating frame)", tex: "\\mathbf S_{MRF}=-\\rho\\left(2\\boldsymbol\\Omega\\times\\mathbf u+\\boldsymbol\\Omega\\times\\boldsymbol\\Omega\\times\\mathbf r\\right)" },
        ],
      },
      {
        title: "Partitioned FSI and the added-mass effect",
        body: ["In partitioned coupling the fluid and structure are solved by separate solvers exchanging interface traction and displacement. Explicit (weak) coupling is unconditionally unstable when the fluid added mass exceeds the structural mass (Causin et al. 2005), typical for blood flow and light bodies in water. Remedies: strong implicit coupling with relaxation (Aitken) or quasi-Newton (IQN-ILS), or monolithic solvers."],
        math: [
          { label: "Aitken dynamic relaxation", tex: "\\omega_{k+1}=-\\omega_k\\frac{\\mathbf r_k^T(\\mathbf r_{k+1}-\\mathbf r_k)}{\\|\\mathbf r_{k+1}-\\mathbf r_k\\|^2},\\quad \\mathbf x_{k+1}=\\mathbf x_k+\\omega_{k+1}\\mathbf r_{k+1}" },
          { label: "Interface equilibrium", tex: "\\mathbf u_f=\\dot{\\mathbf d}_s,\\qquad \\boldsymbol\\sigma_f\\!\\cdot\\mathbf n=\\boldsymbol\\sigma_s\\!\\cdot\\mathbf n" },
        ],
        bullets: ["Mass ratio m* = ρ_s/ρ_f (thickness-weighted) < ~1 ⇒ strong coupling needed.", "In OpenFOAM's 6-DoF solver, nOuterCorrectors + accelerationRelaxation provide strong coupling (P09)."],
      },
      {
        title: "Finite-element essentials for the structural side",
        body: ["For small-strain linear elasticity the weak form leads to the semi-discrete system M ü + C u̇ + K u = F. Newmark integrates in time; for beams use Euler–Bernoulli or Timoshenko elements. Nonlinear (large deflection, hyperelastic) problems add Newton iterations."],
        math: [
          { label: "Linear elasticity", tex: "\\nabla\\!\\cdot\\boldsymbol\\sigma+\\mathbf f=\\rho_s\\ddot{\\mathbf d},\\quad \\boldsymbol\\sigma=\\lambda\\,\\mathrm{tr}(\\boldsymbol\\varepsilon)\\mathbf I+2\\mu\\boldsymbol\\varepsilon" },
          { label: "Semi-discrete FE system", tex: "\\mathbf M\\ddot{\\mathbf u}+\\mathbf C\\dot{\\mathbf u}+\\mathbf K\\mathbf u=\\mathbf F,\\quad \\mathbf K=\\int_\\Omega\\mathbf B^T\\mathbf D\\mathbf B\\,d\\Omega" },
          { label: "Euler–Bernoulli beam", tex: "EI\\frac{\\partial^4w}{\\partial x^4}+\\rho A\\frac{\\partial^2w}{\\partial t^2}=q(x,t)" },
          { label: "Natural frequency (cantilever, 1st mode)", tex: "f_1=\\frac{1.875^2}{2\\pi L^2}\\sqrt{\\frac{EI}{\\rho A}}" },
        ],
      },
      {
        title: "Multi-solver coupling with preCICE",
        body: ["For deformable structures couple OpenFOAM with a structural solver (CalculiX, FEniCS, deal.II, solids4foam) via preCICE and the OpenFOAM adapter. Official, tested tutorials (perpendicular-flap, Turek–Hron FSI3) provide complete working cases to adapt."],
        code: { title: "precice-config.xml – skeleton only (use the tutorial repository for the complete tested file)", lang: "xml", text: `<precice-configuration>
  <data:vector name="Force"/>
  <data:vector name="Displacement"/>
  <mesh name="Fluid-Mesh" dimensions="2">  <use-data name="Force"/> <use-data name="Displacement"/> </mesh>
  <mesh name="Solid-Mesh" dimensions="2">  <use-data name="Force"/> <use-data name="Displacement"/> </mesh>
  <participant name="Fluid"> ... <read-data name="Displacement" mesh="Fluid-Mesh"/> <write-data name="Force" mesh="Fluid-Mesh"/> </participant>
  <participant name="Solid"> ... </participant>
  <coupling-scheme:serial-implicit>
    <time-window-size value="0.01"/> <max-time value="5"/>
    <participants first="Fluid" second="Solid"/>
    <acceleration:IQN-ILS> <data name="Displacement" mesh="Solid-Mesh"/> ... </acceleration:IQN-ILS>
  </coupling-scheme:serial-implicit>
</precice-configuration>` },
        note: "Clone the tutorials: git clone https://github.com/precice/tutorials.git — then run perpendicular-flap with fluid-openfoam + solid-calculix.",
      },
    ],
    exercises: ["P09: sweep U_r ∈ [3, 10] for m* = 10 and for m* = 2.5; plot A/D and f_y/f_n response branches.", "Prove the energy-balance identity used in P09 post-processing.", "Run the preCICE perpendicular-flap tutorial with OpenFOAM + CalculiX; compare with solid-FEniCS and report tip displacement.", "Derive the first natural frequency of a cantilever flap and verify against a CalculiX modal analysis."],
    projects: ["viv-fsi"],
    refs: ["jasak2006", "causin2005", "bungartz2016", "hron2006", "williamson2004", "shiels2001", "zienkiewicz2013"],
  },
  {
    id: "m12-ml-ai",
    n: 12,
    title: "Machine learning and AI for CFD",
    level: "PhD",
    hours: 14,
    blurb: "Surrogates, reduced-order models, turbulence-closure learning, PINNs and neural operators — with uncertainty and a-posteriori testing.",
    outcomes: ["Select an ML approach for a CFD objective.", "Build, validate and deploy surrogate models with uncertainty.", "Understand the pitfalls of data-driven closure and physics-informed training."],
    lessons: [
      {
        title: "Taxonomy of ML in CFD",
        body: ["ML plays four roles: (1) surrogate models for design exploration, (2) reduced-order models for real-time prediction, (3) closure models inside a solver, (4) solution-accelerating or differentiable solvers (solver-in-the-loop, PINNs, neural operators)."],
        bullets: [
          "Surrogate f(parameters) → QoI: GP, ensembles — few samples, uncertainty (P11).",
          "Field-to-field: POD/autoencoder + regressor, CNN/U-Net, Fourier neural operator.",
          "Closure: TBNN (Reynolds-stress anisotropy), FIML (field inversion), SGS neural models for LES.",
          "PINNs: PDE residual as soft constraint; good for inverse problems with sparse data, struggle at high Re.",
          "Hybrid: ML-corrected coarse solver (Kochkov et al. 2021).",
        ],
      },
      {
        title: "Design of experiments and surrogates with uncertainty",
        body: ["Latin hypercube or Sobol sequences fill the design space evenly. Gaussian processes provide calibrated uncertainty and are the method of choice below ~10³ samples; deep ensembles scale to larger data."],
        math: [
          { label: "GP posterior", tex: "\\mu_*=\\mathbf k_*^T(K+\\sigma_n^2I)^{-1}\\mathbf y,\\quad \\sigma_*^2=k_{**}-\\mathbf k_*^T(K+\\sigma_n^2I)^{-1}\\mathbf k_*" },
          { label: "Log marginal likelihood", tex: "\\log p(\\mathbf y|X,\\theta)=-\\tfrac12\\mathbf y^TK_y^{-1}\\mathbf y-\\tfrac12\\log|K_y|-\\tfrac n2\\log2\\pi" },
        ],
      },
      {
        title: "Data-driven turbulence closure",
        body: ["The TBNN of Ling et al. (2016) predicts the anisotropy tensor from the mean strain and rotation invariants while enforcing Galilean invariance by construction. FIML infers a spatial correction to the SA production term from sparse data and trains a network to reproduce it."],
        math: [
          { label: "Integrity-basis expansion", tex: "b_{ij}=\\sum_{n=1}^{10}g^{(n)}(\\lambda_1,\\ldots,\\lambda_5)\\,T^{(n)}_{ij},\\quad b_{ij}=\\frac{\\overline{u_i'u_j'}}{2k}-\\frac13\\delta_{ij}" },
          { label: "Invariants", tex: "\\lambda_1=\\mathrm{tr}(\\hat S^2),\\;\\lambda_2=\\mathrm{tr}(\\hat R^2),\\;\\hat S=\\frac{k}{\\varepsilon}\\bar S,\\;\\hat R=\\frac{k}{\\varepsilon}\\bar\\Omega" },
        ],
        bullets: ["A-priori accuracy does not guarantee a-posteriori stability: always test the closure inside the solver.", "Ensure realizability (positive semi-definite stresses) and smoothness; limit extrapolation by feature clipping or blending."],
      },
      {
        title: "PINNs, neural operators and reduced-order models",
        body: ["PINNs minimise the PDE residual and boundary mismatch at collocation points using automatic differentiation. Neural operators (FNO, DeepONet) learn the map between function spaces and generalise across parameters and resolutions. POD compresses snapshots into an optimal linear basis for Galerkin or regression ROMs."],
        math: [
          { label: "PINN loss", tex: "\\mathcal L=\\lambda_f\\frac1{N_f}\\sum_i|\\mathcal N[u_\\theta](x_i)|^2+\\lambda_b\\frac1{N_b}\\sum_j|\\mathcal B[u_\\theta](x_j)-g_j|^2+\\lambda_d\\frac1{N_d}\\sum_k|u_\\theta(x_k)-u_k|^2" },
          { label: "Fourier layer (FNO)", tex: "v_{t+1}(x)=\\sigma\\left(Wv_t(x)+\\mathcal F^{-1}\\big(R_\\phi\\cdot\\mathcal F(v_t)\\big)(x)\\right)" },
          { label: "POD", tex: "X=U\\Sigma V^T,\\quad \\mathbf u(\\mathbf x,t)\\approx\\bar{\\mathbf u}+\\sum_{i=1}^{r}a_i(t)\\boldsymbol\\phi_i(\\mathbf x),\\;\\; \\frac{\\sum_{i\\le r}\\sigma_i^2}{\\sum_i\\sigma_i^2}\\ge0.99" },
        ],
        code: { title: "POD of OpenFOAM snapshots (NumPy)", lang: "python", text: `import numpy as np
X = np.column_stack([np.loadtxt(f"snap_{k}.txt") for k in range(200)])   # n_cells x n_snapshots
Xm = X.mean(axis=1, keepdims=True)
U, s, Vt = np.linalg.svd(X - Xm, full_matrices=False)
energy = np.cumsum(s**2) / np.sum(s**2)
r = int(np.searchsorted(energy, 0.99)) + 1
modes, coeffs = U[:, :r], np.diag(s[:r]) @ Vt[:r]
print("modes for 99 % energy:", r)` },
      },
      {
        title: "Good practice",
        bullets: ["Split train/validation/test by CASE (parameter combination), never by random cells — otherwise data leakage inflates accuracy.", "Report predictive uncertainty and the domain of validity.", "Version datasets (DVC), seeds and software versions; ship a container.", "Prefer physically-motivated features and invariances (Galilean, rotational) over raw coordinates.", "Compare against a trivial baseline (linear regression, nearest neighbour, coarse CFD)."],
      },
    ],
    exercises: ["P11: increase the number of CFD runs from 20 to 100 and plot CV RMSE vs N (learning curve).", "Replace the GP by a 3-layer MLP trained with a physics-based feature (log Re) and compare calibration of uncertainties (ensemble vs GP).", "Extend the PINN to Couette–Poiseuille flow and to the 1-D unsteady Stokes problem; analyse the effect of loss weights.", "Compute the POD of the P02 vorticity field and show that two modes capture > 95 % of the energy; reconstruct Cl(t)."],
    projects: ["ml-surrogate"],
    refs: ["raissi2019", "duraisamy2019", "brunton2020", "ling2016", "kochkov2021", "li2021", "rasmussen2006"],
  },
  {
    id: "m13-research-practice",
    n: 13,
    title: "Research practice and capstone projects",
    level: "PhD",
    hours: 10,
    blurb: "Reproducible workflows, V&V reporting and capstone themes mirroring research at national laboratories and aerospace/energy institutes.",
    outcomes: ["Deliver a reproducible CFD study with archived data and containers.", "Write a V&V section meeting journal and lab standards.", "Plan a publishable capstone."],
    lessons: [
      {
        title: "Reproducible computational research",
        bullets: [
          "Everything in text: case dictionaries + scripts in Git; no manual GUI steps in the final workflow.",
          "Pin software versions in a container (Docker/Apptainer); archive the image digest.",
          "Log solver output; store residual histories, mesh statistics (checkMesh) and function-object data.",
          "Archive results with a DOI (Zenodo) and include a README with 'one-command' reproduction.",
          "Seed all random numbers; fix MPI decomposition when comparing runs.",
        ],
      },
      {
        title: "V&V and reporting checklist",
        bullets: [
          "Problem statement, geometry (units!), fluid properties, boundary conditions with sources.",
          "Mesh: type, cell count, y⁺ distribution, quality metrics, three-grid GCI.",
          "Numerics: schemes, solver tolerances, time step (Co), averaging window, iterative convergence.",
          "Models: turbulence/thermo, with justification; sensitivity to model choice.",
          "Validation: data source, uncertainty, quantitative metrics (not just overlays).",
          "Limitations and threats to validity.",
        ],
      },
      {
        title: "Capstone themes (research-lab style)",
        body: ["Representative, publishable directions — each builds on 2–4 projects of this course. Deliverables: reproducible repository, 6–8 page paper with full V&V, 15-min talk."],
        bullets: [
          "Wall-modelled LES with an ML wall model (P08 + P11): a-priori and a-posteriori tests on channel and periodic hill, comparison with DNS (Moser et al.).",
          "Shape optimisation of the Ahmed body rear (P10 + P11): surrogate-assisted optimisation or ESI adjoint (adjointOptimisationFoam), validated against wind-tunnel data.",
          "Flexible-structure FSI (P09 + preCICE): Turek–Hron FSI2/FSI3 with OpenFOAM + CalculiX/FEniCS, coupling-scheme and mesh-motion study.",
          "Free-surface loads on a structure with uncertainty quantification (P06): polynomial-chaos or GP on impact pressure vs. wave parameters.",
          "Shock/boundary-layer interaction or supersonic intake design (P07 extension): viscous compressible RANS/LES, comparison with SU2.",
          "Turbulence-model form uncertainty on a NASA TMR case (P03/P04): eigenspace perturbation of Reynolds stresses.",
        ],
      },
      {
        title: "Writing and publishing",
        bullets: ["Structure: motivation → method (equations, schemes) → set-up → V&V → results → discussion → reproducibility statement.", "Figures: vector graphics, consistent units, colour-blind-safe colormaps (cividis/viridis), no rainbow.", "Cite software (OpenFOAM version + patch, ParaView, preCICE) and datasets."],
      },
    ],
    exercises: ["Containerise P05 with Docker and run it unchanged on another machine; compare logs bitwise.", "Write the V&V chapter for your capstone using the checklist above.", "Create a Zenodo-ready archive of P03 (case, scripts, README, container recipe)."],
    projects: ["ahmed", "viv-fsi", "ml-surrogate"],
    refs: ["asme2009", "roache1994", "nasatmr", "greenshields2022"],
  },
];
