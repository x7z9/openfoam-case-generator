"use client";

import type { ReactNode } from "react";
import type { P } from "@/lib/site/types";
import { nacaYt } from "@/projects/p04";
import { ahmedPolygon } from "@/projects/p10";

const INK = "#12161c";
const ACC = "#0b5d63";
const SOFT = "#e8f2f2";
const WARM = "#b4532a";
const FAINT = "#98a0ab";

const Arrow = ({ x1, y1, x2, y2, c = INK, w = 1.6 }: { x1: number; y1: number; x2: number; y2: number; c?: string; w?: number }) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = 7;
  return (
    <g stroke={c} strokeWidth={w} fill={c}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <polygon points={`${x2},${y2} ${x2 - h * Math.cos(a - 0.4)},${y2 - h * Math.sin(a - 0.4)} ${x2 - h * Math.cos(a + 0.4)},${y2 - h * Math.sin(a + 0.4)}`} stroke="none" />
    </g>
  );
};
const T = ({ x, y, children, c = FAINT, anchor = "middle", s = 11 }: { x: number; y: number; children: ReactNode; c?: string; anchor?: "start" | "middle" | "end"; s?: number }) => (
  <text x={x} y={y} fill={c} fontSize={s} textAnchor={anchor} fontFamily="Inter, sans-serif">
    {children}
  </text>
);

export default function Schematic({ id, p }: { id: string; p: P }) {
  let body: ReactNode = null;
  if (id === "cavity") {
    body = (
      <>
        <rect x={160} y={60} width={200} height={200} fill={SOFT} stroke={INK} strokeWidth={1.5} />
        {Array.from({ length: 9 }).map((_, i) => (
          <g key={i}>
            <line x1={160 + (i + 1) * 20} y1={60} x2={160 + (i + 1) * 20} y2={260} stroke={ACC} strokeOpacity={0.18} />
            <line x1={160} y1={60 + (i + 1) * 20} x2={360} y2={60 + (i + 1) * 20} stroke={ACC} strokeOpacity={0.18} />
          </g>
        ))}
        <line x1={160} y1={60} x2={360} y2={60} stroke={WARM} strokeWidth={4} />
        <Arrow x1={190} y1={38} x2={330} y2={38} c={WARM} />
        <T x={260} y={28} c={WARM}>moving lid  U</T>
        <ellipse cx={265} cy={165} rx={52} ry={45} fill="none" stroke={ACC} strokeWidth={1.4} strokeDasharray="4 3" />
        <path d="M 313 165 l -4 -9 l 8 0 z" fill={ACC} />
        <T x={260} y={282}>L</T>
        <T x={145} y={165} anchor="end">no-slip walls</T>
        <T x={375} y={165} anchor="start">L</T>
      </>
    );
  } else if (id === "cylinder" || id === "viv-fsi") {
    const rr = [22, 30, 41, 56, 77, 105, 140];
    const viv = id === "viv-fsi";
    body = (
      <>
        <circle cx={270} cy={150} r={140} fill={SOFT} stroke={INK} strokeWidth={1.2} strokeDasharray="5 4" />
        {rr.slice(1).map((r) => (
          <circle key={r} cx={270} cy={150} r={r} fill="none" stroke={ACC} strokeOpacity={0.3} />
        ))}
        {Array.from({ length: 24 }).map((_, i) => {
          const a = (i * Math.PI) / 12;
          return <line key={i} x1={270 + 22 * Math.cos(a)} y1={150 + 22 * Math.sin(a)} x2={270 + 140 * Math.cos(a)} y2={150 + 140 * Math.sin(a)} stroke={ACC} strokeOpacity={0.2} />;
        })}
        {[45, 135, 225, 315].map((d) => (
          <line key={d} x1={270 + 22 * Math.cos((d * Math.PI) / 180)} y1={150 - 22 * Math.sin((d * Math.PI) / 180)} x2={270 + 140 * Math.cos((d * Math.PI) / 180)} y2={150 - 140 * Math.sin((d * Math.PI) / 180)} stroke={INK} strokeWidth={1.1} />
        ))}
        {viv && <circle cx={270} cy={150} r={Math.min(120, 140 * ((p.inner ?? 3) / (p.Rfar ?? 20)) * 3.2)} fill="none" stroke={WARM} strokeDasharray="3 3" />}
        <circle cx={270} cy={150} r={22} fill={INK} />
        <Arrow x1={20} y1={150} x2={110} y2={150} c={ACC} w={2} />
        <T x={62} y={140} c={ACC}>U∞</T>
        <T x={270} y={310 - 4}>O-grid · 4 blocks · arcs on wall and far field</T>
        <T x={430} y={150} anchor="start">outlet</T>
        <T x={125} y={85} anchor="end">inlet</T>
        {viv && (
          <>
            <path d="M270 128 l0 -10 l-8 -4 l16 -8 l-16 -8 l16 -8 l-16 -8 l8 -4 l0 -10" fill="none" stroke={WARM} strokeWidth={1.6} transform="translate(0,-4)" />
            <T x={300} y={60} anchor="start" c={WARM}>k, c  (linearSpring)</T>
            <Arrow x1={250} y1={150} x2={250} y2={185} c={WARM} />
            <T x={242} y={200} anchor="end" c={WARM}>y(t) — 1 DoF</T>
          </>
        )}
      </>
    );
  } else if (id === "bfs") {
    const er = p.ERx ?? 1.125;
    const hin = 90,
      H = hin * (er - 1);
    const x0 = 40,
      xs = 190,
      x1 = 490,
      y0 = 90;
    body = (
      <>
        <path d={`M${x0} ${y0} L${x0} ${y0 + hin} L${xs} ${y0 + hin} L${xs} ${y0 + hin + H} L${x1} ${y0 + hin + H} L${x1} ${y0} Z`} fill={SOFT} stroke={INK} strokeWidth={1.5} />
        <line x1={xs} y1={y0 + hin} x2={xs} y2={y0} stroke={FAINT} strokeDasharray="3 3" />
        <line x1={xs} y1={y0 + hin} x2={x1} y2={y0 + hin} stroke={FAINT} strokeDasharray="3 3" />
        <Arrow x1={x0 + 12} y1={y0 + hin / 2} x2={x0 + 72} y2={y0 + hin / 2} c={ACC} />
        <path d={`M${xs + 4} ${y0 + hin + 2} q 55 -5 100 ${H - 4} q -55 0 -100 ${-H + 4}`} fill="none" stroke={WARM} strokeWidth={1.4} />
        <T x={xs + 100} y={y0 + hin + H + 20} c={WARM}>recirculation  x_R ≈ 6.3 H</T>
        <T x={x0 + 70} y={y0 - 10}>inlet h = H/(ER−1)</T>
        <T x={xs - 10} y={y0 + hin + H / 2 + 4} anchor="end">H</T>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={x0} x2={xs} y1={y0 + hin * f} y2={y0 + hin * f} stroke={ACC} strokeOpacity={0.2} />
        ))}
        <T x={300} y={y0 - 10}>upper wall</T>
        <T x={430} y={y0 + hin + H + 40} anchor="middle">3 blocks · y⁺-graded</T>
      </>
    );
  } else if (id === "airfoil") {
    const t = (p.t ?? 12) / 100;
    const sc = 300,
      ox = 120,
      oy = 150;
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const x = i / 60;
      pts.push(`${ox + x * sc},${oy - nacaYt(x, t) * sc}`);
    }
    for (let i = 60; i >= 0; i--) {
      const x = i / 60;
      pts.push(`${ox + x * sc},${oy + nacaYt(x, t) * sc}`);
    }
    const xm = ox + 0.3 * sc;
    body = (
      <>
        <path d={`M${xm} 20 A 130 130 0 0 0 ${xm} 280 L 500 280 L 500 20 Z`} fill={SOFT} stroke={INK} strokeDasharray="5 4" />
        <line x1={xm} y1={20} x2={xm} y2={150 - nacaYt(0.3, t) * sc} stroke={INK} />
        <line x1={xm} y1={280} x2={xm} y2={150 + nacaYt(0.3, t) * sc} stroke={INK} />
        <line x1={ox + sc} y1={20} x2={ox + sc} y2={280} stroke={INK} />
        <line x1={ox + sc} y1={150} x2={500} y2={150} stroke={ACC} strokeDasharray="2 3" />
        {[0.15, 0.3, 0.5, 0.7].map((f) => (
          <path key={f} d={pts.map((q, i) => { const [x, y] = q.split(",").map(Number); const d = f * 100; const sy = y < oy ? y - d * (1 - Math.abs(x - 270) / 300) : y + d * (1 - Math.abs(x - 270) / 300); return `${i ? "L" : "M"}${x} ${sy}`; }).join(" ")} fill="none" stroke={ACC} strokeOpacity={0.22} />
        ))}
        <polygon points={pts.join(" ")} fill={INK} />
        <Arrow x1={20} y1={120} x2={80} y2={140} c={ACC} w={2} />
        <T x={44} y={112} c={ACC}>U∞, α</T>
        <T x={430} y={140} c={ACC}>wake block</T>
        <T x={xm} y={14}>x = 0.3c split</T>
        <T x={270} y={298}>C-mesh · 5 blocks · polyLine surface edges</T>
      </>
    );
  } else if (id === "natconv") {
    body = (
      <>
        <rect x={170} y={50} width={200} height={200} fill="#fff" stroke={INK} strokeWidth={1.5} />
        <rect x={162} y={50} width={8} height={200} fill={WARM} />
        <rect x={370} y={50} width={8} height={200} fill="#2f6fb5" />
        {Array.from({ length: 9 }).map((_, i) => (
          <line key={i} x1={170 + (i + 1) * 20} y1={50} x2={170 + (i + 1) * 20} y2={250} stroke={`rgb(${180 - i * 14},${100 + i * 8},${70 + i * 14})`} strokeOpacity={0.35} />
        ))}
        <path d="M205 215 L205 85 Q 270 70 335 85 L335 215 Q 270 230 205 215" fill="none" stroke={ACC} strokeWidth={1.6} />
        <path d="M205 120 l-5 10 l10 0 z" fill={ACC} />
        <T x={120} y={150} c={WARM} anchor="middle">T_hot</T>
        <T x={415} y={150} c="#2f6fb5">T_cold</T>
        <T x={270} y={42}>adiabatic</T>
        <T x={270} y={268}>adiabatic</T>
        <Arrow x1={470} y1={200} x2={470} y2={240} />
        <T x={490} y={240} anchor="start">g</T>
        <T x={270} y={290}>Ra = gβΔT H³ / (να)</T>
      </>
    );
  } else if (id === "dambreak") {
    body = (
      <>
        <path d="M110 40 L110 250 L430 250 L430 40" fill="none" stroke={INK} strokeWidth={2} />
        <rect x={111} y={146} width={52} height={104} fill="#7fb1c9" opacity={0.8} />
        <rect x={270} y={236} width={10} height={14} fill={INK} />
        <path d="M163 175 Q 220 210 270 238" fill="none" stroke="#2f6fb5" strokeDasharray="4 3" />
        <Arrow x1={170} y1={215} x2={235} y2={228} c="#2f6fb5" />
        <T x={270} y={36}>atmosphere (open)</T>
        <T x={137} y={138}>water  a × 2a</T>
        <T x={430} y={270} anchor="end">tank 4a × 4a</T>
        <T x={275} y={266}>obstacle</T>
        <Arrow x1={60} y1={180} x2={60} y2={225} />
        <T x={55} y={238} anchor="end">g</T>
      </>
    );
  } else if (id === "forwardstep") {
    body = (
      <>
        <path d="M40 220 L130 220 L130 200 L480 200 L480 60 L40 60 Z" transform="translate(0,20)" fill={SOFT} stroke={INK} strokeWidth={1.5} />
        <path d="M40 220 L130 220 L130 200 L480 200" transform="translate(0,20)" fill="none" stroke={INK} strokeWidth={3} />
        <Arrow x1={50} y1={150} x2={100} y2={150} c={ACC} w={2} />
        <T x={75} y={140} c={ACC}>Ma</T>
        <path d="M118 240 Q 105 190 85 120 L60 80" fill="none" stroke={WARM} strokeWidth={1.6} strokeDasharray="5 3" />
        <path d="M130 215 Q 200 190 250 120" fill="none" stroke={WARM} strokeWidth={1.4} strokeDasharray="5 3" />
        <T x={105} y={72} c={WARM} anchor="start">bow shock</T>
        <T x={270} y={160} c={WARM} anchor="start">reflected shock · Mach stem</T>
        <T x={290} y={285}>3 m × 1 m · step 0.2 m at x = 0.6 m</T>
        <T x={40} y={70} anchor="start">symmetry (top)</T>
      </>
    );
  } else if (id === "les-channel") {
    body = (
      <>
        <polygon points="120,90 380,90 460,50 200,50" fill={SOFT} stroke={INK} />
        <polygon points="120,90 380,90 380,230 120,230" fill="#fff" stroke={INK} />
        <polygon points="380,90 460,50 460,190 380,230" fill="#f4f8f8" stroke={INK} />
        <rect x={120} y={225} width={260} height={5} fill={INK} />
        <polygon points="120,90 380,90 460,50 200,50" fill={SOFT} stroke={INK} />
        <T x={250} y={248}>bottom wall</T>
        <T x={290} y={70} c={INK}>top wall</T>
        <Arrow x1={140} y1={160} x2={230} y2={160} c={ACC} w={2} />
        <T x={185} y={150} c={ACC}>Ubar (meanVelocityForce)</T>
        {[130, 150, 170, 190].map((y) => (
          <path key={y} d={`M 255 ${y} q 15 -10 30 0 t 30 0`} fill="none" stroke={WARM} strokeOpacity={0.6} />
        ))}
        <text x={105} y={165} fill={ACC} fontSize={11} textAnchor="end">↔ cyclic</text>
        <text x={478} y={125} fill={ACC} fontSize={11}>cyclic</text>
        <T x={270} y={288}>Lx = 2πδ,  2δ,  Lz = πδ · Re_τ ≈ 395</T>
      </>
    );
  } else if (id === "ahmed") {
    const L = 1.044,
      sc = 380 / L;
    const poly = ahmedPolygon(L, 0.288, p.clear ?? 0.05, 0.222, p.phi ?? 25, 0.1);
    const ox = 70,
      gy = 250;
    const pts = poly.map(([x, z]) => `${ox + x * sc},${gy - z * sc}`).join(" ");
    body = (
      <>
        <line x1={20} y1={gy} x2={500} y2={gy} stroke={INK} strokeWidth={2} />
        {Array.from({ length: 24 }).map((_, i) => (
          <line key={i} x1={24 + i * 20} y1={gy} x2={14 + i * 20} y2={gy + 10} stroke={FAINT} />
        ))}
        <polygon points={pts} fill={ACC} fillOpacity={0.88} stroke={INK} />
        <Arrow x1={14} y1={190} x2={55} y2={190} c={ACC} w={2} />
        <T x={34} y={180} c={ACC}>U∞</T>
        <Arrow x1={30} y1={gy + 22} x2={90} y2={gy + 22} c={WARM} />
        <T x={170} y={gy + 26} c={WARM}>moving ground</T>
        <T x={ox + (L - 0.11) * sc} y={gy - 0.288 * sc - 36} c={WARM}>φ = {p.phi ?? 25}°</T>
        <path d={`M${ox + L * sc + 6} ${gy - 20} q 28 -34 62 -2`} fill="none" stroke={WARM} strokeDasharray="3 3" />
        <T x={ox + L * sc + 46} y={gy - 50} c={WARM}>wake</T>
        <T x={ox + (L * sc) / 2} y={gy - 0.14 * sc} c="#fff">Ahmed-type body</T>
        <T x={270} y={12}>L = 1.044 m · W = 0.389 m · H = 0.288 m · clearance {(p.clear ?? 0.05).toFixed(3)} m</T>
      </>
    );
  } else {
    const box = (x: number, y: number, w: number, label: string, tone = SOFT) => (
      <g key={label}>
        <rect x={x} y={y} width={w} height={46} rx={10} fill={tone} stroke={INK} strokeWidth={1.2} />
        <T x={x + w / 2} y={y + 28} c={INK} s={12}>{label}</T>
      </g>
    );
    body = (
      <>
        {box(30, 40, 130, "Latin hypercube", SOFT)}
        {box(200, 40, 130, "OpenFOAM runs", "#fff")}
        {box(370, 40, 130, "dataset.csv", SOFT)}
        {box(30, 160, 130, "GP  (ARD-Matérn)", "#fff")}
        {box(200, 160, 130, "Deep ensemble", "#fff")}
        {box(370, 160, 130, "Active learning", SOFT)}
        <Arrow x1={160} y1={63} x2={198} y2={63} />
        <Arrow x1={330} y1={63} x2={368} y2={63} />
        <Arrow x1={435} y1={88} x2={95} y2={158} />
        <Arrow x1={435} y1={88} x2={265} y2={158} />
        <Arrow x1={330} y1={183} x2={368} y2={183} />
        <path d="M435 206 L435 262 L265 262 L265 90" fill="none" stroke={WARM} strokeDasharray="4 3" strokeWidth={1.4} />
        <T x={350} y={256} c={WARM}>propose next CFD runs (max σ)</T>
        <T x={270} y={292}>Re × AR → u_min, v_max, KE   |   PINN: Poiseuille demonstrator</T>
      </>
    );
  }
  return (
    <svg viewBox="0 0 540 310" className="w-full rounded-2xl border border-line bg-white" role="img" aria-label="Geometry schematic">
      {body}
    </svg>
  );
}
