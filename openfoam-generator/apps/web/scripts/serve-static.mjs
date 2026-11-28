#!/usr/bin/env node
/**
 * Serve the static export the way GitHub Pages does, for local verification.
 *
 *   node scripts/serve-static.mjs [outDir] [port] [basePath]
 *
 * Directory requests resolve to index.html, unknown paths answer with 404.html, and
 * requests are expected under the basePath prefix (stripped before lookup).
 */
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";

const outDir = resolve(process.argv[2] ?? "out");
const port = Number(process.argv[3] ?? 3300);
const basePath = (process.argv[4] ?? "").replace(/\/$/, "");

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  let path = decodeURIComponent(url.pathname);
  if (basePath && path.startsWith(basePath)) path = path.slice(basePath.length) || "/";
  else if (basePath && path !== "/") path = path; // let it 404 below

  let file = join(outDir, normalize(path).replace(/^(\.\.[/\\])+/, ""));
  try {
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;
    if (!existsSync(file)) throw new Error("missing");
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  } catch {
    const notFound = join(outDir, "404.html");
    res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    res.end(existsSync(notFound) ? readFileSync(notFound) : "Not found");
  }
}).listen(port, "0.0.0.0", () => {
  console.log(`static export on http://0.0.0.0:${port}${basePath || "/"}`);
});
