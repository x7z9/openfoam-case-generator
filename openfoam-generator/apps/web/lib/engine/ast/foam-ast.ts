/**
 * OpenFOAM Dictionary AST
 * Typed representation of OpenFOAM C++ dictionary format.
 * Serializer ensures correct braces, semicolons, indentation, dimensions, and ordering.
 * Does NOT claim to fully validate arbitrary OpenFOAM C++ semantics.
 */

import type { SIDimensions } from "@/lib/domain/types";
import { foamDimension, isFiniteNumber } from "@/lib/dimensions/engine";

export type FoamNodeType =
  | "dict"
  | "entry"
  | "word"
  | "string"
  | "integer"
  | "scalar"
  | "boolean"
  | "dimensioned"
  | "dimensions"
  | "vector"
  | "tensor"
  | "list"
  | "subdict"
  | "comment"
  | "include"
  | "includeFunc"
  | "raw";

export interface FoamNode {
  type: FoamNodeType;
  key?: string;
}

export interface FoamDict extends FoamNode {
  type: "dict";
  key?: string;
  entries: FoamNode[];
}

export interface FoamComment extends FoamNode {
  type: "comment";
  text: string;
  style: "line" | "block";
}

export interface FoamWord extends FoamNode {
  type: "word";
  key: string;
  value: string;
}

export interface FoamString extends FoamNode {
  type: "string";
  key: string;
  value: string;
}

export interface FoamInteger extends FoamNode {
  type: "integer";
  key: string;
  value: number;
}

export interface FoamScalar extends FoamNode {
  type: "scalar";
  key: string;
  value: number;
}

export interface FoamBoolean extends FoamNode {
  type: "boolean";
  key: string;
  value: boolean;
}

export interface FoamDimensioned extends FoamNode {
  type: "dimensioned";
  key: string;
  dimension: SIDimensions;
  value: number | number[]; // scalar or vector
  name?: string; // optional name inside dimensionedScalar (rarely needed)
}

/** Field-file `dimensions` entry: `[ M L T K mol A cd ]` with no value. */
export interface FoamDimensions extends FoamNode {
  type: "dimensions";
  key: string;
  dimension: SIDimensions;
}

export interface FoamVector extends FoamNode {
  type: "vector";
  key: string;
  value: [number, number, number];
}

export interface FoamTensor extends FoamNode {
  type: "tensor";
  key: string;
  value: number[]; // 9 elements row-major
}

export interface FoamList extends FoamNode {
  type: "list";
  key: string;
  items: (string | number | FoamDict | FoamVector)[];
}

export interface FoamSubDict extends FoamNode {
  type: "subdict";
  key: string;
  entries: FoamNode[];
}

export interface FoamInclude extends FoamNode {
  type: "include";
  path: string;
}

export interface FoamIncludeFunc extends FoamNode {
  type: "includeFunc";
  funcName: string;
}

export interface FoamRaw extends FoamNode {
  type: "raw";
  content: string;
}

/** FoamFile header metadata */
export interface FoamFileHeader {
  version?: string;
  format?: "ascii" | "binary";
  cls: string;    // "class" field
  object: string; // filename
  location?: string;
  note?: string;
}

/** Complete OpenFOAM dictionary with FoamFile header */
export interface FoamFile {
  header: FoamFileHeader;
  entries: FoamNode[];
  generatorNote?: string;
}

// ─── SANITIZATION (injection defence) ────────────────────────────────────────
// OpenFOAM words cannot contain whitespace, ; { } or newlines (the injection
// vectors). Keys may contain ( ) , / for entries like div(phi,U) and grad(p);
// values may additionally use quotes and colons, e.g. ("libutilityFunctionObjects.so").

const FOAM_KEY_RE = /^[A-Za-z_][A-Za-z0-9_(),./-]*$/;
const FOAM_WORD_RE = /^[A-Za-z0-9_.,()/"$:+-]+$/;

export function assertFoamKey(key: string): void {
  if (!FOAM_KEY_RE.test(key)) throw new Error(`Invalid OpenFOAM key: ${JSON.stringify(key)}`);
}

export function assertFoamWord(value: string): void {
  if (!FOAM_WORD_RE.test(value)) throw new Error(`Invalid OpenFOAM word value: ${JSON.stringify(value)}`);
}

export function sanitizeFoamString(value: string): string {
  // Strip characters that would break out of a quoted OpenFOAM string.
  return value.replace(/["\\\n\r]/g, "");
}

export function sanitizeFoamComment(value: string): string {
  return value.replace(/[\n\r]/g, " ").replace(/\*\//g, "* /");
}

export function assertFiniteNumber(value: number, label: string): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Non-finite number for ${label}: ${String(value)}`);
  }
}

function formatNumber(value: number): string {
  assertFiniteNumber(value, "number");
  return Number.isInteger(value) ? `${value}` : value.toPrecision(8).replace(/\.?0+$/, "");
}

// ─── BUILDER HELPERS ─────────────────────────────────────────────────────────

export const foam = {
  word: (key: string, value: string): FoamWord => {
    assertFoamKey(key);
    // Allow compound values like "uniform (1 0 0)" and "(sampling)" — validate tokens.
    for (const token of value.split(/\s+/).filter(Boolean)) {
      if (!FOAM_WORD_RE.test(token)) throw new Error(`Invalid OpenFOAM word value: ${JSON.stringify(value)}`);
    }
    return { type: "word", key, value };
  },
  string: (key: string, value: string): FoamString => {
    assertFoamKey(key);
    return { type: "string", key, value: sanitizeFoamString(value) };
  },
  integer: (key: string, value: number): FoamInteger => {
    assertFoamKey(key);
    assertFiniteNumber(value, key);
    return { type: "integer", key, value: Math.trunc(value) };
  },
  scalar: (key: string, value: number): FoamScalar => {
    assertFoamKey(key);
    assertFiniteNumber(value, key);
    return { type: "scalar", key, value };
  },
  boolean: (key: string, value: boolean): FoamBoolean => {
    assertFoamKey(key);
    return { type: "boolean", key, value };
  },
  vector: (key: string, value: [number, number, number]): FoamVector => {
    assertFoamKey(key);
    value.forEach((v, i) => assertFiniteNumber(v, `${key}[${i}]`));
    return { type: "vector", key, value };
  },
  dimensioned: (key: string, dimension: SIDimensions, value: number | number[]): FoamDimensioned => {
    assertFoamKey(key);
    if (Array.isArray(value)) value.forEach((v, i) => assertFiniteNumber(v, `${key}[${i}]`));
    else assertFiniteNumber(value, key);
    return { type: "dimensioned", key, dimension, value };
  },
  dimensions: (key: string, dimension: SIDimensions): FoamDimensions => {
    assertFoamKey(key);
    if (!Array.isArray(dimension) || dimension.length !== 7 || !dimension.every((d) => isFiniteNumber(d))) {
      throw new Error(`Invalid dimension set for '${key}'`);
    }
    return { type: "dimensions", key, dimension };
  },
  subdict: (key: string, entries: FoamNode[]): FoamSubDict => {
    assertFoamKey(key);
    return { type: "subdict", key, entries };
  },
  list: (key: string, items: (string | number | FoamDict | FoamVector)[]): FoamList => {
    assertFoamKey(key);
    for (const item of items) {
      if (typeof item === "string" && !FOAM_WORD_RE.test(item)) throw new Error(`Invalid OpenFOAM list item: ${JSON.stringify(item)}`);
      if (typeof item === "number") assertFiniteNumber(item, key);
    }
    return { type: "list", key, items };
  },
  comment: (text: string, style: "line" | "block" = "line"): FoamComment => ({
    type: "comment", text: sanitizeFoamComment(text), style,
  }),
  include: (path: string): FoamInclude => {
    if (/["\\\n\r]/.test(path)) throw new Error(`Invalid include path: ${JSON.stringify(path)}`);
    return { type: "include", path };
  },
  includeFunc: (funcName: string): FoamIncludeFunc => {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(funcName)) throw new Error(`Invalid function object name: ${JSON.stringify(funcName)}`);
    return { type: "includeFunc", funcName };
  },
  raw: (content: string): FoamRaw => ({ type: "raw", content }),
};

// ─── SERIALIZER ───────────────────────────────────────────────────────────────

function indent(level: number): string {
  return "    ".repeat(level);
}

function serializeValue(node: FoamNode, level: number): string {
  const ind = indent(level);

  switch (node.type) {
    case "comment": {
      const n = node as FoamComment;
      const text = sanitizeFoamComment(n.text);
      if (n.style === "line") return `${ind}// ${text}`;
      return `${ind}/* ${text} */`;
    }

    case "word": {
      const n = node as FoamWord;
      assertFoamKey(n.key);
      for (const token of n.value.split(/\s+/).filter(Boolean)) {
        if (!FOAM_WORD_RE.test(token)) throw new Error(`Invalid OpenFOAM word value: ${JSON.stringify(n.value)}`);
      }
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}${n.value};`;
    }

    case "string": {
      const n = node as FoamString;
      assertFoamKey(n.key);
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}"${sanitizeFoamString(n.value)}";`;
    }

    case "integer": {
      const n = node as FoamInteger;
      assertFoamKey(n.key);
      assertFiniteNumber(n.value, n.key);
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}${Math.trunc(n.value)};`;
    }

    case "scalar": {
      const n = node as FoamScalar;
      assertFoamKey(n.key);
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}${formatNumber(n.value)};`;
    }

    case "boolean": {
      const n = node as FoamBoolean;
      assertFoamKey(n.key);
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}${n.value ? "true" : "false"};`;
    }

    case "vector": {
      const n = node as FoamVector;
      assertFoamKey(n.key);
      const vals = n.value.map((v) => formatNumber(v)).join(" ");
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}( ${vals} );`;
    }

    case "dimensioned": {
      const n = node as FoamDimensioned;
      assertFoamKey(n.key);
      const dimStr = foamDimension(n.dimension);
      let valStr: string;
      if (Array.isArray(n.value)) {
        valStr = `( ${n.value.map((v) => formatNumber(v)).join(" ")} )`;
      } else {
        valStr = formatNumber(n.value);
      }
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}${dimStr} ${valStr};`;
    }

    case "dimensions": {
      const n = node as FoamDimensions;
      assertFoamKey(n.key);
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}${foamDimension(n.dimension)};`;
    }

    case "tensor": {
      const n = node as FoamTensor;
      assertFoamKey(n.key);
      const vals = n.value.map((v) => formatNumber(v)).join(" ");
      return `${ind}${n.key}${" ".repeat(Math.max(1, 32 - n.key.length))}( ${vals} );`;
    }

    case "list": {
      const n = node as FoamList;
      assertFoamKey(n.key);
      const itemsStr = n.items.map((item) => {
        if (typeof item === "string") {
          if (!FOAM_WORD_RE.test(item)) throw new Error(`Invalid OpenFOAM list item: ${JSON.stringify(item)}`);
          return `    ${ind}${item}`;
        }
        if (typeof item === "number") return `    ${ind}${formatNumber(item)}`;
        const vec = (item as FoamVector).value;
        if (!Array.isArray(vec)) throw new Error("Invalid OpenFOAM list vector item");
        return `    ${ind}(${vec.map((v) => formatNumber(v)).join(" ")})`;
      }).join("\n");
      return `${ind}${n.key}\n${ind}(\n${itemsStr}\n${ind});`;
    }

    case "subdict": {
      const n = node as FoamSubDict;
      assertFoamKey(n.key);
      const body = n.entries.map((e) => serializeValue(e, level + 1)).join("\n");
      return `${ind}${n.key}\n${ind}{\n${body}\n${ind}}`;
    }

    case "include": {
      const n = node as FoamInclude;
      if (/["\\\n\r]/.test(n.path)) throw new Error(`Invalid include path: ${JSON.stringify(n.path)}`);
      return `${ind}#include "${n.path}"`;
    }

    case "includeFunc": {
      const n = node as FoamIncludeFunc;
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(n.funcName)) throw new Error(`Invalid function object name: ${JSON.stringify(n.funcName)}`);
      return `${ind}#includeFunc ${n.funcName}`;
    }

    case "raw": {
      return (node as FoamRaw).content;
    }

    default:
      return `${ind}// UNKNOWN NODE TYPE: ${node.type}`;
  }
}

function serializeFoamFile(header: FoamFileHeader): string {
  for (const token of [header.cls, header.object, header.version ?? "2.0", header.format ?? "ascii"]) {
    if (!FOAM_WORD_RE.test(token)) throw new Error(`Invalid FoamFile header token: ${JSON.stringify(token)}`);
  }
  const lines = [
    `FoamFile`,
    `{`,
    `    version     ${header.version ?? "2.0"};`,
    `    format      ${header.format ?? "ascii"};`,
    `    class       ${header.cls};`,
  ];
  if (header.location) lines.push(`    location    "${sanitizeFoamString(header.location)}";`);
  lines.push(`    object      ${header.object};`);
  if (header.note) lines.push(`    // ${sanitizeFoamComment(header.note)}`);
  lines.push(`}`);
  return lines.join("\n");
}

/**
 * Serialize a complete FoamFile to string.
 */
export function serializeFoam(file: FoamFile): string {
  const header = [
    `/*--------------------------------*- C++ -*----------------------------------*\\`,
    `  =========                 |`,
    `  \\\\      /  F ield         | OpenFOAM: Generated by OpenFOAM Research Project Generator`,
    `   \\\\    /   O peration     | ${sanitizeFoamComment(file.generatorNote ?? "")}`,
    `    \\\\  /    A nd           | WARNING: This file was generated. Review before use.`,
    `     \\\\/     M anipulation  |`,
    `\\*---------------------------------------------------------------------------*/`,
    serializeFoamFile(file.header),
    `// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~`,
  ].join("\n");
  
  const body = file.entries.map((e) => serializeValue(e, 0)).join("\n");
  
  return `${header}\n${body}\n\n// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~\n// End`;
}

/**
 * Safe merge of function objects into an existing controlDict FoamFile.
 * Never overwrites existing entries. Never duplicates function-object names.
 * Returns the merged file and a list of changes.
 */
export function mergeFunctionObjects(
  baseFile: FoamFile,
  newFunctionObjects: Record<string, FoamSubDict>
): { merged: FoamFile; changes: string[]; conflicts: string[] } {
  const changes: string[] = [];
  const conflicts: string[] = [];
  
  // Find existing functions subdict
  let functionsEntry = baseFile.entries.find(
    (e) => e.type === "subdict" && (e as FoamSubDict).key === "functions"
  ) as FoamSubDict | undefined;
  
  if (!functionsEntry) {
    functionsEntry = { type: "subdict", key: "functions", entries: [] };
    baseFile.entries.push(functionsEntry);
    changes.push("Added functions sub-dictionary to controlDict");
  }
  
  for (const [name, obj] of Object.entries(newFunctionObjects)) {
    const existing = functionsEntry.entries.find(
      (e) => e.type === "subdict" && (e as FoamSubDict).key === name
    );
    if (existing) {
      conflicts.push(`Function object '${name}' already exists — skipped`);
      continue;
    }
    functionsEntry.entries.push(obj);
    changes.push(`Added function object: ${name}`);
  }
  
  return { merged: baseFile, changes, conflicts };
}
