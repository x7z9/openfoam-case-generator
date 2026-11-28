export interface Tool {
  name: string;
  stage: "Geometry / CAD" | "Meshing" | "Solver" | "Post-processing" | "Coupling & FEA" | "ML / data" | "HPC & DevOps";
  what: string;
  use: string;
  license: string;
  url: string;
}

export const tools: Tool[] = [
  { name: "FreeCAD", stage: "Geometry / CAD", what: "Parametric 3-D CAD", use: "Build vehicle/blade geometry, export STL for snappyHexMesh (Part → Mesh → Export).", license: "LGPL", url: "https://www.freecad.org" },
  { name: "Blender", stage: "Geometry / CAD", what: "Polygon modelling & STL repair", use: "Bevel/boolean/clean STL (manifold, normals), scale to metres.", license: "GPL", url: "https://www.blender.org" },
  { name: "OpenSCAD", stage: "Geometry / CAD", what: "Script-driven CSG CAD", use: "Fully parametric simple bodies (code-defined geometry for design sweeps).", license: "GPL", url: "https://openscad.org" },
  { name: "OpenVSP", stage: "Geometry / CAD", what: "Parametric aircraft geometry (NASA)", use: "Wings, fuselage, nacelles → STL / Plot3D for CFD.", license: "NASA OSA", url: "https://openvsp.org" },
  { name: "SALOME", stage: "Geometry / CAD", what: "Integrated CAD + meshing + post platform", use: "OpenCASCADE geometry, NETGEN/GMSH meshing, export UNV → ideasUnvToFoam.", license: "LGPL", url: "https://www.salome-platform.org" },
  { name: "Gmsh", stage: "Meshing", what: "Scriptable 2-D/3-D FE mesh generator", use: "Boundary-layer meshes → gmshToFoam; scripting via .geo or Python API.", license: "GPL", url: "https://gmsh.info" },
  { name: "blockMesh", stage: "Meshing", what: "Multi-block structured hex mesher (OpenFOAM)", use: "Benchmarks (P01–P09), background meshes for snappyHexMesh (P10).", license: "GPL (OpenFOAM)", url: "https://www.openfoam.com/documentation/guides/latest/doc/guide-meshing-blockmesh.html" },
  { name: "snappyHexMesh", stage: "Meshing", what: "Automatic hex-dominant meshing from STL (OpenFOAM)", use: "Castellate → snap → add layers on complex CAD (P10).", license: "GPL (OpenFOAM)", url: "https://www.openfoam.com/documentation/guides/latest/doc/guide-meshing-snappyhexmesh.html" },
  { name: "cfMesh", stage: "Meshing", what: "Cartesian / tetrahedral / polyhedral meshing (OpenFOAM add-on)", use: "Alternative to snappyHexMesh with robust boundary layers; shipped with ESI builds.", license: "GPL", url: "https://www.openfoam.com" },
  { name: "OpenFOAM (ESI / openfoam.com)", stage: "Solver", what: "C++ finite-volume CFD toolbox — used in this course (v2312)", use: "All 11 projects. Docker/apt packages available for Linux, WSL2 on Windows.", license: "GPL", url: "https://www.openfoam.com" },
  { name: "OpenFOAM (Foundation / openfoam.org)", stage: "Solver", what: "Alternative distribution with different solver names (foamRun, fvModels)", use: "Know the differences when reading papers or collaborating (e.g. momentumTransport, buoyantFoam).", license: "GPL", url: "https://openfoam.org" },
  { name: "SU2", stage: "Solver", what: "Open-source compressible CFD & adjoint-based shape optimisation (Stanford)", use: "High-speed external aerodynamics, adjoint design — compare with rhoCentralFoam.", license: "LGPL", url: "https://su2code.github.io" },
  { name: "code_saturne", stage: "Solver", what: "EDF's finite-volume CFD code", use: "Nuclear thermal-hydraulics & industrial CFD, cross-verification.", license: "GPL", url: "https://www.code-saturne.org" },
  { name: "Nek5000 / NekRS", stage: "Solver", what: "Spectral-element DNS/LES (Argonne)", use: "High-fidelity reference data for LES/RANS model development.", license: "BSD/MPL", url: "https://nek5000.mcs.anl.gov" },
  { name: "ParaView", stage: "Post-processing", what: "Parallel scientific visualisation (Kitware)", use: "Slices, contours, streamlines, Plot Over Line; reads case.foam natively.", license: "BSD", url: "https://www.paraview.org" },
  { name: "pvpython / ParaView Catalyst", stage: "Post-processing", what: "Python scripting & in-situ visualisation", use: "Batch rendering, automated reports, in-situ extracts on HPC.", license: "BSD", url: "https://catalyst-in-situ.readthedocs.io" },
  { name: "PyVista", stage: "Post-processing", what: "Pythonic VTK interface", use: "Read OpenFOAM cases (pv.OpenFOAMReader), compute statistics, publication-quality figures.", license: "MIT", url: "https://pyvista.org" },
  { name: "foamlib", stage: "Post-processing", what: "Python library for OpenFOAM case files", use: "Programmatic read/write of dictionaries and fields — ideal for parametric studies.", license: "GPL", url: "https://github.com/gerlero/foamlib" },
  { name: "fluidfoam", stage: "Post-processing", what: "Read OpenFOAM data into NumPy", use: "Fast field import for turbulence statistics and ML datasets.", license: "GPL", url: "https://github.com/fluiddyn/fluidfoam" },
  { name: "Matplotlib / NumPy / SciPy", stage: "Post-processing", what: "Scientific Python stack", use: "FFT, interpolation, grid-convergence analysis, publication plots (used in every project script).", license: "BSD/PSF", url: "https://scipy.org" },
  { name: "gnuplot", stage: "Post-processing", what: "Quick plotting from the shell", use: "Live residual & force monitoring (foamLog output).", license: "gnuplot", url: "http://www.gnuplot.info" },
  { name: "preCICE", stage: "Coupling & FEA", what: "Multi-physics coupling library", use: "Partitioned FSI/CHT with OpenFOAM adapter, CalculiX, FEniCS, deal.II, SU2.", license: "LGPL", url: "https://precice.org" },
  { name: "CalculiX", stage: "Coupling & FEA", what: "Open-source 3-D structural FE solver (Abaqus-like input)", use: "Nonlinear structures, FSI partner of OpenFOAM via preCICE.", license: "GPL", url: "https://www.calculix.de" },
  { name: "FEniCSx / DOLFINx", stage: "Coupling & FEA", what: "Automated FE solutions of PDEs (Python/C++)", use: "Custom hyperelastic/beam models and monolithic experiments; preCICE adapter.", license: "LGPL", url: "https://fenicsproject.org" },
  { name: "deal.II", stage: "Coupling & FEA", what: "C++ FE library", use: "Large-scale parallel FEM, adaptive meshes.", license: "LGPL", url: "https://www.dealii.org" },
  { name: "MOOSE", stage: "Coupling & FEA", what: "Multiphysics FE framework (Idaho National Laboratory)", use: "Nuclear multiphysics; national-lab-grade FE workflows.", license: "LGPL", url: "https://mooseframework.inl.gov" },
  { name: "solidDisplacementFoam / solids4foam", stage: "Coupling & FEA", what: "FV solid mechanics inside OpenFOAM", use: "Same-framework FSI with identical discretisation (solids4foam toolbox).", license: "GPL", url: "https://www.solids4foam.com" },
  { name: "PyTorch", stage: "ML / data", what: "Deep-learning framework", use: "Surrogates, ensembles, PINNs (P11).", license: "BSD", url: "https://pytorch.org" },
  { name: "scikit-learn", stage: "ML / data", what: "Classical ML library", use: "Gaussian processes, cross-validation, scaling, PCA.", license: "BSD", url: "https://scikit-learn.org" },
  { name: "JAX", stage: "ML / data", what: "Autodiff + XLA numerical computing", use: "Differentiable solvers and fast PINNs/operators on GPU/TPU.", license: "Apache-2.0", url: "https://github.com/jax-ml/jax" },
  { name: "DeepXDE", stage: "ML / data", what: "PINN & operator-learning library", use: "Rapid PINN prototyping with multiple backends.", license: "LGPL", url: "https://github.com/lululxvi/deepxde" },
  { name: "NVIDIA PhysicsNeMo (Modulus)", stage: "ML / data", what: "Physics-ML framework", use: "Neural operators and PINNs at scale.", license: "Apache-2.0", url: "https://github.com/NVIDIA/physicsnemo" },
  { name: "SALib / Dakota", stage: "ML / data", what: "Sensitivity analysis & UQ / optimisation toolkits", use: "Sobol indices, Morris screening, DOE, Bayesian calibration.", license: "MIT / LGPL", url: "https://salib.readthedocs.io" },
  { name: "Docker / Apptainer", stage: "HPC & DevOps", what: "Containers", use: "Reproducible OpenFOAM environment locally (Docker) and on HPC (Apptainer).", license: "Apache-2.0 / BSD", url: "https://apptainer.org" },
  { name: "SLURM", stage: "HPC & DevOps", what: "HPC workload manager", use: "Batch jobs on clusters — see Module 7 for a job script.", license: "GPL", url: "https://slurm.schedmd.com" },
  { name: "Git + DVC", stage: "HPC & DevOps", what: "Version control & data versioning", use: "Version case dictionaries (text) and track large result sets for reproducibility.", license: "GPL / Apache-2.0", url: "https://dvc.org" },
];
