import type { Reference } from "@/lib/site/types";

const R = (id: string, authors: string, year: number, title: string, venue: string, tag: string, doi?: string, url?: string): Reference => ({ id, authors, year, title, venue, tag, doi, url });

export const references: Reference[] = [
  // ——— Textbooks & documentation
  R("versteeg2007", "Versteeg, H.K., Malalasekera, W.", 2007, "An Introduction to Computational Fluid Dynamics: The Finite Volume Method (2nd ed.)", "Pearson Education", "Textbook"),
  R("ferziger2020", "Ferziger, J.H., Perić, M., Street, R.L.", 2020, "Computational Methods for Fluid Dynamics (4th ed.)", "Springer", "Textbook", "10.1007/978-3-319-99693-6"),
  R("moukalled2016", "Moukalled, F., Mangani, L., Darwish, M.", 2016, "The Finite Volume Method in Computational Fluid Dynamics: An Advanced Introduction with OpenFOAM® and Matlab®", "Springer", "Textbook", "10.1007/978-3-319-16874-6"),
  R("pope2000", "Pope, S.B.", 2000, "Turbulent Flows", "Cambridge University Press", "Textbook", "10.1017/CBO9780511840531"),
  R("wilcox2006", "Wilcox, D.C.", 2006, "Turbulence Modeling for CFD (3rd ed.)", "DCW Industries", "Textbook"),
  R("sagaut2006", "Sagaut, P.", 2006, "Large Eddy Simulation for Incompressible Flows: An Introduction (3rd ed.)", "Springer", "Textbook", "10.1007/b137536"),
  R("zienkiewicz2013", "Zienkiewicz, O.C., Taylor, R.L., Zhu, J.Z.", 2013, "The Finite Element Method: Its Basis and Fundamentals (7th ed.)", "Butterworth-Heinemann", "Textbook"),
  R("rasmussen2006", "Rasmussen, C.E., Williams, C.K.I.", 2006, "Gaussian Processes for Machine Learning", "MIT Press", "Textbook", undefined, "https://gaussianprocess.org/gpml/"),
  R("greenshields2022", "Greenshields, C.J., Weller, H.G.", 2022, "Notes on Computational Fluid Dynamics: General Principles", "CFD Direct Ltd, Reading UK", "Textbook", undefined, "https://doc.cfd.direct/notes/cfd-general-principles/"),
  R("ofguide", "OpenCFD Ltd (ESI Group)", 2023, "OpenFOAM v2312 User Guide and Programmer's Guide", "openfoam.com/documentation", "Documentation", undefined, "https://www.openfoam.com/documentation"),
  R("jasak1996", "Jasak, H.", 1996, "Error Analysis and Estimation for the Finite Volume Method with Applications to Fluid Flows", "PhD thesis, Imperial College London", "Numerics", undefined, "https://spiral.imperial.ac.uk/handle/10044/1/8335"),
  R("weller1998", "Weller, H.G., Tabor, G., Jasak, H., Fureby, C.", 1998, "A tensorial approach to computational continuum mechanics using object-oriented techniques", "Computers in Physics 12(6):620–631", "Numerics", "10.1063/1.168744"),
  // ——— Numerics
  R("patankar1972", "Patankar, S.V., Spalding, D.B.", 1972, "A calculation procedure for heat, mass and momentum transfer in three-dimensional parabolic flows", "Int. J. Heat Mass Transfer 15(10):1787–1806", "Numerics", "10.1016/0017-9310(72)90054-3"),
  R("issa1986", "Issa, R.I.", 1986, "Solution of the implicitly discretised fluid flow equations by operator-splitting", "J. Comput. Phys. 62(1):40–65", "Numerics", "10.1016/0021-9991(86)90099-9"),
  R("rhie1983", "Rhie, C.M., Chow, W.L.", 1983, "Numerical study of the turbulent flow past an airfoil with trailing edge separation", "AIAA J. 21(11):1525–1532", "Numerics", "10.2514/3.8284"),
  R("sweby1984", "Sweby, P.K.", 1984, "High resolution schemes using flux limiters for hyperbolic conservation laws", "SIAM J. Numer. Anal. 21(5):995–1011", "Numerics", "10.1137/0721062"),
  R("kurganov2000", "Kurganov, A., Tadmor, E.", 2000, "New high-resolution central schemes for nonlinear conservation laws and convection–diffusion equations", "J. Comput. Phys. 160(1):241–282", "Numerics", "10.1006/jcph.2000.6459"),
  R("jasak2006", "Jasak, H., Tuković, Ž.", 2006, "Automatic mesh motion for the unstructured finite volume method", "Trans. FAMENA 30(2):1–20", "Numerics"),
  R("hirt1981", "Hirt, C.W., Nichols, B.D.", 1981, "Volume of fluid (VOF) method for the dynamics of free boundaries", "J. Comput. Phys. 39(1):201–225", "Multiphase", "10.1016/0021-9991(81)90145-5"),
  R("brackbill1992", "Brackbill, J.U., Kothe, D.B., Zemach, C.", 1992, "A continuum method for modeling surface tension", "J. Comput. Phys. 100(2):335–354", "Multiphase", "10.1016/0021-9991(92)90240-Y"),
  R("woodward1984", "Woodward, P., Colella, P.", 1984, "The numerical simulation of two-dimensional fluid flow with strong shocks", "J. Comput. Phys. 54(1):115–173", "Compressible", "10.1016/0021-9991(84)90142-6"),
  // ——— Turbulence
  R("launder1974", "Launder, B.E., Spalding, D.B.", 1974, "The numerical computation of turbulent flows", "Comput. Methods Appl. Mech. Eng. 3(2):269–289", "Turbulence", "10.1016/0045-7825(74)90029-2"),
  R("menter1994", "Menter, F.R.", 1994, "Two-equation eddy-viscosity turbulence models for engineering applications", "AIAA J. 32(8):1598–1605", "Turbulence", "10.2514/3.12149"),
  R("menter2003", "Menter, F.R., Kuntz, M., Langtry, R.", 2003, "Ten years of industrial experience with the SST turbulence model", "Turbulence, Heat and Mass Transfer 4, Begell House, pp. 625–632", "Turbulence"),
  R("spalart1994", "Spalart, P.R., Allmaras, S.R.", 1994, "A one-equation turbulence model for aerodynamic flows", "La Recherche Aérospatiale 1:5–21", "Turbulence"),
  R("spalding1961", "Spalding, D.B.", 1961, "A single formula for the 'law of the wall'", "J. Appl. Mech. 28(3):455–458", "Turbulence", "10.1115/1.3641728"),
  R("smagorinsky1963", "Smagorinsky, J.", 1963, "General circulation experiments with the primitive equations: I. The basic experiment", "Mon. Weather Rev. 91(3):99–164", "Turbulence"),
  R("nicoud1999", "Nicoud, F., Ducros, F.", 1999, "Subgrid-scale stress modelling based on the square of the velocity gradient tensor", "Flow Turbul. Combust. 62(3):183–200", "Turbulence", "10.1023/A:1009995426001"),
  R("kim1987", "Kim, J., Moin, P., Moser, R.", 1987, "Turbulence statistics in fully developed channel flow at low Reynolds number", "J. Fluid Mech. 177:133–166", "Turbulence", "10.1017/S0022112087000892"),
  R("moser1999", "Moser, R.D., Kim, J., Mansour, N.N.", 1999, "Direct numerical simulation of turbulent channel flow up to Re_τ = 590", "Phys. Fluids 11(4):943–945", "Turbulence", "10.1063/1.869966"),
  // ——— Validation / benchmarks
  R("ghia1982", "Ghia, U., Ghia, K.N., Shin, C.T.", 1982, "High-Re solutions for incompressible flow using the Navier–Stokes equations and a multigrid method", "J. Comput. Phys. 48(3):387–411", "Validation", "10.1016/0021-9991(82)90058-4"),
  R("williamson1989", "Williamson, C.H.K.", 1989, "Oblique and parallel modes of vortex shedding in the wake of a circular cylinder at low Reynolds numbers", "J. Fluid Mech. 206:579–627", "Validation", "10.1017/S0022112089002429"),
  R("williamson1996", "Williamson, C.H.K.", 1996, "Vortex dynamics in the cylinder wake", "Annu. Rev. Fluid Mech. 28:477–539", "Validation", "10.1146/annurev.fl.28.010196.002401"),
  R("fey1998", "Fey, U., König, M., Eckelmann, H.", 1998, "A new Strouhal–Reynolds-number relationship for the circular cylinder in the range 47 < Re < 2×10⁵", "Phys. Fluids 10(7):1547–1549", "Validation", "10.1063/1.869675"),
  R("henderson1995", "Henderson, R.D.", 1995, "Details of the drag curve near the onset of vortex shedding", "Phys. Fluids 7(9):2102–2104", "Validation", "10.1063/1.868459"),
  R("posdziech2001", "Posdziech, O., Grundmann, R.", 2001, "A systematic approach to the numerical calculation of fundamental quantities of the two-dimensional flow over a circular cylinder", "J. Fluids Struct. 15(3–4):667–687", "Validation", "10.1006/jfls.2000.0359"),
  R("driver1985", "Driver, D.M., Seegmiller, H.L.", 1985, "Features of a reattaching turbulent shear layer in divergent channel flow", "AIAA J. 23(2):163–171", "Validation", "10.2514/3.8890"),
  R("ladson1988", "Ladson, C.L.", 1988, "Effects of independent variation of Mach and Reynolds numbers on the low-speed aerodynamic characteristics of the NACA 0012 airfoil section", "NASA TM-4074", "Validation", undefined, "https://ntrs.nasa.gov/citations/19880019495"),
  R("devahl1983", "de Vahl Davis, G.", 1983, "Natural convection of air in a square cavity: a bench mark numerical solution", "Int. J. Numer. Methods Fluids 3(3):249–264", "Validation", "10.1002/fld.1650030305"),
  R("martin1952", "Martin, J.C., Moyce, W.J.", 1952, "Part IV. An experimental study of the collapse of liquid columns on a rigid horizontal plane", "Phil. Trans. R. Soc. Lond. A 244(882):312–324", "Validation", "10.1098/rsta.1952.0006"),
  R("ahmed1984", "Ahmed, S.R., Ramm, G., Faltin, G.", 1984, "Some salient features of the time-averaged ground vehicle wake", "SAE Technical Paper 840300", "Validation", "10.4271/840300"),
  R("lienhart2003", "Lienhart, H., Becker, S.", 2003, "Flow and turbulence structure in the wake of a simplified car model", "SAE Technical Paper 2003-01-0656", "Validation", "10.4271/2003-01-0656"),
  R("roache1994", "Roache, P.J.", 1994, "Perspective: a method for uniform reporting of grid refinement studies", "J. Fluids Eng. 116(3):405–413", "V&V", "10.1115/1.2910291"),
  R("asme2009", "ASME", 2009, "V&V 20-2009: Standard for Verification and Validation in Computational Fluid Dynamics and Heat Transfer", "American Society of Mechanical Engineers", "V&V"),
  R("nasatmr", "NASA Langley Research Center", 2024, "Turbulence Modeling Resource (TMR)", "turbmodels.larc.nasa.gov", "Validation", undefined, "https://turbmodels.larc.nasa.gov"),
  // ——— FSI
  R("williamson2004", "Williamson, C.H.K., Govardhan, R.", 2004, "Vortex-induced vibrations", "Annu. Rev. Fluid Mech. 36:413–455", "FSI", "10.1146/annurev.fluid.36.050802.122128"),
  R("govardhan2000", "Govardhan, R., Williamson, C.H.K.", 2000, "Modes of vortex formation and frequency response of a freely vibrating cylinder", "J. Fluid Mech. 420:85–130", "FSI", "10.1017/S0022112000001233"),
  R("anagnostopoulos1992", "Anagnostopoulos, P., Bearman, P.W.", 1992, "Response characteristics of a vortex-excited cylinder at low Reynolds numbers", "J. Fluids Struct. 6(1):39–50", "FSI", "10.1016/0889-9746(92)90054-7"),
  R("shiels2001", "Shiels, D., Leonard, A., Roshko, A.", 2001, "Flow-induced vibration of a circular cylinder at limiting structural parameters", "J. Fluids Struct. 15(1):3–21", "FSI", "10.1006/jfls.2000.0330"),
  R("singh2005", "Singh, S.P., Mittal, S.", 2005, "Vortex-induced oscillations at low Reynolds numbers: hysteresis and vortex-shedding modes", "J. Fluids Struct. 20(8):1085–1104", "FSI", "10.1016/j.jfluidstructs.2005.05.011"),
  R("causin2005", "Causin, P., Gerbeau, J.-F., Nobile, F.", 2005, "Added-mass effect in the design of partitioned algorithms for fluid–structure problems", "Comput. Methods Appl. Mech. Eng. 194(42–44):4506–4527", "FSI", "10.1016/j.cma.2004.12.005"),
  R("bungartz2016", "Bungartz, H.-J., Lindner, F., Gatzhammer, B., et al.", 2016, "preCICE – a fully parallel library for multi-physics surface coupling", "Computers & Fluids 141:250–258", "FSI", "10.1016/j.compfluid.2016.04.003"),
  R("hron2006", "Hron, J., Turek, S.", 2006, "A monolithic FEM/multigrid solver for an ALE formulation of fluid–structure interaction with applications in biomechanics", "In: Bungartz, Schäfer (eds.) Fluid–Structure Interaction, LNCSE 53, Springer, pp. 146–170", "FSI", "10.1007/3-540-34596-5_7"),
  // ——— ML / AI
  R("raissi2019", "Raissi, M., Perdikaris, P., Karniadakis, G.E.", 2019, "Physics-informed neural networks: a deep learning framework for solving forward and inverse problems involving nonlinear partial differential equations", "J. Comput. Phys. 378:686–707", "ML", "10.1016/j.jcp.2018.10.045"),
  R("duraisamy2019", "Duraisamy, K., Iaccarino, G., Xiao, H.", 2019, "Turbulence modeling in the age of data", "Annu. Rev. Fluid Mech. 51:357–377", "ML", "10.1146/annurev-fluid-010518-040547"),
  R("brunton2020", "Brunton, S.L., Noack, B.R., Koumoutsakos, P.", 2020, "Machine learning for fluid mechanics", "Annu. Rev. Fluid Mech. 52:477–508", "ML", "10.1146/annurev-fluid-010719-060214"),
  R("ling2016", "Ling, J., Kurzawski, A., Templeton, J.", 2016, "Reynolds averaged turbulence modelling using deep neural networks with embedded invariance", "J. Fluid Mech. 807:155–166", "ML", "10.1017/jfm.2016.615"),
  R("kochkov2021", "Kochkov, D., Smith, J.A., Alieva, A., Wang, Q., Brenner, M.P., Hoyer, S.", 2021, "Machine learning–accelerated computational fluid dynamics", "Proc. Natl. Acad. Sci. USA 118(21):e2101784118", "ML", "10.1073/pnas.2101784118"),
  R("li2021", "Li, Z., Kovachki, N., Azizzadenesheli, K., et al.", 2021, "Fourier neural operator for parametric partial differential equations", "ICLR 2021 (arXiv:2010.08895)", "ML", undefined, "https://arxiv.org/abs/2010.08895"),
];

export const refById = (id: string) => references.find((r) => r.id === id);
export const refText = (r: Reference) => `${r.authors} (${r.year}). ${r.title}. ${r.venue}.${r.doi ? " doi:" + r.doi : ""}`;
