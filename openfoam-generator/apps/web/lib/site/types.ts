export type P = Record<string, number>;

export interface Param {
  key: string;
  label: string;
  unit?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  int?: boolean;
  hint?: string;
  group?: string;
}

export interface CaseFile {
  path: string;
  content: string;
  lang?: "foam" | "bash" | "python" | "text" | "geo";
}

export interface Step {
  title: string;
  text: string;
  cmd?: string;
}

export interface Derived {
  label: string;
  value: string;
  note?: string;
  warn?: boolean;
}

export interface Project {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  category: string;
  level: "Intermediate" | "Advanced" | "PhD";
  solver: string;
  hours: string;
  cells: string;
  industry: string;
  summary: string;
  objectives: string[];
  physics: string[];
  equations: { label: string; tex: string }[];
  params: Param[];
  derived: (p: P) => Derived[];
  files: (p: P) => CaseFile[];
  geometry: {
    description: string;
    model: string[];
    notes: string[];
    extensions: string[];
    external?: { label: string; url: string }[];
  };
  steps: Step[];
  post: Step[];
  validation: { metric: string; target: string; source: string }[];
  pitfalls: string[];
  refs: string[];
}

export interface Reference {
  id: string;
  authors: string;
  year: number;
  title: string;
  venue: string;
  doi?: string;
  url?: string;
  tag: string;
}

export interface Lesson {
  title: string;
  body?: string[];
  bullets?: string[];
  math?: { label?: string; tex: string }[];
  code?: { title: string; lang?: string; text: string };
  note?: string;
}

export interface Module {
  id: string;
  n: number;
  title: string;
  level: "Intermediate" | "Advanced" | "PhD";
  hours: number;
  blurb: string;
  outcomes: string[];
  lessons: Lesson[];
  exercises: string[];
  projects: string[];
  refs: string[];
}
