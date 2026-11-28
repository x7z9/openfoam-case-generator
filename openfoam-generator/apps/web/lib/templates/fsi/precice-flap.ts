/**
 * FSI Template: Partitioned Fluid-Structure Interaction via preCICE
 * Fluid: OpenFOAM (opencfd-2606 or foundation-14) + OpenFOAM-preCICE adapter
 * Solid: CalculiX (ccx) + CalculiX-preCICE adapter
 * Status: experimental (requires exact preCICE v3 + adapter version alignment)
 */

export const PRECICE_FSI_TEMPLATE = {
  id: "precice-fsi-perpendicular-flap",
  displayName: "Perpendicular Flap FSI (OpenFOAM + CalculiX via preCICE)",
  description: "Partitioned implicit FSI coupling using preCICE v3, OpenFOAM fluid participant, and CalculiX solid participant.",
  status: "experimental",
  preciceVersion: "3.1.2",
  fluidAdapter: "openfoam-adapter",
  solidAdapter: "calculix-adapter",
  evidenceUrl: "https://precice.org/docs/adapters/openfoam/openfoam-support/",
} as const;

export function generatePreciceConfigXml(params: {
  timeWindowSize: number;
  maxTime: number;
  maxIterations: number;
}): string {
  return `<?xml version="1.0" encoding="UTF-8" ?>
<precice-configuration>
  <log>
    <sink filter="%Severity% > debug" format="---[precice] %ColorizedSeverity% %Message%" enabled="true" />
  </log>

  <data:vector name="Force" />
  <data:vector name="Displacement" />

  <mesh name="Fluid-Mesh" dimensions="3">
    <use-data name="Force" />
    <use-data name="Displacement" />
  </mesh>

  <mesh name="Solid-Mesh" dimensions="3">
    <use-data name="Force" />
    <use-data name="Displacement" />
  </mesh>

  <participant name="Fluid">
    <provide-mesh name="Fluid-Mesh" />
    <receive-mesh name="Solid-Mesh" from="Solid" />
    <write-data name="Force" mesh="Fluid-Mesh" />
    <read-data name="Displacement" mesh="Fluid-Mesh" />
    <mapping:nearest-neighbor direction="write" from="Fluid-Mesh" to="Solid-Mesh" constraint="conservative" />
    <mapping:nearest-neighbor direction="read" from="Solid-Mesh" to="Fluid-Mesh" constraint="consistent" />
  </participant>

  <participant name="Solid">
    <provide-mesh name="Solid-Mesh" />
    <write-data name="Displacement" mesh="Solid-Mesh" />
    <read-data name="Force" mesh="Solid-Mesh" />
  </participant>

  <m2n:sockets acceptor="Fluid" connector="Solid" exchange-directory=".." />

  <coupling-scheme:parallel-implicit>
    <participants first="Fluid" second="Solid" />
    <max-time value="${params.maxTime}" />
    <time-window-size value="${params.timeWindowSize}" />
    <max-iterations value="${params.maxIterations}" />
    <exchange data="Force" mesh="Solid-Mesh" from="Fluid" to="Solid" />
    <exchange data="Displacement" mesh="Solid-Mesh" from="Solid" to="Fluid" />
    <relative-convergence-measure limit="1e-4" data="Displacement" mesh="Solid-Mesh" />
    <relative-convergence-measure limit="1e-4" data="Force" mesh="Solid-Mesh" />
    <acceleration:IQN-ILS>
      <data name="Displacement" mesh="Solid-Mesh" />
      <initial-relaxation value="0.1" />
      <max-used-iterations value="50" />
      <time-windows-reused value="10" />
    </acceleration:IQN-ILS>
  </coupling-scheme:parallel-implicit>
</precice-configuration>
`;
}
