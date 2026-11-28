import Link from "next/link";
import { LID_DRIVEN_CAVITY_FOUNDATION_14 } from "@/lib/templates/foundation-14/lid-driven-cavity";
import { LID_DRIVEN_CAVITY_OPENCFD_2606 } from "@/lib/templates/opencfd-2606/lid-driven-cavity";
import { HAGEN_POISEUILLE_TEMPLATE } from "@/lib/templates/shared/hagen-poiseuille";
import { BACKWARD_STEP_TEMPLATE, CYLINDER_WAKE_TEMPLATE } from "@/lib/templates/shared/cfd-canonical";
import { CALCULIX_LINEAR_STATIC } from "@/lib/templates/calculix/linear-static";
import { PRECICE_FSI_TEMPLATE } from "@/lib/templates/fsi/precice-flap";

const TEMPLATES = [
  { id: LID_DRIVEN_CAVITY_FOUNDATION_14.id, displayName: LID_DRIVEN_CAVITY_FOUNDATION_14.displayName, description: LID_DRIVEN_CAVITY_FOUNDATION_14.description, status: LID_DRIVEN_CAVITY_FOUNDATION_14.status, meta: `Profile: ${LID_DRIVEN_CAVITY_FOUNDATION_14.profileId} | Solver: ${LID_DRIVEN_CAVITY_FOUNDATION_14.solverCommand} | Functions: ${LID_DRIVEN_CAVITY_FOUNDATION_14.functionsLocation}` },
  { id: LID_DRIVEN_CAVITY_OPENCFD_2606.id, displayName: LID_DRIVEN_CAVITY_OPENCFD_2606.displayName, description: LID_DRIVEN_CAVITY_OPENCFD_2606.description, status: LID_DRIVEN_CAVITY_OPENCFD_2606.status, meta: `Profile: ${LID_DRIVEN_CAVITY_OPENCFD_2606.profileId} | Solver: ${LID_DRIVEN_CAVITY_OPENCFD_2606.solverCommand} | Functions: ${LID_DRIVEN_CAVITY_OPENCFD_2606.functionsLocation}` },
  { id: HAGEN_POISEUILLE_TEMPLATE.id, displayName: HAGEN_POISEUILLE_TEMPLATE.displayName, description: HAGEN_POISEUILLE_TEMPLATE.description, status: HAGEN_POISEUILLE_TEMPLATE.status, meta: `Profiles: ${HAGEN_POISEUILLE_TEMPLATE.profileIds.join(", ")} | Analytical Poiseuille benchmark` },
  { id: BACKWARD_STEP_TEMPLATE.id, displayName: BACKWARD_STEP_TEMPLATE.displayName, description: BACKWARD_STEP_TEMPLATE.description, status: BACKWARD_STEP_TEMPLATE.status, meta: `Profiles: ${BACKWARD_STEP_TEMPLATE.profileIds.join(", ")} | 3-block step blockMesh` },
  { id: CYLINDER_WAKE_TEMPLATE.id, displayName: CYLINDER_WAKE_TEMPLATE.displayName, description: CYLINDER_WAKE_TEMPLATE.description, status: CYLINDER_WAKE_TEMPLATE.status, meta: `Profiles: ${CYLINDER_WAKE_TEMPLATE.profileIds.join(", ")} | Unsteady wake domain` },
  { id: CALCULIX_LINEAR_STATIC.id, displayName: CALCULIX_LINEAR_STATIC.displayName, description: CALCULIX_LINEAR_STATIC.description, status: CALCULIX_LINEAR_STATIC.status, meta: `Backend: ${CALCULIX_LINEAR_STATIC.backend} ${CALCULIX_LINEAR_STATIC.version} | Solver: ${CALCULIX_LINEAR_STATIC.solverCommand} (.inp)` },
  { id: PRECICE_FSI_TEMPLATE.id, displayName: PRECICE_FSI_TEMPLATE.displayName, description: PRECICE_FSI_TEMPLATE.description, status: PRECICE_FSI_TEMPLATE.status, meta: `preCICE ${PRECICE_FSI_TEMPLATE.preciceVersion} | ${PRECICE_FSI_TEMPLATE.fluidAdapter} + ${PRECICE_FSI_TEMPLATE.solidAdapter}` },
];

export default function TemplatesPage() {
  return (
    <main className="min-h-screen bg-graphite-50 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/" className="text-sm text-blue-600 hover:underline">← Home</Link>
            <h1 className="text-3xl font-bold text-gray-900 mt-2">Verified & Documented Template Catalogue</h1>
            <p className="text-sm text-gray-600 mt-1">Each template is bound to a specific OpenFOAM distribution and version profile.</p>
          </div>
          <Link href="/projects/new" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500">
            Open Builder
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TEMPLATES.map((t) => (
            <div key={t.id} className="bg-white border border-border rounded-lg p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-gray-900">{t.displayName}</h2>
                <span className="text-xs font-mono px-2 py-0.5 rounded border status-documented">{t.status}</span>
              </div>
              <p className="text-sm text-gray-600">{t.description}</p>
              <div className="text-xs font-mono text-gray-700 bg-gray-50 p-3 rounded border border-border">
                {t.meta}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
