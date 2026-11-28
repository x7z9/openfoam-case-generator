"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useProjectStore } from "@/lib/store/project-store";

export default function SettingsPage() {
  const { projects, activeProjectId, exportProjectJSON, importProjectJSON, deleteProject, setActiveProject } =
    useProjectStore();
  const [importText, setImportText] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const handleImport = () => {
    const res = importProjectJSON(importText);
    if (res.ok) {
      setMsg({ kind: "ok", text: "Project imported." });
      setImportText("");
    } else {
      setMsg({ kind: "error", text: res.error });
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1_000_000) {
      setMsg({ kind: "error", text: "File is larger than 1 MB." });
      return;
    }
    const text = await file.text();
    setImportText(text);
    const res = importProjectJSON(text);
    setMsg(res.ok ? { kind: "ok", text: `Imported ${file.name}.` } : { kind: "error", text: res.error });
    if (res.ok) setImportText("");
  };

  const download = (id: string, name: string) => {
    const blob = new Blob([exportProjectJSON(id)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "project"}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <main className="min-h-screen bg-graphite-50 p-6 md:p-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <Link href="/" className="text-sm text-blue-600 hover:underline">← Home</Link>
          <h1 className="text-3xl font-bold text-gray-900 mt-2">Projects, Import &amp; Export</h1>
          <p className="text-sm text-gray-600 mt-1">
            All drafts are stored locally in IndexedDB. No cloud uploads or telemetry. Set a draft active, then open{" "}
            <Link href="/projects/new" className="text-blue-600 hover:underline">the wizard</Link> to continue editing it.
          </p>
        </div>

        <section className="bg-white border border-border rounded-lg p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">Saved Local Drafts ({Object.keys(projects).length})</h2>
          {Object.keys(projects).length === 0 && (
            <p className="text-sm text-gray-600">
              No drafts yet. <Link href="/projects/new" className="text-blue-600 hover:underline">Create a project →</Link>
            </p>
          )}
          {Object.values(projects).map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border border-border rounded p-3 text-sm">
              <div>
                <div className="font-medium">{p.name || "Untitled project"}</div>
                <div className="text-xs font-mono text-gray-500">
                  {p.softwareProfileId || "no-profile"} • {p.updatedAt.slice(0, 10)}
                  {p.id === activeProjectId ? " • active" : ""}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveProject(p.id);
                    setMsg({ kind: "ok", text: `“${p.name || "Untitled"}” is now the active draft.` });
                  }}
                  className="text-xs border border-border rounded px-2.5 py-1 hover:bg-gray-50"
                >
                  Set active
                </button>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(exportProjectJSON(p.id))}
                  className="text-xs border border-border rounded px-2.5 py-1 hover:bg-gray-50"
                >
                  Copy JSON
                </button>
                <button
                  type="button"
                  onClick={() => download(p.id, p.name)}
                  className="text-xs border border-border rounded px-2.5 py-1 hover:bg-gray-50"
                >
                  Download JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteProject(p.id);
                    setMsg({ kind: "ok", text: "Draft deleted." });
                  }}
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
          <p className="text-xs text-gray-600">
            Files are validated against the ProjectSpec schema before they are stored, so a hand-edited file cannot
            reach the case compiler with missing sections.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFile(e.target.files?.[0])}
            className="block w-full text-xs file:mr-3 file:rounded file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-white"
          />
          <textarea
            rows={6}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste exported ProjectSpec JSON here..."
            aria-label="Project JSON"
            className="w-full rounded-md border border-border p-3 text-xs font-mono"
          />
          <button
            type="button"
            onClick={handleImport}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
          >
            Import Project
          </button>
          {msg && (
            <p
              role="status"
              className={`text-xs font-mono ${msg.kind === "ok" ? "text-green-700" : "text-red-700"}`}
            >
              {msg.text}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
