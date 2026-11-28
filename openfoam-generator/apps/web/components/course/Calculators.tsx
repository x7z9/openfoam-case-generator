"use client";

import { useState, type ReactNode } from "react";
import { PageHead, Card, Tex, cx } from "@/components/site/ui";
import { fmt } from "@/lib/site/foam";

function F({ label, v, set, unit, step }: { label: string; v: number; set: (x: number) => void; unit?: string; step?: number }) {
  const [t, setT] = useState(String(v));
  return (
    <label className="flex items-center justify-between gap-3 text-[13px] text-mute">
      <span>
        {label} {unit && <span className="text-faint">[{unit}]</span>}
      </span>
      <input
        type="text"
        inputMode="decimal"
        data-step={step}
        value={t}
        onChange={(e) => {
          setT(e.target.value);
          const x = parseFloat(e.target.value);
          if (Number.isFinite(x)) set(x);
        }}
        className="w-32 rounded-lg border border-line bg-white px-3 py-1.5 text-right font-mono text-[13px] text-ink outline-none focus:border-accent"
      />
    </label>
  );
}
const Out = ({ k, v, hi }: { k: ReactNode; v: string; hi?: boolean }) => (
  <div className="flex items-baseline justify-between gap-4 border-t border-line py-2 text-[13.5px]">
    <span className="text-mute">{k}</span>
    <span className={cx("font-mono", hi ? "text-accent" : "text-ink")}>{v}</span>
  </div>
);
const Box = ({ title, sub, children }: { title: string; sub: string; children: ReactNode }) => (
  <Card className="p-6">
    <h3 className="font-serif text-xl text-ink">{title}</h3>
    <p className="mb-5 mt-1 text-[12.5px] text-faint">{sub}</p>
    <div className="space-y-3">{children}</div>
  </Card>
);

function Dimless() {
  const [U, setU] = useState(10),
    [L, setL] = useState(1),
    [nu, setNu] = useState(1.5e-5),
    [a, setA] = useState(343);
  return (
    <Box title="Reynolds & Mach number" sub="Pick the solver class from Re and Ma.">
      <div className="flex gap-2 text-[12px]">
        <button className="rounded-full border border-line px-3 py-1 hover:border-ink" onClick={() => { setNu(1.516e-5); setA(343); }}>Air 20 °C</button>
        <button className="rounded-full border border-line px-3 py-1 hover:border-ink" onClick={() => { setNu(1.004e-6); setA(1482); }}>Water 20 °C</button>
      </div>
      <F label="Velocity U" v={U} set={setU} unit="m/s" />
      <F label="Length L" v={L} set={setL} unit="m" />
      <F label="ν" v={nu} set={setNu} unit="m²/s" />
      <F label="Speed of sound a" v={a} set={setA} unit="m/s" />
      <div className="pt-2">
        <Out k="Re = UL/ν" v={fmt((U * L) / nu, 4)} hi />
        <Out k="Ma = U/a" v={fmt(U / a, 3)} hi />
        <Out k="Solver class" v={U / a < 0.3 ? "incompressible" : U / a < 1 ? "compressible (pressure-based)" : "supersonic (density-based)"} />
      </div>
    </Box>
  );
}

function YPlus() {
  const [U, setU] = useState(40),
    [L, setL] = useState(1),
    [nu, setNu] = useState(1.5e-5),
    [yp, setYp] = useState(1),
    [r, setR] = useState(1.15);
  const Re = (U * L) / nu,
    cf = 0.026 * Math.pow(Re, -1 / 7),
    ut = U * Math.sqrt(cf / 2),
    y = (yp * nu) / ut,
    delta = 0.37 * L * Math.pow(Re, -0.2);
  const n = Math.log(1 + (delta * (r - 1)) / (2 * y)) / Math.log(r);
  return (
    <Box title="First-cell height for target y⁺" sub="Flat-plate estimate: Cf = 0.026 Re^(-1/7).">
      <F label="Velocity U" v={U} set={setU} unit="m/s" />
      <F label="Plate length L" v={L} set={setL} unit="m" />
      <F label="ν" v={nu} set={setNu} unit="m²/s" />
      <F label="Target y⁺" v={yp} set={setYp} />
      <F label="Growth ratio r" v={r} set={setR} />
      <div className="pt-2">
        <Out k="Re_L" v={fmt(Re, 4)} />
        <Out k="u_τ" v={`${fmt(ut)} m/s`} />
        <Out k="Cell-centre height y_P" v={`${fmt(y)} m`} />
        <Out k="First cell height Δ₁ = 2 y_P" v={`${fmt(2 * y)} m`} hi />
        <Out k="BL thickness δ" v={`${fmt(delta)} m`} />
        <Out k="Layers to span δ" v={fmt(n, 3)} hi />
      </div>
    </Box>
  );
}

function Turb() {
  const [U, setU] = useState(10),
    [I, setI] = useState(1),
    [l, setL] = useState(0.01),
    [nu, setNu] = useState(1.5e-5);
  const k = 1.5 * Math.pow((U * I) / 100, 2),
    cm = 0.09,
    eps = Math.pow(cm, 0.75) * Math.pow(k, 1.5) / l,
    om = Math.sqrt(k) / (Math.pow(cm, 0.25) * l);
  return (
    <Box title="Turbulence inlet values" sub="k, ε, ω, ν_t from intensity and length scale.">
      <F label="Velocity U" v={U} set={setU} unit="m/s" />
      <F label="Intensity I" v={I} set={setI} unit="%" />
      <F label="Length scale ℓ (≈ 0.07 D_h)" v={l} set={setL} unit="m" />
      <F label="ν" v={nu} set={setNu} unit="m²/s" />
      <div className="pt-2">
        <Out k="k = 1.5 (U I)²" v={`${fmt(k)} m²/s²`} hi />
        <Out k="ε = Cμ^¾ k^1.5 / ℓ" v={`${fmt(eps)} m²/s³`} hi />
        <Out k="ω = √k /(Cμ^¼ ℓ)" v={`${fmt(om)} 1/s`} hi />
        <Out k="ν_t = k/ω" v={`${fmt(k / om)} m²/s`} />
        <Out k="ν_t / ν" v={fmt(k / om / nu, 3)} />
        <Out k="ñ (SA) ≈ √1.5 U I ℓ  |  4 ν" v={`${fmt(Math.sqrt(1.5) * ((U * I) / 100) * l)}  |  ${fmt(4 * nu)}`} />
      </div>
    </Box>
  );
}

function Dt() {
  const [U, setU] = useState(10),
    [dx, setDx] = useState(0.005),
    [co, setCo] = useState(0.5),
    [a, setA] = useState(343),
    [T, setT] = useState(1);
  const dt = (co * dx) / U,
    dta = (co * dx) / (U + a);
  return (
    <Box title="Time step from Courant number" sub="Convective and acoustic limits.">
      <F label="Velocity U" v={U} set={setU} unit="m/s" />
      <F label="Smallest cell size Δx" v={dx} set={setDx} unit="m" />
      <F label="Target Co" v={co} set={setCo} />
      <F label="Speed of sound a" v={a} set={setA} unit="m/s" />
      <F label="Physical time T" v={T} set={setT} unit="s" />
      <div className="pt-2">
        <Out k="Δt (convective)" v={`${fmt(dt)} s`} hi />
        <Out k="Δt (acoustic, density-based)" v={`${fmt(dta)} s`} />
        <Out k="Steps for T" v={fmt(T / dt, 4)} />
      </div>
    </Box>
  );
}

function GCI() {
  const [f1, setF1] = useState(-0.379),
    [f2, setF2] = useState(-0.37),
    [f3, setF3] = useState(-0.3412),
    [r, setR] = useState(2),
    [Fs, setFs] = useState(1.25);
  const e32 = f3 - f2,
    e21 = f2 - f1;
  const ratio = e32 / e21;
  const osc = ratio < 0;
  const p = Math.log(Math.abs(ratio)) / Math.log(r);
  const rp = Math.pow(r, p);
  const fext = (rp * f1 - f2) / (rp - 1);
  const g21 = (Fs * Math.abs((f2 - f1) / f1)) / (rp - 1);
  const g32 = (Fs * Math.abs((f3 - f2) / f2)) / (rp - 1);
  return (
    <Box title="Grid convergence index (Roache)" sub="Three grids: f₁ fine, f₂ medium, f₃ coarse, constant refinement ratio r.">
      <F label="f₁ (fine)" v={f1} set={setF1} />
      <F label="f₂ (medium)" v={f2} set={setF2} />
      <F label="f₃ (coarse)" v={f3} set={setF3} />
      <F label="Refinement ratio r" v={r} set={setR} />
      <F label="Safety factor Fs" v={Fs} set={setFs} />
      <div className="pt-2">
        <Out k={<Tex tex="p=\ln|\varepsilon_{32}/\varepsilon_{21}|/\ln r" />} v={osc ? "oscillatory" : fmt(p, 4)} hi />
        <Out k="Extrapolated f_ext" v={osc ? "–" : fmt(fext, 5)} />
        <Out k="GCI₂₁ (fine)" v={osc ? "–" : `${fmt(g21 * 100, 3)} %`} hi />
        <Out k="GCI₃₂" v={osc ? "–" : `${fmt(g32 * 100, 3)} %`} />
        <Out k="Asymptotic range GCI₃₂/(r^p GCI₂₁)" v={osc ? "–" : fmt(g32 / (rp * g21), 4)} />
      </div>
    </Box>
  );
}

function Ra() {
  const [dT, setDT] = useState(10),
    [H, setH] = useState(1),
    [T0, setT0] = useState(300),
    [nu, setNu] = useState(1.5e-5),
    [Pr, setPr] = useState(0.71);
  const beta = 1 / T0,
    ra = (9.81 * beta * dT * Math.pow(H, 3) * Pr) / (nu * nu);
  return (
    <Box title="Rayleigh number & Boussinesq validity" sub="Ideal-gas β = 1/T.">
      <F label="ΔT" v={dT} set={setDT} unit="K" />
      <F label="Height H" v={H} set={setH} unit="m" />
      <F label="Mean T" v={T0} set={setT0} unit="K" />
      <F label="ν" v={nu} set={setNu} unit="m²/s" />
      <F label="Pr" v={Pr} set={setPr} />
      <div className="pt-2">
        <Out k="Ra = gβΔT H³ Pr/ν²" v={fmt(ra, 4)} hi />
        <Out k="Nu (fit 0.142 Ra^0.299, cavity)" v={fmt(0.142 * Math.pow(ra, 0.299), 3)} />
        <Out k="Boussinesq valid? (βΔT < 0.1)" v={beta * dT < 0.1 ? "yes" : "no — use compressible buoyant solver"} />
        <Out k="Regime" v={ra < 1e9 ? "laminar" : "turbulent"} />
      </div>
    </Box>
  );
}

export default function Calculators() {
  return (
    <div className="fade-in">
      <PageHead eyebrow="Calculators" title="Back-of-the-envelope tools you need before every simulation" sub="All formulas are the ones used by the project generators, so you can cross-check any derived value." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Dimless />
        <YPlus />
        <Turb />
        <Dt />
        <GCI />
        <Ra />
      </div>
    </div>
  );
}
