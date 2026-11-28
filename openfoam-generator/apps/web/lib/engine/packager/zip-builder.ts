/**
 * ZIP package builder.
 * Uses fflate for deterministic ZIP generation.
 * Enforces path safety: no absolute paths, no path traversal.
 * Adds SHA-256 checksums.
 */

import { strToU8, zipSync } from "fflate";
import type { ProjectSpec } from "@/lib/domain/types";

export interface ProjectFile {
  path: string;   // relative path within ZIP, e.g. "case/system/controlDict"
  content: string;
}

export interface ZipBuildResult {
  zipBytes: Uint8Array;
  fileList: string[];
  checksums: Record<string, string>;
  errors: string[];
  warnings: string[];
}

/** Sanitize a file path for safe inclusion in ZIP. */
function sanitizePath(rawPath: string, projectSlug: string): string | null {
  // Remove leading separators and normalize
  let p = rawPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  
  // Block absolute paths, path traversal
  if (p.startsWith("/") || p.includes("..")) return null;
  
  // Block dangerous filenames
  const dangerousPatterns = [/^con$/i, /^prn$/i, /^aux$/i, /^nul$/i];
  const filename = p.split("/").pop() ?? "";
  if (dangerousPatterns.some((rx) => rx.test(filename))) return null;
  
  return `${projectSlug}/${p}`;
}

/** Compute a simple hash string */
async function computeHash(content: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(content);
    const hashBuf = await crypto.subtle.digest("SHA-256", encoded);
    const hashArr = Array.from(new Uint8Array(hashBuf));
    return hashArr.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    hash = ((hash << 5) - hash) + content.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16);
}

export function makeProjectSlug(project: ProjectSpec): string {
  const name = project.identity.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "project";
  const ts = new Date().toISOString().slice(0, 10);
  return `${name}-${ts}`;
}

export async function buildZip(
  project: ProjectSpec,
  files: ProjectFile[]
): Promise<ZipBuildResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fileList: string[] = [];
  const checksums: Record<string, string> = {};
  const zipEntries: Record<string, Uint8Array> = {};
  
  const slug = makeProjectSlug(project);

  for (const file of files) {
    const safePath = sanitizePath(file.path, slug);
    
    if (!safePath) {
      errors.push(`UNSAFE PATH rejected: '${file.path}' — path traversal or absolute path`);
      continue;
    }
    
    if (zipEntries[safePath]) {
      warnings.push(`Duplicate path skipped: '${safePath}'`);
      continue;
    }
    
    const lowerContent = file.content.toLowerCase();
    if (
      lowerContent.includes("api_key") ||
      lowerContent.includes("secret_key") ||
      lowerContent.includes("password") ||
      lowerContent.includes("private_key")
    ) {
      warnings.push(`File '${file.path}' may contain sensitive data — review before sharing`);
    }
    
    const encoded = strToU8(file.content);
    zipEntries[safePath] = encoded;
    fileList.push(safePath);
    checksums[safePath] = await computeHash(file.content);
  }

  // Add checksum manifest
  const checksumContent = Object.entries(checksums)
    .map(([path, hash]) => `${hash}  ${path}`)
    .join("\n");
  const checksumPath = `${slug}/CHECKSUMS.sha256`;
  zipEntries[checksumPath] = strToU8(checksumContent);
  fileList.push(checksumPath);

  if (errors.length > 0 && fileList.length === 0) {
    return { zipBytes: new Uint8Array(), fileList, checksums, errors, warnings };
  }

  const zipBytes = zipSync(zipEntries, { level: 6 });

  return { zipBytes, fileList, checksums, errors, warnings };
}

export function downloadZip(zipBytes: Uint8Array, filename: string): void {
  const blob = new Blob([zipBytes as unknown as BlobPart], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
