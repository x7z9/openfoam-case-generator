"use client";

import Link from "next/link";
import { useState } from "react";
import { useProjectStore } from "@/lib/store/project-store";

export default function SettingsPage() {
  const { projects, activeProjectId, exportProjectJSON, importProjectJSON, deleteProject } = useProjectStore();
  const [importText, setImportText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const handleImport = () => {
    const id = importProjectJSON(importText);
    setMsg(id ? `Imported project ${id}` : "Invalid project JSON");
    if (id) setImportText("");
  };

  return (
    <main className="min-h-screen bg-graphite-50 p-6 md:p-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <Link href="/" className="text-sm text-blue-600 hover:underline">← Home</Link>
          <h1 className="text-3xl font-bold text-gray-900 mt-2">Local Storage & Project Import/Export</h1>
          <p className="text-sm text-gray-600 mt-1">All drafts are stored locally in IndexedDB. No cloud uploads or telemetry.</p>
        </div>

        <section className="bg-white border border-border rounded-lg p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">Saved Local Drafts ({Object.keys(projects).length})</h2>
          {Object.values(projects).map((p) => (
            <div key={p.id} className="flex items-center justify-between border border-border rounded p-3 text-sm">
              <div>
                <div className="font-medium">{p.name}</div>
                <div className="text-xs font-mono text-gray-500">{p.softwareProfileId || "no-profile"} • {p.updatedAt.slice(0, 10)}</div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(exportProjectJSON(p.id))}
                  className="text-xs border border-border rounded px-2.5 py-1 hover:bg-gray-50"
                >
                  Copy JSON
                </button>
                <button
                  type="button"
                  onClick={() => deleteProject(p.id)}
                  className="text-xs border border-red-200 text-red-700 rounded px-2.5 py-1 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {activeProjectId && (
            <button
              type="button"
              onClick={() => setImportText(exportProjectJSON(activeProjectId))}
              className="text-xs text-blue-600 hover:underline"
            >
              Load active project JSON into editor below
            </button>
          )}
        </section>

        <section className="bg-white border border-border rounded-lg p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">Import Project JSON</h2>
          <textarea
            rows={6}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste exported ProjectSpec JSON here..."
            className="w-full rounded-md border border-border p-3 text-xs font-mono"
          />
          <button type="button" onClick={handleImport} className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500">
            Import Project
          </button>
          {msg && <p className="text-xs font-mono text-gray-700">{msg}</p>}
        </section>
      </div>
    </main>
  );
}
