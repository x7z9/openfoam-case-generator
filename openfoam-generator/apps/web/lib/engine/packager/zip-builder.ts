/**
 * ZIP package builder.
 * Uses fflate for deterministic ZIP generation.
 * Enforces path safety: no absolute paths, no path traversal, no control chars.
 * Adds SHA-256 checksums.
 */

import { strToU8, zipSync } from "fflate";
import type { ZipAttributes } from "fflate";
import type { ProjectSpec } from "@/lib/domain/types";
import { MAX_ZIP_SIZE } from "@/lib/domain/constants";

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

const MAX_FILES = 500;
const MAX_PATH_LENGTH = 255;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/** Sanitize a file path for safe inclusion in ZIP. Returns null if unsafe. */
function sanitizePath(rawPath: string, projectSlug: string): string | null {
  if (typeof rawPath !== "string") return null;
  // Reject null bytes and control characters outright (no truncation tricks).
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) return null;

  let p = rawPath.replace(/\\/g, "/").trim();
  if (p.length === 0 || p === "." || p === "./") return null;
  if (p.length > MAX_PATH_LENGTH) return null;

  // Reject absolute paths: leading /, Windows drive (C:/, C:\), UNC (//).
  if (p.startsWith("/") || /^[A-Za-z]:/.test(p)) return null;

  // Reject empty segments (//), trailing slash (directory entry), . and .. segments.
  const segments = p.split("/");
  if (segments.some((s) => s === "" || s === "." || s === "..")) return null;

  // Reject Windows reserved device names in any segment (including CON.txt).
  for (const seg of segments) {
    if (WINDOWS_RESERVED.test(seg)) return null;
  }

  return `${projectSlug}/${p}`;
}

/** Compute SHA-256 hex. Falls back to a non-cryptographic hash only outside secure contexts. */
async function computeHash(content: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(content);
    const hashBuf = await crypto.subtle.digest("SHA-256", encoded);
    const hashArr = Array.from(new Uint8Array(hashBuf));
    return hashArr.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  // shortcut: weak fallback for non-secure contexts (http://localhost); upgrade to a bundled SHA-256 if checksums must be trusted there.
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    hash = ((hash << 5) - hash) + content.charCodeAt(i);
    hash |= 0;
  }
  return `weak-${Math.abs(hash).toString(16)}`;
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

export async function buildZip(project: ProjectSpec, files: ProjectFile[]): Promise<ZipBuildResult> {
  return buildZipWithSlug(makeProjectSlug(project), files);
}

/** Same packing rules, with the caller supplying the folder name. */
export async function buildZipWithSlug(slug: string, files: ProjectFile[]): Promise<ZipBuildResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fileList: string[] = [];
  const checksums: Record<string, string> = {};
  const zipEntries: Record<string, Uint8Array | [Uint8Array, ZipAttributes]> = {};

  if (files.length > MAX_FILES) {
    errors.push(`Too many files (${files.length} > ${MAX_FILES})`);
    return { zipBytes: new Uint8Array(), fileList, checksums, errors, warnings };
  }

  let totalBytes = 0;
  for (const file of files) {
    totalBytes += file.content.length;
    if (totalBytes > MAX_ZIP_SIZE) {
      errors.push(`Total content exceeds ${MAX_ZIP_SIZE} bytes`);
      return { zipBytes: new Uint8Array(), fileList, checksums, errors, warnings };
    }
  }

  // Validate + encode first, hash in parallel.
  const prepared: Array<{ file: ProjectFile; safePath: string; encoded: Uint8Array }> = [];
  for (const file of files) {
    const safePath = sanitizePath(file.path, slug);

    if (!safePath) {
      errors.push(`UNSAFE PATH rejected: '${file.path}' — path traversal or absolute path`);
      continue;
    }

    if (zipEntries[safePath] || prepared.some((p) => p.safePath === safePath)) {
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

    prepared.push({ file, safePath, encoded: strToU8(file.content) });
  }

  const hashes = await Promise.all(prepared.map((p) => computeHash(p.file.content)));
  prepared.forEach((p, i) => {
    const executable = /\/(Allrun|Allclean|run\.[A-Za-z0-9]+|setup\.sh)$/.test(p.safePath);
    zipEntries[p.safePath] = executable
      ? [p.encoded, { os: 3, attrs: (0o100755 << 16) >>> 0 }]
      : [p.encoded, { os: 3, attrs: (0o100644 << 16) >>> 0 }];
    fileList.push(p.safePath);
    checksums[p.safePath] = hashes[i];
  });

  // Add checksum manifest (sorted for determinism). Paths are relative to the
  // project root so `sha256sum -c CHECKSUMS.sha256` works from inside the extracted folder.
  const prefix = `${slug}/`;
  const checksumContent = Object.entries(checksums)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, hash]) => `${hash}  ${path.startsWith(prefix) ? path.slice(prefix.length) : path}`)
    .join("\n");
  const checksumPath = `${slug}/CHECKSUMS.sha256`;
  zipEntries[checksumPath] = [strToU8(checksumContent), { os: 3, attrs: (0o100644 << 16) >>> 0 }];
  fileList.push(checksumPath);

  if (errors.length > 0 && fileList.length <= 1) {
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
