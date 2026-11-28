import Link from "next/link";
import { KatexEquation } from "@/app/components/KatexEquation";
import { EQUATION_LIBRARY } from "@/lib/equations/library";
import { SOFTWARE_PROFILES } from "@/lib/registry/profiles";

export default function DocsPage() {
  return (
    <main className="min-h-screen bg-graphite-50 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <Link href="/" className="text-sm text-blue-600 hover:underline">← Home</Link>
          <h1 className="text-3xl font-bold text-gray-900 mt-2">Equations & Compatibility Documentation</h1>
        </div>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">Software Compatibility Profiles</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.values(SOFTWARE_PROFILES).map((p) => (
              <div key={p.id} className="bg-white border border-border rounded-lg p-5 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-gray-900">{p.id}</span>
                  <span className="text-xs font-mono text-gray-500">Reviewed {p.lastReviewed}</span>
                </div>
                <p className="text-xs text-gray-600">
                  Family: <code>{p.family}</code> | Offline CLI: <code>{p.postProcessing?.offlineExecutable}</code> | Location:{" "}
                  <code>{p.postProcessing?.runtimeConfigurationLocation}</code>
                </p>
                <ul className="text-xs space-y-1 pt-1">
                  {p.documentation.slice(0, 4).map((d) => (
                    <li key={d.url}>
                      <a href={d.url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                        {d.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">Mathematical & Physical Equation Library</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {EQUATION_LIBRARY.map((eq) => (
              <div key={eq.id} className="bg-white border border-border rounded-lg p-5 space-y-2">
                <div className="flex justify-between">
                  <h3 className="font-semibold text-gray-900 text-sm">{eq.title}</h3>
                  <span className="text-xs font-mono text-gray-500">{eq.category}</span>
                </div>
                <div className="bg-gray-50 p-2 rounded border border-border">
                  <KatexEquation latex={eq.latex} />
                </div>
                <p className="text-xs text-gray-600">{eq.plainLanguage}</p>
                <p className="text-[11px] text-gray-500">Assumptions: {eq.assumptions.join("; ")}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
