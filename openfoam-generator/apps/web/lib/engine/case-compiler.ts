/**
 * Deterministic case compiler: ProjectSpec -> version-specific files + docs + static validation.
 * Supports foundation-14 and opencfd-2606 with genuinely distinct file layouts and commands.
 */

import type { ProjectSpec, ValidationIssue } from "@/lib/domain/types";
import type { ProjectFile } from "@/lib/engine/packager/zip-builder";
import { foam, serializeFoam } from "@/lib/engine/ast/foam-ast";
import { validateProject, validateStaticFiles } from "@/lib/engine/validator/validation-engine";
import { getProfile } from "@/lib/registry/profiles";
import { calcReynolds, calcCourant, isFiniteNumber } from "@/lib/dimensions/engine";
import { EQUATION_LIBRARY } from "@/lib/equations/library";
import * as f14 from "@/lib/templates/foundation-14/lid-driven-cavity";
import * as o2606 from "@/lib/templates/opencfd-2606/lid-driven-cavity";
import { generateCalculixInp } from "@/lib/templates/calculix/linear-static";
import { generatePipeBlockMesh, generatePipeUField, generatePipePField, analyticalPoiseuille } from "@/lib/templates/shared/hagen-poiseuille";
import { generateBackwardStepBlockMesh, generateCylinderBlockMesh, generateInletOutletUField, generateInletOutletPField } from "@/lib/templates/shared/cfd-canonical";
import { generatePreciceConfigXml } from "@/lib/templates/fsi/precice-flap";

export interface CompileResult {
  files: ProjectFile[];
  staticIssues: ValidationIssue[];
  canPackage: boolean;
}

/**
 * Strip characters that break Markdown headings, Python docstrings, and shell.
 * Also drops ; { } so a hostile name can never look like a dictionary entry.
 */
function sanitizeText(value: string, maxLen = 120): string {
  return value
    .replace(/[\n\r\t]/g, " ")
    .replace(/[`$\\";{}<>|&]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, maxLen)
    .trim();
}

function sanitizeCaseId(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || "CASE";
}

function sanitizeModelId(value: string): string {
  return /^[A-Za-z0-9_]+$/.test(value) ? value : "random_forest";
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function compileProject(
  project: ProjectSpec,
  options: { includePythonAnalysis?: boolean; includeMlScaffold?: boolean; selectedMlModel?: string } = {}
): CompileResult {
  const val = validateProject(project);
  if (!val.canGenerate) {
    return { files: [], staticIssues: val.state.issues, canPackage: false };
  }

  const safeName = sanitizeText(project.identity.name);
  const safeCaseId = sanitizeCaseId(project.identity.caseId);

  if (project.family === "fea") {
    const solid = project.materials.solids[0];
    // Validation already requires a solid for FEA; defaults below are unreachable
    // for valid projects but kept as a defensive fallback.
    const E = solid?.youngsModulus?.value ?? 210e9;
    const nuSolid = solid?.poissonsRatio?.value ?? 0.3;
    const rho = solid?.density?.value ?? 7850;
    if (!isFiniteNumber(E) || !isFiniteNumber(nuSolid) || !isFiniteNumber(rho)) {
      return { files: [], staticIssues: val.state.issues, canPackage: false };
    }
    const files: ProjectFile[] = [
      { path: "fea/cantilever.inp", content: generateCalculixInp({ caseName: safeName, youngsModulus: E, poissonsRatio: nuSolid, density: rho, tipForceZ: -1000 }) },
      { path: "scripts/run_ccx.sh", content: "#!/usr/bin/env bash\nset -euo pipefail\ncommand -v ccx >/dev/null 2>&1 || { echo 'ccx not found'; exit 1; }\nccx -i fea/cantilever\n" },
      { path: "PROJECT_MANIFEST.json", content: JSON.stringify({ projectId: project.identity.id, family: "fea", backend: "calculix-2.21", solverCommand: "ccx", note: "CalculiX FEA deck, not an OpenFOAM case" }, null, 2) },
      { path: "README.md", content: `# ${safeName}\n\n- **Backend:** CalculiX 2.21 (\`ccx\`) — **Not an OpenFOAM case**\n- **Run:** \`./scripts/run_ccx.sh\`\n` },
    ];
    const staticIssues = validateStaticFiles(Object.fromEntries(files.map((f) => [f.path, f.content])));
    return { files, staticIssues: [...val.state.issues, ...staticIssues], canPackage: staticIssues.every((i) => i.severity !== "fatal" && i.severity !== "error") };
  }

  if (project.family === "fsi") {
    const dt = project.numerics.deltaT?.value ?? 0.001;
    const endT = project.numerics.endTime?.value ?? 1.0;
    if (!isFiniteNumber(dt) || !isFiniteNumber(endT) || dt <= 0 || endT <= 0) {
      return { files: [], staticIssues: val.state.issues, canPackage: false };
    }
    const fluidControlDict =
      project.softwareProfileId === "foundation-14"
        ? f14.generateControlDict({ endTime: endT, deltaT: dt, writeInterval: 20 })
        : o2606.generateControlDict({ endTime: endT, deltaT: dt, writeInterval: 20, functionObjects: [] });
    const files: ProjectFile[] = [
      { path: "precice-config.xml", content: generatePreciceConfigXml({ timeWindowSize: dt, maxTime: endT, maxIterations: 30 }) },
      { path: "solid-calculix/flap.inp", content: generateCalculixInp({ caseName: `${safeName} Solid`, youngsModulus: 4e6, poissonsRatio: 0.3, density: 3000, tipForceZ: 0 }) },
      { path: "fluid-openfoam/system/controlDict", content: serializeFoam(fluidControlDict) },
      {
        path: "scripts/Allrun_fsi.sh",
        content: `#!/usr/bin/env bash
set -euo pipefail
# Experimental: the fluid and solid participants must be launched in separate terminals.
if command -v precice-config-validate >/dev/null 2>&1; then
  precice-config-validate precice-config.xml
else
  echo "WARNING: precice-config-validate not found; skipping coupling config check."
fi
echo "Launch Fluid (OpenFOAM + openfoam-adapter) and Solid (ccx_preCICE) in parallel terminals."
echo "Fluid: cd fluid-openfoam && foamRun -case . (adapter injects coupling data)"
echo "Solid: cd solid-calculix && ccx_preCICE -i flap -precice-participant Solid"
`,
      },
      { path: "PROJECT_MANIFEST.json", content: JSON.stringify({ projectId: project.identity.id, family: "fsi", coupling: "precice-3.1.2", status: "experimental" }, null, 2) },
      { path: "README.md", content: `# ${safeName} (Partitioned FSI)\n\n- **Status:** Experimental (requires exact preCICE v3.1.2 + OpenFOAM + CalculiX adapter alignment)\n- **Coupling config:** \`precice-config.xml\`\n` },
    ];
    const staticIssues = validateStaticFiles(Object.fromEntries(files.map((f) => [f.path, f.content])));
    return { files, staticIssues: [...val.state.issues, ...staticIssues], canPackage: staticIssues.every((i) => i.severity !== "fatal" && i.severity !== "error") };
  }

  const profile = getProfile(project.softwareProfileId);
  const L = project.geometry.parameters?.cavityLength?.value ?? 0.1;
  const cells = project.geometry.parameters?.cellsPerSide?.value ?? 20;
  const U = project.geometry.parameters?.lidVelocity?.value ?? 1.0;
  const nu = project.materials.fluids[0]?.kinematicViscosity?.value ?? 0.01;
  const deltaT = project.numerics.deltaT?.value ?? 0.005;
  const endTime = project.numerics.endTime?.value ?? 0.5;
  const writeInterval = project.numerics.writeInterval?.value ?? 20;
  const fos = Array.isArray(project.outputs.functionObjects) ? project.outputs.functionObjects : [];
  const probes = project.outputs.probeLocations;
  const parallel = project.computation?.parallel === true;
  const nCoresRaw = project.computation?.nCores;
  const nCores = isFiniteNumber(nCoresRaw) && nCoresRaw >= 1 ? Math.trunc(nCoresRaw) : 4;

  // Defensive finite guard (validation should have caught these, but never emit NaN).
  if (![L, cells, U, nu, deltaT, endTime, writeInterval].every(isFiniteNumber)) {
    return { files: [], staticIssues: val.state.issues, canPackage: false };
  }

  const isFoundation14 = project.softwareProfileId === "foundation-14";
  const solverCmd = isFoundation14 ? "foamRun" : "icoFoam";
  const postCmd = isFoundation14 ? "foamPostProcess" : "postProcess";
  const foLocation = isFoundation14 ? "system/functions" : "system/controlDict (functions sub-dict)";

  const files: ProjectFile[] = [];

  const geoId = project.geometry.templateGeometryId ?? "lid-driven-cavity";
  const isPipe = geoId === "hagen-poiseuille";
  const isStep = geoId === "backward-facing-step";
  const isCyl = geoId === "cylinder-wake";
  const fluidDensity = project.materials.fluids[0]?.density?.value;
  const pipeDensity = isFiniteNumber(fluidDensity) && fluidDensity > 0 ? fluidDensity : 1.2;
  const pipeAnalytical = isPipe ? analyticalPoiseuille({ diameter: L, length: L * 10, meanVelocity: U, density: pipeDensity, kinematicViscosity: nu }) : null;

  const blockMeshAst = isPipe
    ? generatePipeBlockMesh({ diameter: L, length: L * 10, radialCells: cells, axialCells: cells * 4 })
    : isStep
    ? generateBackwardStepBlockMesh({ stepHeight: L, cellsPerHeight: Math.max(4, Math.floor(cells / 2)) })
    : isCyl
    ? generateCylinderBlockMesh({ diameter: L, cells })
    : f14.generateBlockMeshDict({ cavityLength: L, cellsPerSide: cells });

  const uFieldAst = isPipe
    ? generatePipeUField(U)
    : isStep || isCyl
    ? generateInletOutletUField(U)
    : f14.generateUField({ lidVelocity: U });

  const pFieldAst = isPipe
    ? generatePipePField()
    : isStep || isCyl
    ? generateInletOutletPField()
    : f14.generatePField();

  if (isFoundation14) {
    files.push(
      { path: "case/system/blockMeshDict", content: serializeFoam(blockMeshAst) },
      { path: "case/system/controlDict", content: serializeFoam(f14.generateControlDict({ endTime, deltaT, writeInterval })) },
      { path: "case/system/functions", content: serializeFoam(f14.generateFunctionsFile(fos, probes)) },
      { path: "case/system/fvSchemes", content: serializeFoam(f14.generateFvSchemes()) },
      { path: "case/system/fvSolution", content: serializeFoam(f14.generateFvSolution()) },
      { path: "case/constant/physicalProperties", content: serializeFoam(f14.generatePhysicalProperties({ kinematicViscosity: nu })) },
      { path: "case/constant/momentumTransport", content: serializeFoam(f14.generateMomentumTransport()) },
      { path: "case/0/U", content: serializeFoam(uFieldAst) },
      { path: "case/0/p", content: serializeFoam(pFieldAst) }
    );
  } else {
    files.push(
      { path: "case/system/blockMeshDict", content: serializeFoam(blockMeshAst) },
      { path: "case/system/controlDict", content: serializeFoam(o2606.generateControlDict({ endTime, deltaT, writeInterval, functionObjects: fos, probeLocations: probes })) },
      { path: "case/system/fvSchemes", content: serializeFoam(o2606.generateFvSchemes()) },
      { path: "case/system/fvSolution", content: serializeFoam(o2606.generateFvSolution()) },
      { path: "case/constant/transportProperties", content: serializeFoam(o2606.generateTransportProperties({ kinematicViscosity: nu })) },
      { path: "case/0/U", content: serializeFoam(uFieldAst) },
      { path: "case/0/p", content: serializeFoam(pFieldAst) }
    );
  }
  if (parallel) {
    files.push({
      path: "case/system/decomposeParDict",
      content: serializeFoam({
        header: { version: "2.0", format: "ascii", cls: "dictionary", object: "decomposeParDict", location: "system" },
        entries: [
          foam.integer("numberOfSubdomains", nCores),
          foam.word("method", "scotch"),
        ],
      }),
    });
  }

  if (pipeAnalytical) {
    files.push({ path: "ANALYTICAL_BENCHMARK.json", content: JSON.stringify(pipeAnalytical, null, 2) });
  }

  // Run scripts (safe, case-scoped, no sudo)
  const postLine = fos.length > 0 ? `${postCmd} -case case -latestTime > logs/${postCmd}.log 2>&1` : `echo "No offline function objects selected"`;
  const solveSteps = parallel
    ? `echo "Decomposing into ${nCores} subdomains..."
decomposePar -case case > logs/decomposePar.log 2>&1
echo "Running ${solverCmd} on ${nCores} ranks..."
mpirun -np ${nCores} ${solverCmd} -case case -parallel > logs/${solverCmd}.log 2>&1
echo "Reconstructing..."
reconstructPar -case case > logs/reconstructPar.log 2>&1`
    : `echo "Running ${solverCmd}..."
${solverCmd} -case case > logs/${solverCmd}.log 2>&1`;
  files.push({
    path: "scripts/Allrun",
    content: `#!/usr/bin/env bash
set -euo pipefail
# Assumes Linux/macOS/WSL2 with OpenFOAM (${project.softwareProfileId}) sourced.
mkdir -p logs
command -v ${solverCmd} >/dev/null 2>&1 || { echo "ERROR: ${solverCmd} not found. Source OpenFOAM ${project.softwareProfileId} first."; exit 1; }
command -v blockMesh >/dev/null 2>&1 || { echo "ERROR: blockMesh not found."; exit 1; }${parallel ? `\ncommand -v mpirun >/dev/null 2>&1 || { echo "ERROR: mpirun not found. This case was generated for ${nCores} ranks."; exit 1; }` : ""}
echo "Running blockMesh..."
blockMesh -case case > logs/blockMesh.log 2>&1
echo "Running checkMesh..."
checkMesh -case case > logs/checkMesh.log 2>&1
${solveSteps}
${postLine}
echo "Done. Logs written to logs/"
`,
  });

  files.push({
    path: "scripts/Allclean",
    content: `#!/usr/bin/env bash
set -euo pipefail
rm -rf case/constant/polyMesh case/postProcessing logs/*.log
find case -maxdepth 1 -regex '.*/[0-9]+\\(\\.[0-9]+\\)?$' ! -name '0' -exec rm -rf {} +
echo "Cleaned generated mesh, time directories, and logs. 0/ and user files preserved."
`,
  });

  const re = calcReynolds({ velocity: U, length: L, kinematicViscosity: nu });
  const co = calcCourant({ velocity: U, deltaT, cellSize: L / Math.max(cells, 1) });

  const geomLabel = isPipe ? "channelHeight" : isStep ? "stepHeight" : isCyl ? "cylinderDiameter" : "cavityLength";
  // Parameter register CSV
  files.push({
    path: "PARAMETERS.csv",
    content: [
      "id,value,unit,status,source",
      `${geomLabel},${L},m,user_supplied,geometry`,
      `cellsPerSide,${cells},-,user_supplied,mesh`,
      `lidVelocity,${U},m/s,user_supplied,boundary`,
      `kinematicViscosity,${nu},m^2/s,user_supplied,material`,
      `deltaT,${deltaT},s,user_supplied,numerics`,
      `endTime,${endTime},s,user_supplied,numerics`,
      `Reynolds,${re?.toFixed(2) ?? "N/A"},-,derived,Re=UL/nu`,
      `CourantEst,${co?.toFixed(4) ?? "N/A"},-,derived,Co=U*dt/dx`,
    ].map(csvCell).join("\n"),
  });

  // Equations & Assumptions
  const relevantEqs = EQUATION_LIBRARY.filter((e) => e.category === "continuum" || e.category === "nondimensional");
  files.push({
    path: "EQUATIONS_AND_ASSUMPTIONS.md",
    content: [
      `# Equations and Assumptions — ${safeName}`,
      "",
      ...relevantEqs.flatMap((eq) => [
        `## ${eq.title}`,
        `$$${eq.latex}$$`,
        eq.plainLanguage,
        `Assumptions: ${eq.assumptions.join("; ")}`,
        "",
      ]),
    ].join("\n"),
  });

  // Validation Report & Research Plan
  files.push({
    path: "VALIDATION_REPORT.md",
    content: [
      `# Validation Report — ${safeName}`,
      `- Status: \`${val.state.status}\` (static application checks only; not solver-executed)`,
      `- Profile: \`${project.softwareProfileId}\``,
      `- Estimated Re: ${re?.toFixed(2) ?? "N/A"} | Estimated Co: ${co?.toFixed(4) ?? "N/A"}`,
      "",
      "## Issues",
      ...(val.state.issues.length === 0
        ? ["No fatal, error, or warning issues detected in static stages A-F."]
        : val.state.issues.map((i) => `- **[${i.severity.toUpperCase()}] ${i.id}**: ${i.message} — ${i.recommendation}`)),
    ].join("\n"),
  });

  const benchmarkLine = isPipe
    ? "Compare pressure drop against the circular-pipe analytical value in ANALYTICAL_BENCHMARK.json (mesh is a planar-channel starter; see its note)."
    : isStep
    ? "Compare reattachment length and skin friction against published backward-step data for the same expansion ratio."
    : isCyl
    ? "Compare Strouhal number and drag/lift against published cylinder-wake data for the same Re (mesh is a box domain — add a cylinder via snappyHexMesh for production)."
    : "Compare centerline velocity profiles (u along x=L/2, v along y=L/2) against Ghia et al. (1982).";

  files.push({
    path: "RESEARCH_VALIDATION_PLAN.md",
    content: [
      `# Research Validation Plan`,
      `1. **Physical model:** Laminar incompressible Newtonian flow (valid for Re < ~2000 in a ${geomLabel}-based case).`,
      `2. **Mesh independence:** Run at N=${cells}, ${cells * 2}, ${cells * 4} and evaluate GCI.`,
      `3. **Benchmark:** ${benchmarkLine}`,
      `4. **Limitations:** 2D assumption (1 cell in Z with empty patches); static checks do not guarantee solver convergence.`,
    ].join("\n"),
  });

  files.push({
    path: "SOURCES_AND_REFERENCES.md",
    content: [
      `# Sources and References`,
      `- Ghia, U., Ghia, K.N., Shin, C.T. (1982), J. Comput. Phys., DOI: 10.1016/0021-9991(82)90058-4`,
      ...(profile?.documentation.map((d) => `- [${d.title}](${d.url}) (reviewed ${d.reviewDate})`) ?? []),
    ].join("\n"),
  });

  // Optional Python Post-Processing
  if (options.includePythonAnalysis) {
    files.push({
      path: "analysis/requirements.txt",
      content: "numpy==2.1.3\npandas==2.2.3\nmatplotlib==3.9.3\n",
    });
    files.push({
      path: "analysis/src/postprocess.py",
      content: `"""Deterministic post-processing for ${safeCaseId}."""
import json
from pathlib import Path

import pandas as pd


def inspect_postprocessing(case_dir: Path = Path("case/postProcessing")) -> dict:
    if not case_dir.exists():
        return {"status": "no_postProcessing_dir", "files": []}
    files = [p for p in case_dir.rglob("*") if p.is_file()]
    return {
        "status": "ok",
        "file_count": len(files),
        "files": [str(p.relative_to(case_dir)) for p in files],
    }


def load_dat_files(case_dir: Path = Path("case/postProcessing")) -> pd.DataFrame:
    """Concatenate every OpenFOAM .dat file into one long-form frame."""
    frames = []
    for path in sorted(case_dir.rglob("*.dat")):
        frame = pd.read_csv(path, sep=r"\s+", comment="#", header=None)
        frame["source"] = str(path.relative_to(case_dir))
        frames.append(frame)
    return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()

if __name__ == "__main__":
    print(json.dumps(inspect_postprocessing(), indent=2))
`,
    });
  }

  // Optional ML Scaffold
  if (options.includeMlScaffold) {
    const modelId = sanitizeModelId(options.selectedMlModel ?? "random_forest");
    files.push({
      path: "ml/requirements.txt",
      content: "numpy==2.1.3\npandas==2.2.3\nscikit-learn==1.5.2\n",
    });
    files.push({
      path: "ml/src/train.py",
      content: `"""Deterministic ML training scaffold (${modelId}) with grouped split & baseline comparison."""
import numpy as np
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error
from sklearn.model_selection import GroupKFold
from sklearn.neural_network import MLPRegressor

MODEL_ID = "${modelId}"


def build_model(seed: int = 42):
    """Tabular estimators available without extra dependencies.

    Deep-learning ids (cnn_unet, fno, gnn_meshgraphnet, pinn, lstm_gru) need
    torch; they fall back to a random forest so the scaffold still runs.
    """
    factories = {
        "mean_baseline": lambda: DummyRegressor(strategy="mean"),
        "linear_regression": lambda: Ridge(),
        "random_forest": lambda: RandomForestRegressor(n_estimators=100, random_state=seed),
        "gradient_boosting": lambda: HistGradientBoostingRegressor(random_state=seed),
        "gaussian_process": lambda: GaussianProcessRegressor(normalize_y=True),
        "mlp_tabular": lambda: MLPRegressor(hidden_layer_sizes=(32, 16), max_iter=2000, random_state=seed),
    }
    return factories.get(MODEL_ID, lambda: RandomForestRegressor(n_estimators=100, random_state=seed))()


def run_smoke_test(seed: int = 42) -> None:
    rng = np.random.default_rng(seed)
    X = rng.uniform(10, 1000, size=(40, 2))
    groups = np.repeat(np.arange(8), 5)  # Prevent trajectory/case leakage
    y = 0.05 * X[:, 0] + rng.normal(0, 0.5, size=40)
    gkf = GroupKFold(n_splits=4)
    base_scores, model_scores = [], []
    for tr, te in gkf.split(X, y, groups):
        base = DummyRegressor(strategy="mean").fit(X[tr], y[tr])
        model = build_model(seed).fit(X[tr], y[tr])
        base_scores.append(mean_absolute_error(y[te], base.predict(X[te])))
        model_scores.append(mean_absolute_error(y[te], model.predict(X[te])))
    print(f"MODEL_ID: {MODEL_ID}")
    print(f"Baseline MAE: {np.mean(base_scores):.4f} | model MAE: {np.mean(model_scores):.4f}")


if __name__ == "__main__":
    run_smoke_test()
`,
    });
  }

  // README.md (pushed before manifest so the manifest lists every file)
  files.push({
    path: "README.md",
    content: `# ${safeName}

- **Case ID:** \`${safeCaseId}\`
- **Software Profile:** \`${project.softwareProfileId}\`
- **Solver:** \`${solverCmd}\` | **Post-Processing:** \`${postCmd}\`
- **Function Objects Location:** \`${foLocation}\`
- **Validation Status:** \`${val.state.status}\` (static checks passed; not solver-executed)

## Run Commands (Linux / WSL2)
\`\`\`bash
chmod +x scripts/Allrun scripts/Allclean
./scripts/Allrun
\`\`\`

## Limitations
Generated files have passed static schema, dimensional, and brace checks only. Run \`./scripts/Allrun\` in your sourced OpenFOAM \`${project.softwareProfileId}\` environment to verify mesh quality and solver convergence.
`,
  });

  // Manifest (last, so `files` is complete)
  files.push({
    path: "PROJECT_MANIFEST.json",
    content: JSON.stringify({
      projectId: project.identity.id,
      caseId: safeCaseId,
      name: safeName,
      family: project.family,
      softwareProfileId: project.softwareProfileId,
      solverCommand: solverCmd,
      postProcessCommand: postCmd,
      functionsLocation: foLocation,
      validationStatus: val.state.status,
      generatedAt: new Date().toISOString(),
      files: files.map((f) => f.path),
    }, null, 2),
  });

  // Stage G static file checks
  const fileMap = Object.fromEntries(files.map((f) => [f.path, f.content]));
  const staticIssues = validateStaticFiles(fileMap);
  const hasBlocking = staticIssues.some((i) => i.severity === "fatal" || i.severity === "error");

  return { files, staticIssues: [...val.state.issues, ...staticIssues], canPackage: !hasBlocking };
}
