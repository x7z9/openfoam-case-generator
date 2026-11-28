import type { CaseFile } from "@/lib/site/types";

/** number formatting with trimmed precision */
export const num = (x: number, d = 6): string => {
  const v = Number(x.toPrecision(d));
  if (Object.is(v, -0) || v === 0) return "0";
  return String(v);
};
export const vec = (x: number | string, y: number | string = 0, z: number | string = 0) =>
  `(${typeof x === "number" ? num(x) : x} ${typeof y === "number" ? num(y) : y} ${typeof z === "number" ? num(z) : z})`;

export const D = {
  U: "[0 1 -1 0 0 0 0]",
  p: "[0 2 -2 0 0 0 0]",
  pAbs: "[1 -1 -2 0 0 0 0]",
  nu: "[0 2 -1 0 0 0 0]",
  k: "[0 2 -2 0 0 0 0]",
  omega: "[0 0 -1 0 0 0 0]",
  T: "[0 0 0 1 0 0 0]",
  none: "[0 0 0 0 0 0 0]",
  m: "[0 1 0 0 0 0 0]",
};

const header = (cls: string, obj: string, loc?: string) =>
  `FoamFile
{
    version     2.0;
    format      ascii;
    class       ${cls};${loc ? `\n    location    "${loc}";` : ""}
    object      ${obj};
}
// * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * //
`;
const footer = `\n// ************************************************************************* //\n`;

export const dict = (obj: string, body: string, cls = "dictionary") =>
  header(cls, obj) + "\n" + body.trim() + "\n" + footer;

const pad = (k: string) => k.padEnd(16, " ");
const kvLines = (o: Record<string, string | number>, ind: string) =>
  Object.entries(o)
    .map(([k, v]) => `${ind}${pad(k)}${v};`)
    .join("\n");

/** one boundary-patch block */
export const bc = (name: string, o: Record<string, string | number>) =>
  `    ${name}\n    {\n${kvLines(o, "        ")}\n    }\n`;

/** generic volume field with constraint types auto-set (empty/cyclic/symmetry...) */
export const field = (
  kind: "scalar" | "vector",
  obj: string,
  dims: string,
  internal: string,
  patches: string[],
) =>
  header(kind === "scalar" ? "volScalarField" : "volVectorField", obj) +
  `
dimensions      ${dims};

internalField   ${internal};

boundaryField
{
${patches.join("\n")}
    #includeEtc "caseDicts/setConstraintTypes"
}
` +
  footer;

export const uni = (v: number | string) => `uniform ${typeof v === "number" ? num(v) : v}`;
export const uniV = (x: number | string, y: number | string = 0, z: number | string = 0) => `uniform ${vec(x, y, z)}`;

export interface CtrlOpts {
  app: string;
  endTime: number | string;
  deltaT: number | string;
  writeControl?: string;
  writeInterval: number | string;
  adjust?: boolean;
  maxCo?: number;
  maxAlphaCo?: number;
  maxDeltaT?: number | string;
  startFrom?: string;
  functions?: string;
  format?: "ascii" | "binary";
  purgeWrite?: number;
}
export const controlDict = (o: CtrlOpts) =>
  dict(
    "controlDict",
    `
application     ${o.app};

startFrom       ${o.startFrom ?? "startTime"};
startTime       0;
stopAt          endTime;
endTime         ${typeof o.endTime === "number" ? num(o.endTime) : o.endTime};
deltaT          ${typeof o.deltaT === "number" ? num(o.deltaT) : o.deltaT};

writeControl    ${o.writeControl ?? "timeStep"};
writeInterval   ${typeof o.writeInterval === "number" ? num(o.writeInterval) : o.writeInterval};
purgeWrite      ${o.purgeWrite ?? 0};
writeFormat     ${o.format ?? "ascii"};
writePrecision  8;
writeCompression off;
timeFormat      general;
timePrecision   8;
runTimeModifiable true;
${
  o.adjust
    ? `
adjustTimeStep  yes;
maxCo           ${num(o.maxCo ?? 0.5)};${o.maxAlphaCo !== undefined ? `\nmaxAlphaCo      ${num(o.maxAlphaCo)};` : ""}
maxDeltaT       ${typeof o.maxDeltaT === "number" ? num(o.maxDeltaT) : (o.maxDeltaT ?? 1)};
`
    : ""
}
functions
{
${o.functions ?? ""}
}
`,
  );

/** forceCoeffs function-object block (ESI syntax) */
export const forceCoeffs = (o: {
  name?: string;
  patches: string;
  magU: number | string;
  lRef: number | string;
  aRef: number | string;
  lift: string;
  drag: string;
  cofr?: string;
  pitch?: string;
  rho?: number;
  interval?: number;
}) => `
    ${o.name ?? "forceCoeffs1"}
    {
        type            forceCoeffs;
        libs            (forces);
        writeControl    timeStep;
        writeInterval   ${o.interval ?? 1};
        patches         (${o.patches});
        rho             rhoInf;
        rhoInf          ${o.rho ?? 1};
        liftDir         ${o.lift};
        dragDir         ${o.drag};
        CofR            ${o.cofr ?? "(0 0 0)"};
        pitchAxis       ${o.pitch ?? "(0 0 1)"};
        magUInf         ${typeof o.magU === "number" ? num(o.magU) : o.magU};
        lRef            ${typeof o.lRef === "number" ? num(o.lRef) : o.lRef};
        Aref            ${typeof o.aRef === "number" ? num(o.aRef) : o.aRef};
    }
`;

/** a 'sets' sampling function-object (written automatically at write times) */
export const setsFO = (o: {
  name: string;
  fields: string;
  sets: { name: string; start: string; end: string; n: number }[];
  control?: string;
}) => `
    ${o.name}
    {
        type            sets;
        libs            (sampling);
        writeControl    ${o.control ?? "writeTime"};
        interpolationScheme cellPoint;
        setFormat       raw;
        fields          (${o.fields});
        sets
        (
${o.sets
  .map(
    (s) => `            ${s.name}
            {
                type    uniform;
                axis    xyz;
                start   ${s.start};
                end     ${s.end};
                nPoints ${s.n};
            }`,
  )
  .join("\n")}
        );
    }
`;

export const fvSchemes = (o: {
  ddt: string;
  grad?: string;
  div: string;
  lap?: string;
  sn?: string;
  extra?: string;
  interp?: string;
}) =>
  dict(
    "fvSchemes",
    `
ddtSchemes
{
    default         ${o.ddt};
}

gradSchemes
{
    default         ${o.grad ?? "Gauss linear"};
}

divSchemes
{
${o.div}
}

laplacianSchemes
{
    default         ${o.lap ?? "Gauss linear corrected"};
}

interpolationSchemes
{
${o.interp ?? "    default         linear;"}
}

snGradSchemes
{
    default         ${o.sn ?? "corrected"};
}
${o.extra ?? ""}
`,
  );

export const turbProps = (type: "laminar" | "RAS" | "LES", model?: string, extra = "") =>
  dict(
    "turbulenceProperties",
    type === "laminar"
      ? `simulationType  laminar;`
      : type === "RAS"
        ? `simulationType  RAS;

RAS
{
    RASModel        ${model};
    turbulence      on;
    printCoeffs     on;
}`
        : `simulationType  LES;

LES
{
    LESModel        ${model};
    turbulence      on;
    printCoeffs     on;
    delta           cubeRootVol;
    cubeRootVolCoeffs
    {
        deltaCoeff      1;
    }
${extra}
}`,
  );

export const transport = (nu: number | string) =>
  dict("transportProperties", `transportModel  Newtonian;\nnu              ${typeof nu === "number" ? num(nu) : nu};`);

export const ALLCLEAN = `#!/bin/sh
# Remove everything generated by Allrun (keeps 0/, constant/, system/ sources)
cd "\${0%/*}" || exit 1
rm -rf log.* postProcessing processor* dynamicCode VTK constant/polyMesh constant/extendedFeatureEdgeMesh constant/triSurface/*.eMesh case.foam
for d in [1-9]* 0.[0-9]*; do [ -d "$d" ] && rm -rf "$d"; done
exit 0
`;

export const allrun = (body: string) => `#!/bin/sh
# Run script – OpenFOAM ESI v2312 (also tested syntax for v2306/v2406/v2412)
cd "\${0%/*}" || exit 1                       # run from this directory
. \${WM_PROJECT_DIR:?"Source OpenFOAM first: source /usr/lib/openfoam/openfoam2312/etc/bashrc"}/bin/tools/RunFunctions

${body.trim()}

touch case.foam                              # open this file in ParaView
echo "Finished. Logs: log.*"
`;

export const f = (path: string, content: string, lang: CaseFile["lang"] = "foam"): CaseFile => ({ path, content, lang });

/** Geometric grading helper: n cells covering length L, first cell h1.
 * returns cell-to-cell ratio r and overall expansion ER = last/first (blockMesh convention). */
export function solveGrading(L: number, n: number, h1: number) {
  if (n <= 1 || h1 * n >= L) return { r: 1, ER: 1, last: L / n };
  let lo = 1.0000001,
    hi = 3;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const s = (h1 * (Math.pow(mid, n) - 1)) / (mid - 1);
    if (s > L) hi = mid;
    else lo = mid;
  }
  const r = (lo + hi) / 2;
  return { r, ER: Math.pow(r, n - 1), last: h1 * Math.pow(r, n - 1) };
}

/** flat-plate skin-friction estimate => friction velocity and first-cell height for target y+ */
export function yPlusHeight(U: number, nu: number, Lref: number, yPlus: number) {
  const Re = (U * Lref) / nu;
  const cf = 0.026 * Math.pow(Re, -1 / 7);
  const ut = U * Math.sqrt(cf / 2);
  return { Re, cf, ut, y: (yPlus * nu) / ut };
}

export const fmt = (x: number, d = 4) => (Number.isFinite(x) ? num(x, d) : "–");
