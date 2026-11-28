/**
 * Deterministic case compiler: ProjectSpec -> version-specific files + docs + static validation.
 * Supports foundation-14 and opencfd-2606 with genuinely distinct file layouts and commands.
 */

import type { ProjectSpec, ValidationIssue } from "@/lib/domain/types";
import type { ProjectFile } from "@/lib/engine/packager/zip-builder";
import { serializeFoam } from "@/lib/engine/ast/foam-ast";
import { validateProject, validateStaticFiles } from "@/lib/engine/validator/validation-engine";
import { getProfile } from "@/lib/registry/profiles";
import { calcReynolds, calcCourant } from "@/lib/dimensions/engine";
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

export function compileProject(
  project: ProjectSpec,
  options: { includePythonAnalysis?: boolean; includeMlScaffold?: boolean; selectedMlModel?: string } = {}
): CompileResult {
  const val = validateProject(project);
  if (!val.canGenerate) {
    return { files: [], staticIssues: val.state.issues, canPackage: false };
  }

  if (project.family === "fea") {
    const solid = project.materials.solids[0];
    const E = solid?.youngsModulus?.value ?? 210e9;
    const nuSolid = solid?.poissonsRatio?.value ?? 0.3;
    const rho = solid?.density?.value ?? 7850;
    const files: ProjectFile[] = [
      { path: "fea/cantilever.inp", content: generateCalculixInp({ caseName: project.identity.name, youngsModulus: E, poissonsRatio: nuSolid, density: rho, tipForceZ: -1000 }) },
      { path: "scripts/run_ccx.sh", content: "#!/usr/bin/env bash\nset -euo pipefail\ncommand -v ccx >/dev/null 2>&1 || { echo 'ccx not found'; exit 1; }\nccx -i fea/cantilever\n" },
      { path: "PROJECT_MANIFEST.json", content: JSON.stringify({ projectId: project.identity.id, family: "fea", backend: "calculix-2.21", solverCommand: "ccx", note: "CalculiX FEA deck, not an OpenFOAM case" }, null, 2) },
      { path: "README.md", content: `# ${project.identity.name}\n\n- **Backend:** CalculiX 2.21 (\`ccx\`) — **Not an OpenFOAM case**\n- **Run:** \`./scripts/run_ccx.sh\`\n` },
    ];
    const staticIssues = validateStaticFiles(Object.fromEntries(files.map((f) => [f.path, f.content])));
    return { files, staticIssues: [...val.state.issues, ...staticIssues], canPackage: staticIssues.every((i) => i.severity !== "fatal" && i.severity !== "error") };
  }

  if (project.family === "fsi") {
    const dt = project.numerics.deltaT?.value ?? 0.001;
    const endT = project.numerics.endTime?.value ?? 1.0;
    const fluidControlDict =
      project.softwareProfileId === "foundation-14"
        ? f14.generateControlDict({ endTime: endT, deltaT: dt, writeInterval: 20 })
        : o2606.generateControlDict({ endTime: endT, deltaT: dt, writeInterval: 20, functionObjects: [] });
    const files: ProjectFile[] = [
      { path: "precice-config.xml", content: generatePreciceConfigXml({ timeWindowSize: dt, maxTime: endT, maxIterations: 30 }) },
      { path: "solid-calculix/flap.inp", content: generateCalculixInp({ caseName: `${project.identity.name} Solid`, youngsModulus: 4e6, poissonsRatio: 0.3, density: 3000, tipForceZ: 0 }) },
      { path: "fluid-openfoam/system/controlDict", content: serializeFoam(fluidControlDict) },
      { path: "scripts/Allrun_fsi.sh", content: "#!/usr/bin/env bash\nset -euo pipefail\necho 'Launch Fluid (OpenFOAM + preCICE adapter) and Solid (ccx_preCICE) in parallel terminals.'\n" },
      { path: "PROJECT_MANIFEST.json", content: JSON.stringify({ projectId: project.identity.id, family: "fsi", coupling: "precice-3.1.2", status: "experimental" }, null, 2) },
      { path: "README.md", content: `# ${project.identity.name} (Partitioned FSI)\n\n- **Status:** Experimental (requires exact preCICE v3.1.2 + OpenFOAM + CalculiX adapter alignment)\n- **Coupling config:** \`precice-config.xml\`\n` },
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
  const fos = project.outputs.functionObjects;
  const probes = project.outputs.probeLocations;

  const isFoundation14 = project.softwareProfileId === "foundation-14";
  const solverCmd = isFoundation14 ? "foamRun" : "icoFoam";
  const postCmd = isFoundation14 ? "foamPostProcess" : "postProcess";
  const foLocation = isFoundation14 ? "system/functions" : "system/controlDict (functions sub-dict)";

  const files: ProjectFile[] = [];

  const geoId = project.geometry.templateGeometryId ?? "lid-driven-cavity";
  const isPipe = geoId === "hagen-poiseuille";
  const isStep = geoId === "backward-facing-step";
  const isCyl = geoId === "cylinder-wake";
  const pipeAnalytical = isPipe ? analyticalPoiseuille({ diameter: L, length: L * 10, meanVelocity: U, density: 1.2, kinematicViscosity: nu }) : null;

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
  if (pipeAnalytical) {
    files.push({ path: "ANALYTICAL_BENCHMARK.json", content: JSON.stringify(pipeAnalytical, null, 2) });
  }

  // Run scripts (safe, case-scoped, no sudo)
  const postLine = fos.length > 0 ? `${postCmd} -case case -latestTime > logs/${postCmd}.log 2>&1` : `echo "No offline function objects selected"`;
  files.push({
    path: "scripts/Allrun",
    content: `#!/usr/bin/env bash
set -euo pipefail
# Assumes Linux/macOS/WSL2 with OpenFOAM (${project.softwareProfileId}) sourced.
mkdir -p logs
command -v ${solverCmd} >/dev/null 2>&1 || { echo "ERROR: ${solverCmd} not found. Source OpenFOAM ${project.softwareProfileId} first."; exit 1; }
command -v blockMesh >/dev/null 2>&1 || { echo "ERROR: blockMesh not found."; exit 1; }
echo "Running blockMesh..."
blockMesh -case case > logs/blockMesh.log 2>&1
echo "Running checkMesh..."
checkMesh -case case > logs/checkMesh.log 2>&1
echo "Running ${solverCmd}..."
${solverCmd} -case case > logs/${solverCmd}.log 2>&1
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
  const co = calcCourant({ velocity: U, deltaT, cellSize: L / cells });

  // Parameter register CSV
  files.push({
    path: "PARAMETERS.csv",
    content: [
      "id,value,unit,status,source",
      `cavityLength,${L},m,user_supplied,geometry`,
      `cellsPerSide,${cells},-,user_supplied,mesh`,
      `lidVelocity,${U},m/s,user_supplied,boundary`,
      `kinematicViscosity,${nu},m^2/s,user_supplied,material`,
      `deltaT,${deltaT},s,user_supplied,numerics`,
      `endTime,${endTime},s,user_supplied,numerics`,
      `Reynolds,${re?.toFixed(2) ?? "N/A"},-,derived,Re=UL/nu`,
      `CourantEst,${co?.toFixed(4) ?? "N/A"},-,derived,Co=U*dt/dx`,
    ].join("\n"),
  });

  // Equations & Assumptions
  const relevantEqs = EQUATION_LIBRARY.filter((e) => e.category === "continuum" || e.category === "nondimensional");
  files.push({
    path: "EQUATIONS_AND_ASSUMPTIONS.md",
    content: [
      `# Equations and Assumptions — ${project.identity.name}`,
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
      `# Validation Report — ${project.identity.name}`,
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

  files.push({
    path: "RESEARCH_VALIDATION_PLAN.md",
    content: [
      `# Research Validation Plan`,
      `1. **Physical model:** Laminar incompressible Newtonian flow (valid for Re < ~2000 in cavity).`,
      `2. **Mesh independence:** Run at N=${cells}, ${cells * 2}, ${cells * 4} and evaluate GCI.`,
      `3. **Benchmark:** Compare centerline velocity profiles (u along x=L/2, v along y=L/2) against Ghia et al. (1982).`,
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
      content: `"""Deterministic post-processing for ${project.identity.caseId}."""
import json
from pathlib import Path
import pandas as pd

def inspect_postprocessing(case_dir: Path = Path("case/postProcessing")) -> dict:
    if not case_dir.exists():
        return {"status": "no_postProcessing_dir", "files": []}
    files = [str(p.relative_to(case_dir)) for p in case_dir.rglob("*") if p.is_file()]
    return {"status": "ok", "file_count": len(files), "files": files}

if __name__ == "__main__":
    print(json.dumps(inspect_postprocessing(), indent=2))
`,
    });
  }

  // Optional ML Scaffold
  if (options.includeMlScaffold) {
    const modelId = options.selectedMlModel ?? "random_forest";
    files.push({
      path: "ml/requirements.txt",
      content: "numpy==2.1.3\npandas==2.2.3\nscikit-learn==1.5.2\n",
    });
    files.push({
      path: "ml/src/train.py",
      content: `"""Deterministic ML training scaffold (${modelId}) with grouped split & baseline comparison."""
import numpy as np
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import GroupKFold
from sklearn.metrics import mean_absolute_error

def run_smoke_test(seed: int = 42):
    rng = np.random.default_rng(seed)
    X = rng.uniform(10, 1000, size=(40, 2))
    groups = np.repeat(np.arange(8), 5)  # Prevent trajectory/case leakage
    y = 0.05 * X[:, 0] + rng.normal(0, 0.5, size=40)
    gkf = GroupKFold(n_splits=4)
    base_scores, model_scores = [], []
    for tr, te in gkf.split(X, y, groups):
        base = DummyRegressor(strategy="mean").fit(X[tr], y[tr])
        rf = RandomForestRegressor(n_estimators=50, random_state=seed).fit(X[tr], y[tr])
        base_scores.append(mean_absolute_error(y[te], base.predict(X[te])))
        model_scores.append(mean_absolute_error(y[te], rf.predict(X[te])))
    print(f"Baseline MAE: {np.mean(base_scores):.4f} | {modelId} MAE: {np.mean(model_scores):.4f}")

if __name__ == "__main__":
    run_smoke_test()
`,
    });
  }

  // Manifest
  files.push({
    path: "PROJECT_MANIFEST.json",
    content: JSON.stringify({
      projectId: project.identity.id,
      caseId: project.identity.caseId,
      name: project.identity.name,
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

  // README.md
  files.push({
    path: "README.md",
    content: `# ${project.identity.name}

- **Case ID:** \`${project.identity.caseId}\`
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

  // Stage G static file checks
  const fileMap = Object.fromEntries(files.map((f) => [f.path, f.content]));
  const staticIssues = validateStaticFiles(fileMap);
  const hasBlocking = staticIssues.some((i) => i.severity === "fatal" || i.severity === "error");

  return { files, staticIssues: [...val.state.issues, ...staticIssues], canPackage: !hasBlocking };
}
