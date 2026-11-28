import Link from "next/link";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/domain/constants";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-graphite-50">
      {/* Navigation */}
      <nav className="border-b border-border bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between">
            <div className="flex items-center gap-3">
              {/* SVG Logo */}
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect width="32" height="32" rx="6" fill="#2563eb"/>
                <path d="M8 24 L16 8 L24 24" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                <path d="M11 19 L21 19" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
                <circle cx="16" cy="8" r="1.5" fill="#93c5fd"/>
              </svg>
              <span className="font-semibold text-sm text-gray-900">OpenFOAM Generator</span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/templates" className="text-sm text-gray-600 hover:text-gray-900 transition-colors">Templates</Link>
              <Link href="/docs" className="text-sm text-gray-600 hover:text-gray-900 transition-colors">Docs</Link>
              <Link
                href="/projects/new"
                className="inline-flex items-center rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors"
              >
                New Project
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="bg-white border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="max-w-3xl">
            <div className="mb-4">
              <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                Research-Grade • Deterministic • No AI Runtime
              </span>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl mb-6">
              OpenFOAM Research<br/>Project Generator
            </h1>
            <p className="text-xl text-gray-600 mb-8 leading-relaxed">
              {APP_DESCRIPTION}
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/projects/new"
                className="inline-flex items-center rounded-md bg-blue-600 px-5 py-3 text-base font-medium text-white shadow-sm hover:bg-blue-500 transition-colors"
              >
                Start New Project
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
              <Link
                href="/templates"
                className="inline-flex items-center rounded-md border border-gray-300 bg-white px-5 py-3 text-base font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Browse Templates
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* CFD */}
          <FeatureCard
            icon="🌊"
            title="CFD Projects"
            description="Incompressible, compressible, multiphase, heat transfer, turbulence. Laminar to RANS to LES. Canonical benchmark cases with engineering validation."
            badge="Foundation v14 | OpenCFD v2606"
          />
          
          {/* FEA */}
          <FeatureCard
            icon="🔩"
            title="FEA Projects"
            description="Structural mechanics via CalculiX, Code_Aster, or Elmer. Static, modal, transient, and thermal analyses with backend-specific input deck generation."
            badge="CalculiX | Code_Aster | Elmer"
          />
          
          {/* FSI */}
          <FeatureCard
            icon="⚡"
            title="FSI Projects"
            description="Partitioned fluid-structure interaction via preCICE. Exact adapter/solver version compatibility required. Interface data and coupling convergence validated."
            badge="preCICE | Partitioned FSI"
          />
          
          {/* Post-processing */}
          <FeatureCard
            icon="📊"
            title="Post-Processing"
            description="Version-specific function objects, foamPostProcess/postProcess commands, Python analysis pipelines, and publication-ready figures."
            badge="OpenFOAM FOs | Python | ParaView"
          />
          
          {/* ML/DL */}
          <FeatureCard
            icon="🧠"
            title="ML/DL Workbench"
            description="Deterministic model recommendation engine. Tabular surrogates, GNNs, PINNs, ROMs. No AI API — rule-based suitability with transparent explanations."
            badge="scikit-learn | PyTorch | PyDMD"
          />
          
          {/* ZIP Download */}
          <FeatureCard
            icon="📦"
            title="Complete ZIP Package"
            description="Reproducible project package with README, parameter register, run scripts, equations, validation report, post-processing workflow, and SHA-256 checksums."
            badge="Self-contained | Reproducible"
          />
        </div>
      </section>

      {/* Disclaimer */}
      <section className="bg-amber-50 border-t border-amber-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-sm text-amber-800">
            <strong>Important:</strong> This application generates, validates, and packages OpenFOAM project files. 
            It does not execute OpenFOAM, FEA, or FSI solvers inside the browser. 
            Solver execution occurs in your own installed environment. 
            Generated projects have passed static validation checks but are not solver-tested unless explicitly marked.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row justify-between items-start gap-6">
            <div>
              <p className="text-sm font-medium text-gray-900">OpenFOAM Research Project Generator</p>
              <p className="text-xs text-gray-500 mt-1">
                Not affiliated with OpenFOAM Foundation or OpenCFD/ESI/Keysight.
              </p>
            </div>
            <div className="flex gap-6 text-sm text-gray-600">
              <Link href="/docs" className="hover:text-gray-900">Documentation</Link>
              <Link href="/templates" className="hover:text-gray-900">Templates</Link>
              <Link href="/settings" className="hover:text-gray-900">Settings</Link>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  badge,
}: {
  icon: string;
  title: string;
  description: string;
  badge: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-border p-6 hover:shadow-md transition-shadow">
      <div className="text-2xl mb-3">{icon}</div>
      <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed mb-3">{description}</p>
      <span className="inline-flex text-xs font-mono text-gray-500 bg-gray-50 border border-gray-200 rounded px-2 py-1">
        {badge}
      </span>
    </div>
  );
}
