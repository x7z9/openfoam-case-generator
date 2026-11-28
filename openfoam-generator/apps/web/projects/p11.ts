import type { Project } from "@/lib/site/types";
import { fmt } from "@/lib/site/foam";
import { f } from "@/lib/site/foam";
import { cavityFiles } from "./p01";

const project: Project = {
  id: "ml-surrogate",
  code: "P11",
  title: "CFD-driven machine learning: surrogate & physics-informed models",
  subtitle: "Latin-hypercube OpenFOAM campaign → Gaussian-process and deep-ensemble surrogates → active learning, plus a PINN",
  category: "AI / ML for CFD",
  level: "PhD",
  solver: "icoFoam (data generation) + Python (scikit-learn, PyTorch)",
  hours: "12–16 h",
  cells: "2.3 k per run × 60–100 runs",
  industry: "Digital twins, design-space exploration, real-time what-if tools, uncertainty quantification and optimisation loops in aerospace, automotive and energy R&D.",
  summary:
    "A fully automated, reproducible pipeline: the parametric lid-driven cavity (Reynolds number × aspect ratio) is sampled with a Latin-hypercube design, hundreds of OpenFOAM runs are executed in parallel with templated cases, flow descriptors (minimum centre-line velocity, vortex-induced extrema, mean kinetic energy) are extracted automatically, and two surrogates (ARD-Matérn Gaussian process and a PyTorch deep ensemble) are trained with cross-validation. An uncertainty-driven active-learning step proposes the next CFD runs. A minimal PINN for Poiseuille flow shows the physics-informed alternative.",
  objectives: [
    "Automate parametric CFD campaigns (templating, parallel execution, failure handling, results database).",
    "Build and validate surrogate models with K-fold cross-validation, R² and RMSE in physical units.",
    "Quantify epistemic uncertainty (GP posterior variance, ensemble spread) and use it for active learning.",
    "Understand the PINN loss (PDE residual + BC) and its limits compared with data-driven surrogates.",
  ],
  physics: [
    "Same physics as P01 (steady laminar cavity), but now the output is a map f(Re, AR) instead of a single flow field.",
    "u_min on the vertical centre-line decreases from ≈ −0.21 (Re=100) to ≈ −0.38 (Re=1000) in the square cavity – a smooth monotone function ideal for surrogate learning.",
  ],
  equations: [
    { label: "Gaussian-process posterior", tex: "\\mu_*(\\mathbf x)=\\mathbf k_*^{T}(K+\\sigma_n^2I)^{-1}\\mathbf y,\\quad \\sigma_*^2(\\mathbf x)=k(\\mathbf x,\\mathbf x)-\\mathbf k_*^{T}(K+\\sigma_n^2I)^{-1}\\mathbf k_*" },
    { label: "Matérn-5/2 kernel (ARD)", tex: "k(r)=\\sigma_f^2\\left(1+\\sqrt5 r+\\tfrac53r^2\\right)e^{-\\sqrt5 r},\\; r^2=\\sum_i\\frac{(x_i-x_i')^2}{\\ell_i^2}" },
    { label: "Deep ensemble predictive moments", tex: "\\mu(\\mathbf x)=\\frac1M\\sum_m f_m(\\mathbf x),\\quad \\sigma^2(\\mathbf x)=\\frac1M\\sum_m\\big(f_m(\\mathbf x)-\\mu(\\mathbf x)\\big)^2" },
    { label: "PINN loss", tex: "\\mathcal L=\\frac1{N_f}\\sum_i\\big|\\mathcal N[u_\\theta](x_i)\\big|^2+\\frac{\\lambda_b}{N_b}\\sum_j\\big|u_\\theta(x_j)-g_j\\big|^2" },
    { label: "Cross-validation score", tex: "R^2=1-\\frac{\\sum_i(y_i-\\hat y_i)^2}{\\sum_i(y_i-\\bar y)^2}" },
    { label: "Acquisition (max-variance)", tex: "\\mathbf x_{next}=\\arg\\max_{\\mathbf x}\\sum_k\\sigma^2_{*,k}(\\mathbf x)/\\operatorname{Var}(y_k)" },
  ],
  params: [
    { key: "nSamples", label: "Number of CFD runs", value: 60, min: 20, max: 300, step: 10, int: true, hint: "≥ 10 × dimensions (here 2)" },
    { key: "ReMin", label: "Re minimum", value: 100, min: 10, max: 500, step: 10, group: "Design space" },
    { key: "ReMax", label: "Re maximum", value: 1500, min: 600, max: 3000, step: 50, group: "Design space" },
    { key: "ARmin", label: "Aspect ratio minimum (H/L)", value: 0.5, min: 0.25, max: 1, step: 0.05, group: "Design space" },
    { key: "ARmax", label: "Aspect ratio maximum (H/L)", value: 2, min: 1, max: 3, step: 0.05, group: "Design space" },
    { key: "ncell", label: "Cells across width", value: 48, min: 24, max: 128, step: 4, int: true, group: "CFD" },
    { key: "tconv", label: "Run length", unit: "L/U", value: 100, min: 40, max: 300, step: 10, group: "CFD" },
    { key: "workers", label: "Parallel workers", value: 4, min: 1, max: 64, step: 1, int: true, group: "CFD" },
  ],
  derived: (p) => {
    const dx = 1 / p.ncell;
    const dt = 0.5 * dx;
    const steps = p.tconv / dt;
    const cellsMean = p.ncell * p.ncell * ((p.ARmin + p.ARmax) / 2);
    const cs = steps * cellsMean;
    const tRun = (cs * 4e-6) / 60;
    return [
      { label: "Time step (Co = 0.5, L = U = 1)", value: fmt(dt, 3) },
      { label: "Steps per run", value: fmt(steps, 4) },
      { label: "Mean cells per run", value: fmt(cellsMean, 4) },
      { label: "Est. wall-time per run", value: `${fmt(tRun, 2)} min`, note: "rule-of-thumb 4 µs / cell-step" },
      { label: "Campaign wall time", value: `${fmt((tRun * p.nSamples) / p.workers / 60, 2)} h`, note: `${p.workers} workers` },
      { label: "Samples per dimension", value: fmt(Math.pow(p.nSamples, 1 / 2), 3), warn: p.nSamples < 30, note: p.nSamples < 30 ? "too few for ARD-GP hyper-parameters" : "OK" },
    ];
  },
  files: (p) => {
    const tpl = cavityFiles({
      L: "@@L@@",
      H: "@@H@@",
      D: "@@D@@",
      NX: "@@NX@@",
      NY: "@@NY@@",
      U: "@@U@@",
      NU: "@@NU@@",
      DT: "@@DT@@",
      TEND: "@@TEND@@",
      WI: "@@WI@@",
      XM: "@@XM@@",
      YM: "@@YM@@",
      ZM: "@@ZM@@",
    }).map((c) => ({ ...c, path: "template/" + c.path }));

    const sweep = `#!/usr/bin/env python3
"""Latin-hypercube CFD campaign for the cavity: Reynolds number (log-uniform) x aspect ratio.
usage: python3 scripts/run_sweep.py [n_samples]      -> writes dataset.csv"""
import glob, os, re, shutil, subprocess, sys, csv
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.stats import qmc

N = int(sys.argv[1]) if len(sys.argv) > 1 else ${p.nSamples}
RE_RANGE, AR_RANGE = (${p.ReMin}, ${p.ReMax}), (${p.ARmin}, ${p.ARmax})
NCELL, TCONV, CO, WORKERS = ${p.ncell}, ${p.tconv}, 0.5, ${p.workers}
TEMPLATE, RUNS = "template", "runs"

def make_case(idx, Re, AR):
    case = f"{RUNS}/case_{idx:03d}"
    if os.path.exists(case): shutil.rmtree(case)
    shutil.copytree(TEMPLATE, case)
    nx, ny = NCELL, int(round(NCELL * AR))
    dx = min(1.0 / nx, AR / ny)
    d = dict(L=1, H=f"{AR:.6g}", D=0.1, NX=nx, NY=ny, U=1, NU=f"{1.0/Re:.8g}", DT=f"{CO*dx:.4g}",
             TEND=TCONV, WI=TCONV, XM=0.5, YM=f"{AR/2:.6g}", ZM=0.05)
    for root, _, files in os.walk(case):
        for fn in files:
            p = os.path.join(root, fn); s = open(p).read()
            for k, v in d.items(): s = s.replace(f"@@{k}@@", str(v))
            open(p, "w").write(s)
    return case

def mean_ke(case):
    times = [t for t in os.listdir(case) if re.fullmatch(r"\\d+(\\.\\d+)?(e[+-]?\\d+)?", t)]
    txt = open(f"{case}/{max(times, key=float)}/U").read()
    m = re.search(r"internalField\\s+nonuniform\\s+List<vector>\\s*\\n(\\d+)\\n\\(\\n(.*?)\\n\\)\\n;", txt, re.S)
    u = np.array([[float(x) for x in s.split()] for s in re.findall(r"\\(([^()]+)\\)", m.group(2))])
    return 0.5 * np.mean(np.sum(u ** 2, axis=1))          # uniform cells -> volume average = arithmetic mean

def run_case(args):
    idx, Re, AR = args
    nan = (idx, Re, AR, np.nan, np.nan, np.nan, np.nan, np.nan)
    try:
        case = make_case(idx, Re, AR)
        for cmd in ("blockMesh", "icoFoam"):
            with open(f"{case}/log.{cmd}", "w") as lg:
                if subprocess.run(cmd, shell=True, cwd=case, stdout=lg, stderr=subprocess.STDOUT).returncode: return nan
        tdir = sorted(glob.glob(f"{case}/postProcessing/centerlines/*"), key=lambda s: float(s.split("/")[-1]))[-1]
        v = np.loadtxt(glob.glob(tdir + "/vertical*.xy")[0]); h = np.loadtxt(glob.glob(tdir + "/horizontal*.xy")[0])
        i = v[:, 3].argmin()
        return (idx, Re, AR, v[i, 3], v[i, 1] / AR, h[:, 4].max(), h[:, 4].min(), mean_ke(case))
    except Exception as e:
        print("case", idx, "failed:", e); return nan

if __name__ == "__main__":
    os.makedirs(RUNS, exist_ok=True)
    u = qmc.LatinHypercube(d=2, seed=42).random(N)
    logRe = qmc.scale(u[:, :1], np.log10(RE_RANGE[0]), np.log10(RE_RANGE[1]))[:, 0]
    AR = qmc.scale(u[:, 1:], *AR_RANGE)[:, 0]
    jobs = [(i, 10 ** logRe[i], AR[i]) for i in range(N)]
    with ProcessPoolExecutor(WORKERS) as ex: rows = list(ex.map(run_case, jobs))
    with open("dataset.csv", "w", newline="") as fo:
        w = csv.writer(fo); w.writerow(["idx", "Re", "AR", "umin", "y_umin", "vmax", "vmin", "KE"]); w.writerows(rows)
    ok = sum(not np.isnan(r[3]) for r in rows)
    print(f"{ok}/{N} cases succeeded -> dataset.csv")
`;

    const train = `#!/usr/bin/env python3
"""Surrogates for cavity-flow descriptors:  (1) ARD-Matern GP,  (2) deep ensemble (PyTorch),  (3) active-learning proposals."""
import numpy as np, pandas as pd, torch, torch.nn as nn
from sklearn.gaussian_process import GaussianProcessRegressor as GPR
from sklearn.gaussian_process.kernels import ConstantKernel as C, Matern, WhiteKernel
from sklearn.model_selection import KFold, train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import r2_score, mean_squared_error
from scipy.stats import qmc
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

TARGETS = ["umin", "vmax", "KE"]
df = pd.read_csv("dataset.csv").dropna()
X = np.c_[np.log10(df.Re.values), df.AR.values]; Y = df[TARGETS].values
xs, ys = StandardScaler().fit(X), StandardScaler().fit(Y)
Xs, Ys = xs.transform(X), ys.transform(Y)
print(f"{len(df)} valid CFD samples")

def make_gp():
    k = C(1.0, (1e-2, 1e2)) * Matern(length_scale=[1.0, 1.0], length_scale_bounds=(1e-2, 1e2), nu=2.5) + WhiteKernel(1e-5, (1e-9, 1e-1))
    return GPR(kernel=k, n_restarts_optimizer=5, random_state=0)

# ---------- 1. Gaussian process, 5-fold CV --------------------------------------------------
pred = np.zeros_like(Ys)
for tr, te in KFold(5, shuffle=True, random_state=0).split(Xs):
    for j in range(Y.shape[1]): pred[te, j] = make_gp().fit(Xs[tr], Ys[tr, j]).predict(Xs[te])
P = ys.inverse_transform(pred)
print("\\nGP 5-fold cross-validation")
for j, t in enumerate(TARGETS):
    print(f"  {t:5s}: R2 = {r2_score(Y[:, j], P[:, j]):.4f}   RMSE = {np.sqrt(mean_squared_error(Y[:, j], P[:, j])):.4e}")
gps = [make_gp().fit(Xs, Ys[:, j]) for j in range(Y.shape[1])]

# ---------- 2. Deep ensemble ---------------------------------------------------------------
class Net(nn.Module):
    def __init__(s, i, o, w=64):
        super().__init__(); s.f = nn.Sequential(nn.Linear(i, w), nn.SiLU(), nn.Linear(w, w), nn.SiLU(), nn.Linear(w, o))
    def forward(s, x): return s.f(x)
def train_net(Xtr, Ytr, seed, epochs=3000):
    torch.manual_seed(seed); net = Net(Xtr.shape[1], Ytr.shape[1])
    opt = torch.optim.Adam(net.parameters(), 1e-2, weight_decay=1e-6); sch = torch.optim.lr_scheduler.CosineAnnealingLR(opt, epochs)
    Xt, Yt = torch.tensor(Xtr, dtype=torch.float32), torch.tensor(Ytr, dtype=torch.float32)
    for _ in range(epochs):
        opt.zero_grad(); loss = ((net(Xt) - Yt) ** 2).mean(); loss.backward(); opt.step(); sch.step()
    return net
def ens_predict(nets, x):
    with torch.no_grad(): o = torch.stack([n(torch.tensor(x, dtype=torch.float32)) for n in nets]).numpy()
    return o.mean(0), o.std(0)
Xtr, Xte, Ytr, Yte = train_test_split(Xs, Ys, test_size=0.2, random_state=1)
nets = [train_net(Xtr, Ytr, s) for s in range(5)]
mu, sd = ens_predict(nets, Xte); Pm = ys.inverse_transform(mu); Yt = ys.inverse_transform(Yte)
print("\\nDeep ensemble (20 % hold-out)")
for j, t in enumerate(TARGETS): print(f"  {t:5s}: R2 = {r2_score(Yt[:, j], Pm[:, j]):.4f}   mean predictive sigma (std. units) = {sd[:, j].mean():.3f}")

# ---------- 3. Active learning: where is the GP least certain? -----------------------------
lo, hi = X.min(0), X.max(0)
cand = qmc.scale(qmc.LatinHypercube(d=2, seed=7).random(4000), lo, hi); cs = xs.transform(cand)
var = sum(gp.predict(cs, return_std=True)[1] ** 2 for gp in gps)
chosen = []
for i in np.argsort(-var):
    if all(np.linalg.norm((cs[i] - cs[j])) > 0.4 for j in chosen): chosen.append(i)
    if len(chosen) == 5: break
nxt = pd.DataFrame({"Re": 10 ** cand[chosen, 0], "AR": cand[chosen, 1]}); nxt.to_csv("next_samples.csv", index=False)
print("\\nProposed next CFD runs (max GP variance):\\n", nxt.round(3).to_string(index=False))

# ---------- plots --------------------------------------------------------------------------
g1, g2 = np.meshgrid(np.linspace(lo[0], hi[0], 80), np.linspace(lo[1], hi[1], 80))
G = xs.transform(np.c_[g1.ravel(), g2.ravel()])
m, s = gps[0].predict(G, return_std=True)
m = m * ys.scale_[0] + ys.mean_[0]; s = s * ys.scale_[0]
fig, ax = plt.subplots(1, 3, figsize=(13, 3.6))
c0 = ax[0].contourf(10 ** g1, g2, m.reshape(g1.shape), 30); plt.colorbar(c0, ax=ax[0]); ax[0].scatter(df.Re, df.AR, c="w", s=8, edgecolors="k")
ax[0].set_xscale("log"); ax[0].set_title("GP mean: u_min"); ax[0].set_xlabel("Re"); ax[0].set_ylabel("H/L")
c1 = ax[1].contourf(10 ** g1, g2, s.reshape(g1.shape), 30, cmap="magma"); plt.colorbar(c1, ax=ax[1]); ax[1].plot(nxt.Re, nxt.AR, "c*", ms=12)
ax[1].set_xscale("log"); ax[1].set_title("GP sigma + next runs"); ax[1].set_xlabel("Re")
ax[2].plot(Y[:, 0], P[:, 0], "o", ms=4); ax[2].plot([Y[:, 0].min(), Y[:, 0].max()], [Y[:, 0].min(), Y[:, 0].max()], "k--")
ax[2].set_title("CV parity: u_min"); ax[2].set_xlabel("CFD"); ax[2].set_ylabel("GP (held-out)")
plt.tight_layout(); plt.savefig("surrogate.png", dpi=170); print("saved surrogate.png")
`;

    const pinn = `#!/usr/bin/env python3
"""Minimal PINN: laminar Poiseuille flow  nu u'' = dp/dx = -G on y in [0,1],  u(0)=u(1)=0.
Exact solution u = G/(2 nu) y (1-y).  Demonstrates residual loss + BC loss + autograd derivatives."""
import torch, torch.nn as nn
torch.manual_seed(0)
nu, G = 0.01, 1.0
net = nn.Sequential(nn.Linear(1, 32), nn.Tanh(), nn.Linear(32, 32), nn.Tanh(), nn.Linear(32, 1))
opt = torch.optim.Adam(net.parameters(), 2e-3)
yb = torch.tensor([[0.0], [1.0]])
for it in range(6001):
    y = torch.rand(256, 1, requires_grad=True)
    u = net(y)
    du = torch.autograd.grad(u, y, torch.ones_like(u), create_graph=True)[0]
    d2u = torch.autograd.grad(du, y, torch.ones_like(du), create_graph=True)[0]
    loss_pde = ((nu * d2u + G) ** 2).mean()                      # residual of  nu u'' + G = 0
    loss_bc = (net(yb) ** 2).mean()
    loss = loss_pde / G ** 2 + 100.0 * loss_bc / (G / (8 * nu)) ** 2   # non-dimensionalised weights
    opt.zero_grad(); loss.backward(); opt.step()
    if it % 1000 == 0: print(f"iter {it:5d}  loss {loss.item():.3e}")
yt = torch.linspace(0, 1, 101).reshape(-1, 1)
ex = G / (2 * nu) * yt * (1 - yt)
err = (net(yt) - ex).abs().max().item() / ex.max().item()
print(f"max relative error vs analytical solution: {err:.3%}")
`;

    return [
      ...tpl,
      f("scripts/run_sweep.py", sweep, "python"),
      f("scripts/train_surrogate.py", train, "python"),
      f("scripts/pinn_poiseuille.py", pinn, "python"),
      f("requirements.txt", "numpy>=1.24\nscipy>=1.10\npandas>=2.0\nscikit-learn>=1.3\nmatplotlib>=3.7\ntorch>=2.1\n", "text"),
      f(
        "Allrun",
        `#!/bin/sh
# Full pipeline: CFD campaign -> surrogate training. Requires OpenFOAM in PATH and: pip install -r requirements.txt
cd "\${0%/*}" || exit 1
set -e
python3 scripts/run_sweep.py ${p.nSamples}
python3 scripts/train_surrogate.py
python3 scripts/pinn_poiseuille.py
`,
        "bash",
      ),
    ];
  },
  geometry: {
    description: "Rectangular lid-driven cavity of width L = 1 and height H = AR·L (2-D, one cell thick). The template case is identical to P01 but contains @@PLACEHOLDERS@@ that the Python driver replaces for each sample.",
    model: [
      "No CAD needed – the geometry is itself the design variable AR (parametric geometry → ML).",
      "Industry transfer: replace the template by any parameterised OpenFOAM case (e.g. P04 airfoil with t/c and α, P10 Ahmed body with φ) and replace the output extraction; the sampling/training scripts are unchanged.",
      "Recommended open-source extensions: Dakota or SALib for sensitivity analysis, Optuna/BoTorch for Bayesian optimisation, foamlib for pythonic case editing.",
    ],
    notes: [
      "Templates contain no OpenFOAM macros ($) so simple string replacement is safe.",
      "A failed CFD run returns NaN and is dropped automatically – the pipeline never stops on single failures.",
      "Log-uniform sampling in Re gives uniform resolution of the physics (viscous effects scale with log Re).",
    ],
    extensions: ["Multi-fidelity: combine 24² and 96² cavities (co-kriging / residual learning)", "Neural operators (Fourier Neural Operator) on full fields", "Reduced-order models: POD + Galerkin or POD-GP interpolation", "Turbulence-closure learning (TBNN, FIML) – see Module 12"],
  },
  steps: [
    { title: "Install Python environment", text: "Use a virtual environment; torch CPU build is sufficient.", cmd: "python3 -m venv .venv && source .venv/bin/activate\nunzip ml-surrogate.zip -d ml && cd ml\npip install -r requirements.txt" },
    { title: "Smoke test (1 CFD run)", text: "Verify the template by running a single case manually before the campaign.", cmd: "source /usr/lib/openfoam/openfoam2312/etc/bashrc\npython3 scripts/run_sweep.py 1\nls runs/case_000" },
    { title: "Run the campaign", text: "Parallel LHS design – safe to interrupt and restart (cases are regenerated).", cmd: "python3 scripts/run_sweep.py 60 | tee sweep.log" },
    { title: "Train surrogates", text: "Prints CV metrics, writes next_samples.csv and surrogate.png.", cmd: "python3 scripts/train_surrogate.py" },
    { title: "Close the active-learning loop", text: "Run the proposed cases (append to dataset.csv), retrain, and monitor the max GP σ – it should fall monotonically.", cmd: "python3 scripts/pinn_poiseuille.py   # optional: PINN demonstration" },
  ],
  post: [
    { title: "Sensitivity analysis", text: "Use the fitted ARD length-scales ℓ_i (printed in gp.kernel_) as a first-order sensitivity measure: short ℓ ⇒ strong dependence." },
    { title: "Check extrapolation", text: "Evaluate the surrogate outside [Re_min, Re_max] and observe σ growing – never trust it there." },
    { title: "Validate against Ghia", text: "At AR = 1, compare surrogate u_min with Ghia data: Re=100 → −0.2109, 400 → −0.3273, 1000 → −0.3829." },
  ],
  validation: [
    { metric: "GP 5-fold CV R² (u_min, v_max)", target: "> 0.99 for ≥ 50 samples", source: "course criterion" },
    { metric: "Surrogate vs Ghia (AR = 1, Re = 1000)", target: "|Δu_min| < 0.01", source: "Ghia et al. 1982" },
    { metric: "PINN max error (Poiseuille)", target: "< 1 %", source: "analytical solution" },
  ],
  pitfalls: [
    "Surrogates interpolate – they do not extrapolate. Always report σ and the training bounds.",
    "Unconverged CFD runs pollute the training set: add a steady-state check (|Δu|/u < 10⁻⁴ between two write times) before accepting a sample.",
    "Standardise inputs and outputs; mixing Re (10²–10³) with AR (≈1) destroys optimiser conditioning.",
    "PINNs struggle with high Re and stiff loss balance – weight non-dimensionally, use curriculum or data assimilation.",
  ],
  refs: ["raissi2019", "duraisamy2019", "brunton2020", "ling2016", "kochkov2021", "li2021", "rasmussen2006", "ghia1982"],
};
export default project;
