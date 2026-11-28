#!/usr/bin/env node
/**
 * Static-site bot for the GitHub Pages export.
 *
 * GitHub Pages is not Next.js: it serves files, resolves /section/ to
 * /section/index.html, answers unknown paths with 404.html, and knows nothing about
 * basePath. This probe checks the exported tree the way Pages will serve it:
 *
 *   1. start a Pages-like file server on the export directory, mounted at the repo path
 *   2. crawl every page, follow every same-origin href/src, and fail on anything that
 *      does not resolve (the classic Pages failure: assets requested from /_next/…)
 *   3. assert no absolute path escaped the basePath, and that the 404 page is served
 *
 * Usage: node scripts/static-probe.mjs [outDir] [basePath]
 */
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";

const outDir = resolve(process.argv[2] ?? "out");
const basePath = (process.argv[3] ?? process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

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

function serve(port) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    let path = decodeURIComponent(url.pathname);
    if (basePath && path.startsWith(basePath)) path = path.slice(basePath.length) || "/";
    else if (basePath && path !== "/") {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("outside basePath");
      return;
    }
    let file = join(outDir, normalize(path).replace(/^(\.\.[/\\])+/, ""));
    try {
      if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
      if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;
      if (!existsSync(file)) throw new Error("missing");
      const body = readFileSync(file);
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      // GitHub Pages answers 404 with 404.html
      const notFound = join(outDir, "404.html");
      const body = existsSync(notFound) ? readFileSync(notFound) : Buffer.from("not found");
      res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
      res.end(body);
    }
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });

const pages = [
  "/",
  "/curriculum/",
  "/projects/",
  "/generator/",
  "/tools/",
  "/handbook/",
  "/calculators/",
  "/references/",
  "/studio/",
  "/studio/new/",
  "/templates/",
  "/docs/",
  "/settings/",
  "/curriculum/m1-governing-equations/",
  "/projects/cavity/",
];

const origin = (port) => `http://127.0.0.1:${port}${basePath}`;

async function main() {
  for (const required of ["index.html", "404.html", ".nojekyll", "_next", "robots.txt", "sitemap.xml"]) {
    check(`export contains ${required}`, existsSync(join(outDir, required)));
  }

  const server = await serve(3210);
  const base = origin(3210);

  const assets = new Set();
  for (const page of pages) {
    const response = await fetch(`${base}${page}`);
    const body = await response.text();
    check(`page ${page} → 200`, response.status === 200, String(response.status));

    // Every absolute reference must live under the basePath, and must resolve.
    for (const match of body.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const ref = match[1];
      if (!ref.startsWith("/")) continue; // anchors, relative
      if (!basePath || ref.startsWith(`${basePath}/`)) {
        assets.add(ref);
      } else {
        check(`page ${page} reference escapes basePath: ${ref}`, false);
      }
    }
    check(`page ${page} is not the 404 page`, !body.includes("__NEXT_ERROR_PAGE_404__") && response.status === 200);
  }

  for (const asset of [...assets].sort()) {
    const response = await fetch(`http://127.0.0.1:3210${asset}`);
    const type = response.headers.get("content-type") ?? "";
    check(`asset ${asset.slice(0, 90)} resolves`, response.status === 200, `${response.status} ${type}`);
    if (asset.endsWith(".css")) {
      const css = await response.text();
      check("stylesheet carries the course palette", /#0b5d63|--color-accent|accent/.test(css));
    }
  }

  const missing = await fetch(`${base}/no-such-page/`);
  check("unknown path answers 404", missing.status === 404, String(missing.status));
  check("404 uses the exported page", (await missing.text()).length > 500);

  const outside = await fetch(`http://127.0.0.1:3210/_next/static/chunks/`);
  check("requests outside basePath are not served", outside.status === 404, String(outside.status));

  const generator = await (await fetch(`${base}/generator/`)).text();
  check("generator SSRs its controls", /Distribution profile/i.test(generator));
  check("generator references its own chunks under basePath", generator.includes(`${basePath}/_next/`));
  check("manifest and icons are basePath-aware", generator.includes(`${basePath}/icons/`) || generator.includes(`${basePath}/manifest.webmanifest`));

  const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
  check("sitemap uses the published origin", sitemap.includes(basePath || "http"));
  check("sitemap lists the generator", sitemap.includes("/generator"));

  const api = await fetch(`${base}/api/generate`, { method: "POST" });
  check("API is absent on a static host (browser fallback expected)", api.status === 404, String(api.status));

  server.close();

  for (const { name, ok, detail } of results) {
    if (!ok) console.log(`FAIL  ${name}${detail ? `  (${detail})` : ""}`);
  }
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} static checks passed for basePath "${basePath || "/"}"`);
  if (passed !== results.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error("static probe crashed:", error);
  process.exitCode = 1;
});
