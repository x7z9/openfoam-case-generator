/**
 * Zustand project store with IndexedDB persistence.
 * All project data stays local — no uploads, no telemetry.
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { ProjectSpec, ValidationState, ProjectFamily } from "@/lib/domain/types";
import { INDEXEDDB_NAME } from "@/lib/domain/constants";
import { parseProjectSpecJSON } from "@/lib/domain/project-schema";

function generateId(): string {
  return `proj_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function generateCaseId(): string {
  const ts = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CASE-${ts}-${rand}`;
}

export function createEmptyProject(family: ProjectFamily = "cfd"): ProjectSpec {
  const now = new Date().toISOString();
  return {
    identity: {
      id: generateId(),
      name: "",
      researchTitle: "",
      objective: "",
      authors: [],
      caseId: generateCaseId(),
      createdAt: now,
      updatedAt: now,
      templateId: "",
      templateRevision: "1.0.0",
    },
    family,
    softwareProfileId: "",
    physics: {
      steadiness: "steady",
      dimension: "3d",
      coordinateSystem: "cartesian",
      physicsTypes: ["incompressible"],
      turbulenceApproach: "laminar",
    },
    geometry: {
      type: "canonical",
      units: "m",
      scaleFactor: 1.0,
    },
    materials: {
      fluids: [],
      solids: [],
    },
    boundaries: [],
    meshStrategy: {
      generator: "blockMesh",
    },
    numerics: {},
    computation: {
      parallel: false,
    },
    outputs: {
      writeFields: ["U", "p"],
      functionObjects: [],
    },
    validationState: {
      status: "BLOCKED",
      issues: [],
      lastValidated: now,
      passedStages: [],
      failedStages: [],
    },
  };
}

export interface ProjectDraft {
  id: string;
  name: string;
  family: ProjectFamily;
  softwareProfileId: string;
  updatedAt: string;
  status: string;
  spec: ProjectSpec;
}

export interface ProjectStore {
  projects: Record<string, ProjectDraft>;
  activeProjectId: string | null;

  getActiveProject: () => ProjectDraft | null;
  createProject: (family?: ProjectFamily) => string;
  deleteProject: (id: string) => void;
  setActiveProject: (id: string | null) => void;

  updateProject: (id: string, updates: Partial<ProjectSpec>) => void;
  updateIdentity: (id: string, updates: Partial<ProjectSpec["identity"]>) => void;
  updatePhysics: (id: string, updates: Partial<ProjectSpec["physics"]>) => void;
  updateMaterials: (id: string, updates: Partial<ProjectSpec["materials"]>) => void;
  updateBoundaries: (id: string, boundaries: ProjectSpec["boundaries"]) => void;
  updateMeshStrategy: (id: string, updates: Partial<ProjectSpec["meshStrategy"]>) => void;
  updateNumerics: (id: string, updates: Partial<ProjectSpec["numerics"]>) => void;
  updateOutputs: (id: string, updates: Partial<ProjectSpec["outputs"]>) => void;
  updateValidationState: (id: string, state: ValidationState) => void;
  setSoftwareProfile: (id: string, profileId: string) => void;

  exportProjectJSON: (id: string) => string;
  importProjectJSON: (json: string) => { ok: true; id: string } | { ok: false; error: string };

  wizardSteps: Record<string, number>;
  setWizardStep: (projectId: string, step: number) => void;
  getWizardStep: (projectId: string) => number;
}

const idbStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (typeof window === "undefined") return null;
    try {
      const { openDB } = await import("idb");
      const db = await openDB(INDEXEDDB_NAME, 1, {
        upgrade(db) {
          db.createObjectStore("store");
        },
      });
      return (await db.get("store", name)) ?? null;
    } catch {
      return localStorage.getItem(name);
    }
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (typeof window === "undefined") return;
    try {
      const { openDB } = await import("idb");
      const db = await openDB(INDEXEDDB_NAME, 1, {
        upgrade(db) {
          db.createObjectStore("store");
        },
      });
      await db.put("store", value, name);
    } catch {
      localStorage.setItem(name, value);
    }
  },
  removeItem: async (name: string): Promise<void> => {
    if (typeof window === "undefined") return;
    try {
      const { openDB } = await import("idb");
      const db = await openDB(INDEXEDDB_NAME, 1, {
        upgrade(db) {
          db.createObjectStore("store");
        },
      });
      await db.delete("store", name);
    } catch {
      localStorage.removeItem(name);
    }
  },
};

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set, get) => ({
      projects: {},
      activeProjectId: null,
      wizardSteps: {},

      getActiveProject: () => {
        const { projects, activeProjectId } = get();
        if (!activeProjectId) return null;
        return projects[activeProjectId] ?? null;
      },

      createProject: (family = "cfd") => {
        const spec = createEmptyProject(family);
        const draft: ProjectDraft = {
          id: spec.identity.id,
          name: spec.identity.name || "Untitled Project",
          family: spec.family,
          softwareProfileId: spec.softwareProfileId,
          updatedAt: spec.identity.updatedAt,
          status: spec.validationState.status,
          spec,
        };
        set((state) => ({
          projects: { ...state.projects, [draft.id]: draft },
          activeProjectId: draft.id,
          wizardSteps: { ...state.wizardSteps, [draft.id]: 1 },
        }));
        return draft.id;
      },

      deleteProject: (id) => {
        set((state) => {
          const newProjects = { ...state.projects };
          delete newProjects[id];
          const newSteps = { ...state.wizardSteps };
          delete newSteps[id];
          return {
            projects: newProjects,
            wizardSteps: newSteps,
            activeProjectId: state.activeProjectId === id ? null : state.activeProjectId,
          };
        });
      },

      setActiveProject: (id) => {
        set({ activeProjectId: id });
      },

      updateProject: (id, updates) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          const updatedSpec = { ...draft.spec, ...updates, identity: { ...draft.spec.identity, updatedAt: now } };
          return {
            projects: {
              ...state.projects,
              [id]: { ...draft, updatedAt: now, spec: updatedSpec },
            },
          };
        });
      },

      updateIdentity: (id, updates) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          const updatedIdentity = { ...draft.spec.identity, ...updates, updatedAt: now };
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                name: updatedIdentity.name || "Untitled Project",
                updatedAt: now,
                spec: { ...draft.spec, identity: updatedIdentity },
              },
            },
          };
        });
      },

      updatePhysics: (id, updates) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                updatedAt: now,
                spec: { ...draft.spec, physics: { ...draft.spec.physics, ...updates } },
              },
            },
          };
        });
      },

      updateMaterials: (id, updates) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                updatedAt: now,
                spec: { ...draft.spec, materials: { ...draft.spec.materials, ...updates } },
              },
            },
          };
        });
      },

      updateBoundaries: (id, boundaries) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                updatedAt: now,
                spec: { ...draft.spec, boundaries },
              },
            },
          };
        });
      },

      updateMeshStrategy: (id, updates) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                updatedAt: now,
                spec: { ...draft.spec, meshStrategy: { ...draft.spec.meshStrategy, ...updates } },
              },
            },
          };
        });
      },

      updateNumerics: (id, updates) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                updatedAt: now,
                spec: { ...draft.spec, numerics: { ...draft.spec.numerics, ...updates } },
              },
            },
          };
        });
      },

      updateOutputs: (id, updates) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                updatedAt: now,
                spec: { ...draft.spec, outputs: { ...draft.spec.outputs, ...updates } },
              },
            },
          };
        });
      },

      updateValidationState: (id, validationState) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                status: validationState.status,
                updatedAt: now,
                spec: { ...draft.spec, validationState },
              },
            },
          };
        });
      },

      setSoftwareProfile: (id, profileId) => {
        set((state) => {
          const draft = state.projects[id];
          if (!draft) return state;
          const now = new Date().toISOString();
          return {
            projects: {
              ...state.projects,
              [id]: {
                ...draft,
                softwareProfileId: profileId,
                updatedAt: now,
                spec: {
                  ...draft.spec,
                  softwareProfileId: profileId,
                  outputs: { ...draft.spec.outputs, functionObjects: [] },
                },
              },
            },
          };
        });
      },

      exportProjectJSON: (id) => {
        const draft = get().projects[id];
        if (!draft) return "{}";
        return JSON.stringify(draft.spec, null, 2);
      },

      importProjectJSON: (json) => {
        try {
          const parsed = parseProjectSpecJSON(json);
          if (!parsed.ok) return { ok: false, error: parsed.error };
          const spec = parsed.spec;
          const newId = generateId();
          spec.identity.id = newId;
          spec.identity.caseId = generateCaseId();
          spec.identity.updatedAt = new Date().toISOString();
          const draft: ProjectDraft = {
            id: newId,
            name: spec.identity.name || "Imported Project",
            family: spec.family,
            softwareProfileId: spec.softwareProfileId,
            updatedAt: spec.identity.updatedAt,
            status: spec.validationState?.status ?? "BLOCKED",
            spec,
          };
          set((state) => ({
            projects: { ...state.projects, [newId]: draft },
            activeProjectId: newId,
            wizardSteps: { ...state.wizardSteps, [newId]: 1 },
          }));
          return { ok: true, id: newId };
        } catch {
          return { ok: false, error: "Could not import this project file" };
        }
      },

      setWizardStep: (projectId, step) => {
        set((state) => ({
          wizardSteps: { ...state.wizardSteps, [projectId]: step },
        }));
      },

      getWizardStep: (projectId) => {
        return get().wizardSteps[projectId] ?? 1;
      },
    }),
    {
      name: "openfoam-gen-projects",
      storage: createJSONStorage(() => idbStorage),
    }
  )
);
