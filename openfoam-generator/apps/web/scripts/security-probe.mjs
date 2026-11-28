#!/usr/bin/env node
/**
 * Live attack bot for the running site.
 *
 * Usage: node scripts/security-probe.mjs [baseUrl]
 *
 * This is not a scanner: it is the adversarial checklist for *this* app, executed
 * against a real HTTP server so header, method and body handling are exercised the
 * way an attacker would exercise them. The in-process equivalents live in
 * tests/unit/api-generate.test.ts and tests/unit/attack.test.ts.
 */
import { unzipSync, strFromU8 } from "fflate";

const BASE = process.argv[2] ?? "http://127.0.0.1:3200";
const results = [];
let failures = 0;

function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  if (!ok) failures += 1;
}

const spec = {
  name: "Probe case",
  profile: "esi-2312",
  geometry: "lid-driven-cavity",
  L: 0.1,
  cells: 40,
  U: 1,
  nu: 1e-4,
  deltaT: 0.002,
  endTime: 5,
  writeInterval: 100,
  residuals: true,
  probes: true,
  python: true,
  parallel: false,
  nCores: 4,
};

const json = (body, headers = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 250)}`, ...headers },
  body: typeof body === "string" ? body : JSON.stringify(body),
});

async function main() {
  /* ---------------------------------------------------------------- headers */
  const home = await fetch(`${BASE}/`);
  const html = await home.text();
  const csp = home.headers.get("content-security-policy") ?? "";
  check("no X-Powered-By", !home.headers.get("x-powered-by"));
  check("nosniff", home.headers.get("x-content-type-options") === "nosniff");
  check("frame-ancestors locked", /frame-ancestors/.test(csp));
  check("CSP has no wildcard source", !/(^|[;\s])\*([;\s]|$)/.test(csp));
  check("CSP has no unsafe-eval in production", !csp.includes("unsafe-eval"), csp.slice(0, 120));
  check("object-src none", csp.includes("object-src 'none'"));
  check("referrer policy set", !!home.headers.get("referrer-policy"));
  check("permissions policy set", !!home.headers.get("permissions-policy"));

  /* ------------------------------------------------------------ route sweep */
  const pages = [
    "/",
    "/curriculum",
    "/curriculum/m1-governing-equations",
    "/projects",
    "/generator",
    "/tools",
    "/handbook",
    "/calculators",
    "/references",
    "/studio",
    "/studio/new",
    "/templates",
    "/docs",
    "/settings",
  ];
  for (const path of pages) {
    const res = await fetch(`${BASE}${path}`);
    const body = await res.text();
    check(`page ${path} → 200`, res.status === 200, String(res.status));
    check(`page ${path} has no stack trace`, !/at .*\(.*\.js:\d+:\d+\)/.test(body));
    check(`page ${path} exposes no env`, !/process\.env|NEXT_PUBLIC_|VERCEL_/.test(body));
  }

  check("unknown route → 404", (await fetch(`${BASE}/definitely-not-a-page`)).status === 404);
  check("unknown project → 404", (await fetch(`${BASE}/projects/not-a-project`)).status === 404);
  check("unknown module → 404", (await fetch(`${BASE}/curriculum/not-a-module`)).status === 404);

  /* ------------------------------------------------------- path traversal */
  const traversal = [
    "/../../../../etc/passwd",
    "/%2e%2e/%2e%2e/%2e%2e/etc/passwd",
    "/..%2f..%2fpackage.json",
    "/_next/../../package.json",
    "/api/../api/generate",
  ];
  for (const path of traversal) {
    const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
    const body = res.status === 200 ? await res.text() : "";
    check(`traversal ${path} blocked`, !/root:x:|"dependencies"\s*:/.test(body), `status ${res.status}`);
  }

  /* ---------------------------------------------------------- method abuse */
  for (const method of ["GET", "PUT", "DELETE", "PATCH"]) {
    const res = await fetch(`${BASE}/api/generate`, { method });
    check(`${method} /api/generate → 405`, res.status === 405, String(res.status));
    check(`${method} advertises Allow`, (res.headers.get("allow") ?? "").includes("POST"));
  }
  const postToStatic = await fetch(`${BASE}/generator`, { method: "POST" });
  check("POST to a static page is refused", postToStatic.status === 405 || postToStatic.status === 404, String(postToStatic.status));

  /* ----------------------------------------------------------- body abuse */
  const wrongType = await fetch(`${BASE}/api/generate`, json(spec, { "content-type": "text/plain" }));
  check("non-JSON content type → 415", wrongType.status === 415, String(wrongType.status));

  const malformed = await fetch(`${BASE}/api/generate`, json('{"name":'));
  check("malformed JSON → 400", malformed.status === 400, String(malformed.status));

  const unknownField = await fetch(`${BASE}/api/generate`, json({ ...spec, admin: true }));
  check("unknown field → 400", unknownField.status === 400, String(unknownField.status));

  const polluted = await fetch(
    `${BASE}/api/generate`,
    json(JSON.stringify(spec).replace(/}$/, ',"__proto__":{"polluted":true}}')),
  );
  check("__proto__ payload → 400", polluted.status === 400, String(polluted.status));

  for (const [label, patch] of [
    ["negative length", { L: -1 }],
    ["zero viscosity", { nu: 0 }],
    ["nan cells", { cells: "NaN" }],
    ["huge cells", { cells: 1e6 }],
    ["bad profile", { profile: "esi-9999" }],
  ]) {
    const res = await fetch(`${BASE}/api/generate`, json({ ...spec, ...patch }));
    check(`${label} → 400/422`, res.status === 400 || res.status === 422, String(res.status));
  }

  const huge = await fetch(`${BASE}/api/generate`, json({ ...spec, name: "A".repeat(200_000) }));
  check("oversized body → 413", huge.status === 413, String(huge.status));

  /* ------------------------------------------------------------ real export */
  const ok = await fetch(`${BASE}/api/generate`, json(spec));
  check("valid spec → 200", ok.status === 200, String(ok.status));
  check("export is a zip", ok.headers.get("content-type") === "application/zip");
  check("export is not cached", ok.headers.get("cache-control") === "no-store");
  check("export sets no cookies", !ok.headers.get("set-cookie"));
  const disposition = ok.headers.get("content-disposition") ?? "";
  check("filename is sanitized", /^attachment; filename="[a-z0-9-]+\.zip"$/.test(disposition), disposition);

  const files = unzipSync(new Uint8Array(await ok.arrayBuffer()));
  const paths = Object.keys(files);
  const folder = paths[0]?.split("/")[0];
  check("archive has one folder", paths.every((p) => p.split("/")[0] === folder), folder);
  check("archive has no traversal paths", paths.every((p) => !p.includes("..") && !p.startsWith("/")));
  check("archive carries a checksum manifest", paths.includes(`${folder}/CHECKSUMS.sha256`));
  check("archive carries Allrun", paths.includes(`${folder}/Allrun`));
  const sums = strFromU8(files[`${folder}/CHECKSUMS.sha256`]).trim().split("\n");
  check("manifest covers every file", sums.length === paths.length - 1, `${sums.length}/${paths.length - 1}`);
  check("manifest digests are sha256", sums.every((line) => /^[0-9a-f]{64}  \S/.test(line)));

  /* --------------------------------------------------------- hostname abuse */
  const injected = await fetch(`${BASE}/api/generate`, json({ ...spec, name: 'x\r\nX-Injected: yes"\n../etc' }));
  const injectedDisposition = injected.headers.get("content-disposition") ?? "";
  check("header injection through the name is impossible", !injected.headers.get("x-injected"));
  check("filename has no control characters", !/[\r\n]/.test(injectedDisposition), injectedDisposition);
  if (injected.status === 200) {
    const evil = unzipSync(new Uint8Array(await injected.arrayBuffer()));
    check("injected archive stays inside its folder", Object.keys(evil).every((p) => p.split("/")[0] === folder || p.split("/")[0].startsWith("x-x-injected")));
  }

  /* ------------------------------------------------- resource exhaustion */
  // Chunked body with no content-length: the handler must cap the stream itself.
  // A server that answers 413, or closes the connection outright, is behaving.
  const chunked = await fetch(`${BASE}/api/generate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        for (let i = 0; i < 64; i += 1) controller.enqueue(new TextEncoder().encode("A".repeat(4096)));
        controller.close();
      },
    }),
    duplex: "half",
  }).then(
    (res) => res.status,
    (error) => `closed:${error.cause?.code ?? error.name}`,
  );
  check("chunked oversized body refused", chunked === 413 || String(chunked).startsWith("closed:"), String(chunked));

  const bigHeader = await fetch(`${BASE}/api/generate`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-pad": "B".repeat(40_000) },
    body: JSON.stringify(spec),
  }).then(
    (res) => res.status,
    (error) => `closed:${error.cause?.code ?? error.name}`,
  );
  check("oversized headers refused or ignored", String(bigHeader).startsWith("closed:") || bigHeader < 500, String(bigHeader));

  // A NUL-riddled name: the server may reject it or sanitize it, never echo it.
  try {
    const controlName = await fetch(`${BASE}/api/generate`, json({ ...spec, name: "evil\u0000\u0007name\u001b[31m" }));
    check("control-character name refused or accepted", [200, 400].includes(controlName.status), String(controlName.status));
    if (controlName.status === 200) {
      const archive = unzipSync(new Uint8Array(await controlName.arrayBuffer()));
      const dirty = Object.entries(archive).filter(([, bytes]) =>
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(strFromU8(bytes)),
      );
      check("control characters stripped from every file", dirty.length === 0, dirty.map(([p]) => p).join(","));
    }
  } catch (error) {
    check("control-character name refused or accepted", true, `connection closed: ${error.name}`);
  }

  /* ------------------------------------------------------------ reflection */
  const reflected = await fetch(`${BASE}/projects?q=${encodeURIComponent("<script>alert(1)</script>")}`);
  const reflectedBody = await reflected.text();
  check("query payload is not reflected raw", !reflectedBody.includes("<script>alert(1)</script>"));

  /* ----------------------------------------------------------- rate limits */
  const ip = "203.0.113.99";
  let limited = false;
  for (let i = 0; i < 26; i += 1) {
    const res = await fetch(`${BASE}/api/generate`, json(spec, { "x-forwarded-for": ip }));
    if (res.status === 429) limited = true;
  }
  check("a client loop hits the rate limit", limited);

  /* --------------------------------------------------------------- surface */
  const robots = await fetch(`${BASE}/robots.txt`);
  check("robots.txt served", robots.status === 200);
  const sitemap = await fetch(`${BASE}/sitemap.xml`);
  const sitemapBody = await sitemap.text();
  check("sitemap lists the generator", sitemapBody.includes("/generator"));
  check("sitemap lists projects", sitemapBody.includes("/projects/"));

  /* ------------------------------------------------------------- UI hygiene */
  const gen = await (await fetch(`${BASE}/generator`)).text();
  check("generator SSRs its controls", /Distribution profile/i.test(gen) && /<label/i.test(gen));
  check("generator SSRs no NaN", !/>NaN</.test(gen));
  check("skip link present", gen.includes("Skip to content"));
  check("nav is labelled", gen.includes('aria-label="Course"'));

  /* ----------------------------------------------------------------- report */
  for (const { name, ok: passed, detail } of results) {
    if (!passed) console.log(`FAIL  ${name}${detail ? `  (${detail})` : ""}`);
  }
  console.log(`\n${results.length - failures}/${results.length} probes passed against ${BASE}`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error("probe crashed:", error);
  process.exitCode = 1;
});
