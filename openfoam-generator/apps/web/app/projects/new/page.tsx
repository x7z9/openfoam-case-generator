"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useProjectStore } from "@/lib/store/project-store";
import { SOFTWARE_PROFILES } from "@/lib/registry/profiles";
import { DIMENSIONS, calcReynolds, calcCourant } from "@/lib/dimensions/engine";
import { validateProject } from "@/lib/engine/validator/validation-engine";
import { compileProject } from "@/lib/engine/case-compiler";
import { buildZip, downloadZip, makeProjectSlug } from "@/lib/engine/packager/zip-builder";
import { recommendModels, MODEL_REGISTRY } from "@/lib/ml/recommendation-engine";
import { EQUATION_LIBRARY } from "@/lib/equations/library";
import type { ProjectSpec } from "@/lib/domain/types";

const STEPS = [
  { id: 1, title: "Identity & Profile" },
  { id: 2, title: "Geometry & Mesh" },
  { id: 3, title: "Fluid & Numerics" },
  { id: 4, title: "Post-Processing & ML" },
  { id: 5, title: "Validate & Export ZIP" },
];

const geometryLabels = {
  "lid-driven-cavity": {
    lengthLabel: "Cavity side length L [m] *",
    cellCount: (n: number) => n * n,
  },
  "hagen-poiseuille": {
    lengthLabel: "Channel height H [m] * (length = 10 H)",
    cellCount: (n: number) => n * 4 * n,
  },
  "backward-facing-step": {
    lengthLabel: "Step height h [m] *",
    cellCount: (n: number) => Math.max(4, Math.floor(n / 2)) * 14 * Math.max(4, Math.floor(n / 2)),
  },
  "cylinder-wake": {
    lengthLabel: "Cylinder diameter D [m] * (domain 20 D × 10 D)",
    cellCount: (n: number) => n * 2 * n,
  },
} as const;

export default function NewProjectPage() {
  const { projects, activeProjectId, createProject, setActiveProject, updateIdentity, setSoftwareProfile, updateProject, updateNumerics, updateOutputs, updateMaterials, updateBoundaries, updateValidationState } = useProjectStore();
  const [step, setStep] = useState(1);
  const [selectedFile, setSelectedFile] = useState("case/system/controlDict");
  const [includePython, setIncludePython] = useState(true);
  const [includeMl, setIncludeMl] = useState(true);
  const [selectedMlModel, setSelectedMlModel] = useState("random_forest");
  const [showInspector, setShowInspector] = useState(true);
  const [zipBusy, setZipBusy] = useState(false);
  const [zipMsg, setZipMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // Local editable values for canonical lid-driven cavity
  const [L, setL] = useState(0.1);
  const [cells, setCells] = useState(20);
  const [U, setU] = useState(1.0);
  const [nu, setNu] = useState(0.01);
  const [deltaT, setDeltaT] = useState(0.005);
  const [endTime, setEndTime] = useState(0.5);
  const [writeInterval, setWriteInterval] = useState(20);
  const [templateGeo, setTemplateGeo] = useState<"lid-driven-cavity" | "hagen-poiseuille" | "backward-facing-step" | "cylinder-wake">("lid-driven-cavity");

  useEffect(() => {
    if (!activeProjectId || !projects[activeProjectId]) {
      const id = createProject("cfd");
      setActiveProject(id);
      updateIdentity(id, { name: "Lid-Driven Cavity Study", researchTitle: "Laminar Cavity Flow Re=10", objective: "Benchmark velocity profiles against Ghia et al. (1982)" });
      setSoftwareProfile(id, "foundation-14");
    }
  }, [activeProjectId, projects, createProject, setActiveProject, updateIdentity, setSoftwareProfile]);

  const draft = activeProjectId ? projects[activeProjectId] : null;

  // Build synchronized ProjectSpec for validation & compilation
  const spec: ProjectSpec | null = useMemo(() => {
    if (!draft) return null;
    const base = draft.spec;
    return {
      ...base,
      physics: { ...base.physics, steadiness: "transient", dimension: "2d", physicsTypes: ["incompressible"], turbulenceApproach: "laminar" },
      geometry: {
        ...base.geometry,
        type: "canonical",
        templateGeometryId: templateGeo,
        parameters: {
          cavityLength: { id: "cavityLength", label: "Cavity Length", description: "Square side length", value: L, unit: "m", dimension: DIMENSIONS.LENGTH, status: "user_supplied", role: "required", required: true, validationRules: [] },
          cellsPerSide: { id: "cellsPerSide", label: "Cells per Side", description: "Uniform grid count", value: cells, status: "user_supplied", role: "required", required: true, validationRules: [] },
          lidVelocity: { id: "lidVelocity", label: "Lid Velocity", description: "Top wall X velocity", value: U, unit: "m/s", dimension: DIMENSIONS.VELOCITY, status: "user_supplied", role: "required", required: true, validationRules: [] },
        },
      },
      materials: {
        fluids: [{
          name: "Incompressible Newtonian Fluid",
          compressible: false,
          kinematicViscosity: { id: "nu", label: "Kinematic Viscosity", description: "nu", value: nu, unit: "m²/s", dimension: DIMENSIONS.KINEMATIC_VISCOSITY, status: "user_supplied", role: "required", required: true, validationRules: [] },
        }],
        solids: base.family === "fea" || base.family === "fsi" ? [{
          name: "Linear Elastic Solid",
          density: { id: "rho_s", label: "Solid Density", description: "rho", value: 7850, unit: "kg/m³", dimension: DIMENSIONS.DENSITY, status: "template_default", role: "defaulted", required: true, validationRules: [] },
          youngsModulus: { id: "E", label: "Young's Modulus", description: "E", value: 210e9, unit: "Pa", dimension: DIMENSIONS.YOUNGS_MODULUS, status: "template_default", role: "defaulted", required: true, validationRules: [] },
          poissonsRatio: { id: "nu_s", label: "Poisson's Ratio", description: "nu", value: 0.3, status: "template_default", role: "defaulted", required: true, validationRules: [] },
        }] : [],
      },
      boundaries: (templateGeo === "lid-driven-cavity"
        ? [
            { name: "movingWall", type: "wall", geometryRole: "inlet", conditions: { U: { field: "U", type: "fixedValue", value: [U, 0, 0] } } },
            { name: "fixedWalls", type: "wall", geometryRole: "wall", conditions: { U: { field: "U", type: "noSlip" } } },
            { name: "frontAndBack", type: "empty", geometryRole: "symmetry", conditions: {} },
          ]
        : [
            { name: "inlet", type: "patch", geometryRole: "inlet", conditions: { U: { field: "U", type: "fixedValue", value: [U, 0, 0] } } },
            { name: "outlet", type: "patch", geometryRole: "outlet", conditions: { p: { field: "p", type: "fixedValue", value: 0 } } },
            { name: templateGeo === "hagen-poiseuille" ? "wall" : "walls", type: "wall", geometryRole: "wall", conditions: { U: { field: "U", type: "noSlip" } } },
            { name: "frontAndBack", type: "empty", geometryRole: "symmetry", conditions: {} },
          ]) as ProjectSpec["boundaries"],
      numerics: {
        deltaT: { id: "deltaT", label: "deltaT", description: "Time step", value: deltaT, unit: "s", dimension: DIMENSIONS.TIME, status: "user_supplied", role: "required", required: true, validationRules: [] },
        endTime: { id: "endTime", label: "endTime", description: "End time", value: endTime, unit: "s", dimension: DIMENSIONS.TIME, status: "user_supplied", role: "required", required: true, validationRules: [] },
        writeInterval: { id: "writeInterval", label: "writeInterval", description: "Write interval", value: writeInterval, status: "template_default", role: "defaulted", required: false, validationRules: [] },
      },
    };
  }, [draft, L, cells, U, nu, deltaT, endTime, writeInterval, templateGeo]);

  const validation = useMemo(() => (spec ? validateProject(spec) : null), [spec]);
  const compiled = useMemo(
    () => (spec ? compileProject(spec, { includePythonAnalysis: includePython, includeMlScaffold: includeMl, selectedMlModel }) : null),
    [spec, includePython, includeMl, selectedMlModel]
  );

  const mlRecs = useMemo(
    () =>
      recommendModels({
        projectFamily: "cfd",
        solverProfileId: spec?.softwareProfileId ?? "foundation-14",
        physicsModels: ["laminar"],
        outputFields: ["U", "p"],
        outputModality: ["scalar", "spatial_field"],
        meshType: "structured",
        meshMoves: false,
        independentCaseCount: 40,
        temporalSampling: "uniform",
        geometryVaries: false,
        parameterSweepAvailable: true,
        compute: { gpuAvailable: false },
        researchGoal: ["predict_scalars"],
        physicsConstraints: ["incompressible"],
      }),
    [spec?.softwareProfileId]
  );

  const re = calcReynolds({ velocity: U, length: L, kinematicViscosity: nu });
  const co = calcCourant({ velocity: U, deltaT, cellSize: L / Math.max(cells, 1) });

  const handleDownloadZip = async () => {
    if (!spec || !compiled || !compiled.canPackage) return;
    setZipBusy(true);
    setZipMsg(null);
    try {
      updateProject(spec.identity.id, spec);
      if (validation) updateValidationState(spec.identity.id, validation.state);
      const res = await buildZip(spec, compiled.files);
      if (res.errors.length > 0) {
        setZipMsg({ kind: "error", text: `Blocked: ${res.errors.join("; ")}` });
      } else {
        downloadZip(res.zipBytes, `${makeProjectSlug(spec)}.zip`);
        const warn = res.warnings.length > 0 ? ` (${res.warnings.length} warning${res.warnings.length === 1 ? "" : "s"})` : "";
        setZipMsg({ kind: "ok", text: `Downloaded ${res.fileList.length} files with SHA-256 checksums${warn}.` });
      }
    } catch {
      setZipMsg({ kind: "error", text: "Packaging failed — check the browser console for details." });
    } finally {
      setZipBusy(false);
    }
  };

  const downloadSingleFile = (path: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = path.split("/").pop() || "file.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  if (!draft || !spec) {
    return <div className="p-8 text-sm text-gray-600">Initializing local workspace...</div>;
  }

  const activeProfile = SOFTWARE_PROFILES[spec.softwareProfileId];
  const previewFile = compiled?.files.find((f) => f.path === selectedFile) ?? compiled?.files[0];

  return (
    <div className="min-h-screen bg-graphite-50 flex flex-col">
      {/* Top Bar */}
      <header className="h-14 bg-white border-b border-border px-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <Link href="/" className="text-sm font-semibold text-gray-900 hover:text-blue-600">← OpenFOAM Generator</Link>
          <span className="text-xs font-mono text-gray-500 hidden sm:inline">{spec.identity.caseId}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-xs font-mono px-2.5 py-1 rounded border ${validation?.canGenerate ? "status-verified" : "status-unsupported"}`}>
            {validation?.state.status ?? "BLOCKED"}
          </span>
          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className="text-xs border border-border rounded px-2.5 py-1.5 bg-white hover:bg-gray-50"
          >
            {showInspector ? "Hide Inspector" : "Show Inspector"}
          </button>
        </div>
      </header>

      {/* 3-Zone Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 max-w-[1600px] w-full mx-auto">
        {/* Left Navigation */}
        <aside className="lg:col-span-2 bg-white border-r border-border p-4 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">Wizard Steps</p>
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                step === s.id ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {s.id}. {s.title}
            </button>
          ))}
        </aside>

        {/* Central Work Area */}
        <main className={`${showInspector ? "lg:col-span-7" : "lg:col-span-10"} p-6 space-y-6`}>
          {step === 1 && (
            <section className="bg-white border border-border rounded-lg p-6 space-y-4">
              <h1 className="text-xl font-semibold text-gray-900">1. Project Identity & Software Profile</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">Project Name *</span>
                  <input
                    type="text"
                    value={spec.identity.name}
                    onChange={(e) => updateIdentity(spec.identity.id, { name: e.target.value })}
                    className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">Project Family *</span>
                  <select
                    value={spec.family}
                    onChange={(e) => {
                      const fam = e.target.value as ProjectSpec["family"];
                      updateProject(spec.identity.id, { family: fam });
                      if (fam === "fea") setSoftwareProfile(spec.identity.id, "calculix-2.21");
                      else if (spec.softwareProfileId === "calculix-2.21") setSoftwareProfile(spec.identity.id, "foundation-14");
                    }}
                    className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm bg-white"
                  >
                    <option value="cfd">CFD (OpenFOAM)</option>
                    <option value="fea">FEA (CalculiX ccx)</option>
                    <option value="fsi">FSI (OpenFOAM + CalculiX via preCICE — Experimental)</option>
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">Software Profile / Backend *</span>
                  <select
                    value={spec.softwareProfileId}
                    onChange={(e) => setSoftwareProfile(spec.identity.id, e.target.value)}
                    className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm bg-white"
                  >
                    {spec.family === "fea" ? (
                      <option value="calculix-2.21">CalculiX 2.21 (ccx .inp)</option>
                    ) : (
                      <>
                        <option value="foundation-14">OpenFOAM Foundation v14 (foamRun + system/functions)</option>
                        <option value="opencfd-2606">OpenCFD / ESI v2606 (icoFoam + controlDict.functions)</option>
                      </>
                    )}
                  </select>
                </label>
              </div>
              {spec.family === "cfd" && (
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">Canonical CFD Template *</span>
                  <select
                    value={templateGeo}
                    onChange={(e) => setTemplateGeo(e.target.value as typeof templateGeo)}
                    className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm bg-white"
                  >
                    <option value="lid-driven-cavity">Lid-Driven Cavity (Ghia et al. 1982)</option>
                    <option value="hagen-poiseuille">Hagen-Poiseuille Pipe Flow (Analytical Wedge)</option>
                    <option value="backward-facing-step">Backward-Facing Step (Separation &amp; Reattachment)</option>
                    <option value="cylinder-wake">Circular Cylinder Wake (Vortex Shedding)</option>
                  </select>
                </label>
              )}
              <label className="block text-sm">
                <span className="font-medium text-gray-700">Research Objective</span>
                <textarea
                  rows={2}
                  value={spec.identity.objective}
                  onChange={(e) => updateIdentity(spec.identity.id, { objective: e.target.value })}
                  className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm"
                />
              </label>
              {activeProfile && (
                <div className="text-xs bg-blue-50 border border-blue-200 rounded p-3 text-blue-900">
                  <strong>Profile Evidence:</strong> {activeProfile.family} {activeProfile.version} — Function objects in{" "}
                  <code>{activeProfile.postProcessing?.runtimeConfigurationLocation}</code>, offline tool{" "}
                  <code>{activeProfile.postProcessing?.offlineExecutable}</code>.
                </div>
              )}
            </section>
          )}

          {step === 2 && (
            <section className="bg-white border border-border rounded-lg p-6 space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">2. Canonical Geometry &amp; Mesh ({templateGeo.replace(/-/g, " ")})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">{geometryLabels[templateGeo].lengthLabel}</span>
                  <input type="number" step="0.01" min="0.001" value={L} onChange={(e) => setL(Number(e.target.value))} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm font-mono" />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">Cells per Side N (blockMesh) *</span>
                  <input type="number" step="1" min="4" max="400" value={cells} onChange={(e) => setCells(Number(e.target.value))} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm font-mono" />
                </label>
              </div>
              <p className="text-xs text-gray-500">
                Approximate cells: {geometryLabels[templateGeo].cellCount(cells).toLocaleString()} (2D, one cell deep in Z
                with empty frontAndBack patches).
              </p>
            </section>
          )}

          {step === 3 && (
            <section className="bg-white border border-border rounded-lg p-6 space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">3. Fluid Properties, Boundary & Numerics</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">Lid Velocity U [m/s] *</span>
                  <input type="number" step="0.1" value={U} onChange={(e) => setU(Number(e.target.value))} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm font-mono" />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">Kinematic Viscosity ν [m²/s] *</span>
                  <input type="number" step="0.001" min="1e-8" value={nu} onChange={(e) => setNu(Number(e.target.value))} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm font-mono" />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">Time Step Δt [s] *</span>
                  <input type="number" step="0.001" min="1e-6" value={deltaT} onChange={(e) => setDeltaT(Number(e.target.value))} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm font-mono" />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-gray-700">End Time [s] *</span>
                  <input type="number" step="0.1" min="0.01" value={endTime} onChange={(e) => setEndTime(Number(e.target.value))} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm font-mono" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-3 rounded border border-border text-xs font-mono">
                <div>Derived Re = UL/ν: <strong>{re?.toFixed(2) ?? "Invalid"}</strong></div>
                <div>Estimated Co = UΔt/Δx: <strong className={co !== null && co > 1 ? "text-red-600" : "text-green-700"}>{co !== null ? co.toFixed(4) : "Invalid"}</strong></div>
              </div>
            </section>
          )}

          {step === 4 && (
            <section className="bg-white border border-border rounded-lg p-6 space-y-5">
              <h2 className="text-xl font-semibold text-gray-900">4. Post-Processing & Deterministic ML Advisor</h2>
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">OpenFOAM Function Objects ({spec.softwareProfileId})</p>
                <div className="flex flex-wrap gap-3">
                  {["residuals", "probes"].map((fo) => {
                    const active = spec.outputs.functionObjects.includes(fo);
                    return (
                      <label key={fo} className="inline-flex items-center gap-2 text-sm border border-border rounded px-3 py-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...spec.outputs.functionObjects, fo]
                              : spec.outputs.functionObjects.filter((x) => x !== fo);
                            updateOutputs(spec.identity.id, { functionObjects: next });
                          }}
                        />
                        <span className="font-mono">{fo}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-6 text-sm">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={includePython} onChange={(e) => setIncludePython(e.target.checked)} />
                  Include Python Post-Processing (`analysis/`)
                </label>
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={includeMl} onChange={(e) => setIncludeMl(e.target.checked)} />
                  Include ML Scaffold (`ml/`)
                </label>
              </div>

              {includeMl && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700">Rule-Based Model Suitability (No AI API)</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {mlRecs.slice(0, 6).map((rec) => {
                      const def = MODEL_REGISTRY[rec.modelId];
                      return (
                        <button
                          key={rec.modelId}
                          type="button"
                          onClick={() => setSelectedMlModel(rec.modelId)}
                          className={`text-left p-3 rounded border text-xs transition-colors ${
                            selectedMlModel === rec.modelId ? "border-blue-600 bg-blue-50" : "border-border bg-white hover:bg-gray-50"
                          }`}
                        >
                          <div className="flex justify-between font-semibold text-gray-900">
                            <span>{def?.name ?? rec.modelId}</span>
                            <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-gray-100">{rec.role}</span>
                          </div>
                          <p className="text-gray-600 mt-1">{rec.reasons[0] ?? rec.cautions[0] ?? def?.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {step === 5 && (
            <section className="bg-white border border-border rounded-lg p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">5. File Preview & ZIP Package</h2>
                  <p className="text-xs text-gray-500">Static checks only. Solver execution occurs in your local OpenFOAM environment.</p>
                </div>
                <button
                  type="button"
                  disabled={!compiled?.canPackage || zipBusy}
                  onClick={handleDownloadZip}
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  {zipBusy ? "Packaging..." : "Download Project ZIP"}
                </button>
              </div>
              {zipMsg && (
                <p
                  role="status"
                  className={`text-xs font-mono rounded p-2 border ${
                    zipMsg.kind === "ok"
                      ? "text-green-700 bg-green-50 border-green-200"
                      : "text-red-700 bg-red-50 border-red-200"
                  }`}
                >
                  {zipMsg.text}
                </p>
              )}
              {compiled && !compiled.canPackage && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2">
                  Packaging blocked by {compiled.staticIssues.filter((i) => i.blocked).length} blocking issue(s). Resolve the
                  items in the Validation Centre first.
                </p>
              )}

              {compiled && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border border-border rounded-lg overflow-hidden">
                  <div className="bg-gray-50 border-r border-border p-3 max-h-96 overflow-y-auto space-y-1">
                    {compiled.files.map((f) => (
                      <button
                        key={f.path}
                        type="button"
                        onClick={() => setSelectedFile(f.path)}
                        className={`w-full text-left px-2 py-1 rounded text-xs font-mono truncate ${
                          previewFile?.path === f.path ? "bg-blue-600 text-white" : "text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        {f.path}
                      </button>
                    ))}
                  </div>
                  <div className="md:col-span-2 flex flex-col bg-gray-950 max-h-96">
                    <div className="flex items-center justify-between gap-2 border-b border-gray-800 px-3 py-1.5">
                      <span className="text-[11px] font-mono text-gray-400 truncate">{previewFile?.path}</span>
                      {previewFile && (
                        <div className="flex gap-3 text-[11px]">
                          <button
                            type="button"
                            onClick={() => void navigator.clipboard?.writeText(previewFile.content)}
                            className="text-blue-400 hover:underline"
                          >
                            Copy
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadSingleFile(previewFile.path, previewFile.content)}
                            className="text-blue-400 hover:underline"
                          >
                            Download
                          </button>
                        </div>
                      )}
                    </div>
                    <pre className="p-4 text-xs font-mono text-gray-100 overflow-auto whitespace-pre">
                      {previewFile?.content ?? ""}
                    </pre>
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="flex justify-between">
            <button type="button" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1))} className="px-4 py-2 text-sm border border-border rounded bg-white disabled:opacity-40">
              Previous
            </button>
            <button type="button" disabled={step === 5} onClick={() => setStep((s) => Math.min(5, s + 1))} className="px-4 py-2 text-sm rounded bg-gray-900 text-white disabled:opacity-40">
              Next
            </button>
          </div>
        </main>

        {/* Right Inspector */}
        {showInspector && (
          <aside className="lg:col-span-3 bg-white border-l border-border p-4 space-y-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Validation Centre</h3>
              {validation && validation.state.issues.length === 0 ? (
                <p className="text-xs text-green-700 bg-green-50 border border-green-200 rounded p-2">All static stages A–F passed.</p>
              ) : (
                <div className="space-y-2">
                  {validation?.state.issues.map((iss) => (
                    <div key={iss.id} className={`p-2 rounded text-xs issue-${iss.severity}`}>
                      <div className="font-semibold">{iss.id}: {iss.message}</div>
                      <div className="text-gray-600 mt-0.5">{iss.recommendation}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Active Equations</h3>
              <div className="space-y-2">
                {EQUATION_LIBRARY.slice(0, 4).map((eq) => (
                  <div key={eq.id} className="border border-border rounded p-2 text-xs">
                    <div className="font-medium text-gray-900">{eq.title}</div>
                    <div className="font-mono text-[11px] text-blue-700 mt-1 break-all">{eq.latex}</div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
