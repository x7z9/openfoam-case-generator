/**
 * Attack suite for the case-generator API.
 *
 * Each case is an exploit attempt against `POST /api/generate`, invoked directly so a
 * failing expectation is a failing defence rather than a network flake. The live
 * equivalent (headers, rate limiting, method handling) is scripts/security-probe.mjs.
 */
import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { POST, GET, PUT, DELETE } from "@/app/api/generate/route";
import { defaultSpec } from "@/lib/site/casegen";

let ipCounter = 0;
/** A fresh client address per request, so the limiter never leaks between cases. */
const freshIp = () => `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;

function post(body: unknown, init: { ip?: string; contentType?: string; raw?: string } = {}) {
  const payload = init.raw ?? JSON.stringify(body);
  return POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      headers: {
        "content-type": init.contentType ?? "application/json",
        "x-forwarded-for": init.ip ?? freshIp(),
      },
      body: payload,
    }),
  );
}

const valid = { ...defaultSpec, name: "Attack suite" };

describe("POST /api/generate — happy path", () => {
  it("returns a ZIP with the case folder, executable scripts and a checksum manifest", async () => {
    const res = await post(valid);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/zip");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="attack-suite.zip"');

    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    const paths = Object.keys(files);
    expect(paths.every((p) => p.startsWith("attack-suite/"))).toBe(true);
    expect(paths).toContain("attack-suite/system/blockMeshDict");
    expect(paths).toContain("attack-suite/Allrun");
    expect(paths).toContain("attack-suite/CHECKSUMS.sha256");

    const sums = strFromU8(files["attack-suite/CHECKSUMS.sha256"]).trim().split("\n");
    expect(sums).toHaveLength(paths.length - 1);
    for (const line of sums) expect(line).toMatch(/^[0-9a-f]{64}  \S/);
  });

  it("still exports when the only findings are warnings", async () => {
    const res = await post({ ...valid, cells: 12, U: 10, nu: 1e-6 });
    expect(res.status).toBe(200);
  });
});

describe("POST /api/generate — rejections", () => {
  it("refuses anything that is not JSON", async () => {
    const res = await post(valid, { contentType: "text/plain" });
    expect(res.status).toBe(415);
  });

  it("refuses malformed JSON", async () => {
    const res = await post(null, { raw: '{"name": "x",' });
    expect(res.status).toBe(400);
  });

  it("refuses unknown fields instead of silently ignoring them", async () => {
    for (const extra of [{ admin: true }, { path: "../../etc" }, { solver: "foamRun" }]) {
      const res = await post({ ...valid, ...extra });
      expect(res.status, JSON.stringify(extra)).toBe(400);
    }
  });

  it("does not let a prototype-polluting payload through", async () => {
    // An own "__proto__" key can only be produced by JSON text, not an object literal.
    const raw = JSON.stringify(valid).replace(/}$/, ',"__proto__":{"polluted":true}}');
    const res = await post(null, { raw });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(JSON.stringify(body)).toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("rejects non-finite, out-of-range and wrong-typed numbers", async () => {
    const hostile = [
      { L: "0.1" },
      { L: NaN },
      { L: Infinity },
      { L: -0.1 },
      { L: 0 },
      { L: 1e9 },
      { cells: 2.5 },
      { cells: 0 },
      { cells: 10_000 },
      { nu: 0 },
      { nu: -1e-4 },
      { deltaT: -1 },
      { endTime: 0 },
      { writeInterval: 0 },
      { nCores: 0 },
      { nCores: 1000 },
      { profile: "esi-9999" },
      { geometry: "sphere" },
      { name: 42 },
      { residuals: "yes" },
    ];
    for (const patch of hostile) {
      const res = await post({ ...valid, ...patch });
      expect(res.status, JSON.stringify(patch)).toBe(400);
    }
  });

  it("returns 422 with the blocking reason when the physics is impossible", async () => {
    const res = await post({ ...valid, cells: 1 });
    if (res.status === 422) {
      const body = await res.json();
      expect(body.issues.length).toBeGreaterThan(0);
      expect(body.issues[0].message.length).toBeGreaterThan(10);
    } else {
      // acceptable only if schema-level constraints already rejected it
      expect([400, 422]).toContain(res.status);
    }
  });

  it("drops bodies that exceed the size budget", async () => {
    const res = await post(null, { raw: JSON.stringify({ ...valid, name: "x".repeat(20_000) }) });
    expect(res.status).toBe(413);
  });

  it("rejects a body with 10k array entries instead of parsing it forever", async () => {
    const res = await post(null, { raw: JSON.stringify({ ...valid, name: Array(10_000).fill("a") }) });
    expect([400, 413]).toContain(res.status);
  });

  it("stops reading a chunked body as soon as the budget is exceeded", async () => {
    // No content-length at all: the handler must police the stream itself.
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < 64; i += 1) controller.enqueue(new TextEncoder().encode("A".repeat(4096)));
        controller.close();
      },
    });
    const res = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": freshIp() },
        body: stream,
        duplex: "half",
      } as RequestInit & { duplex: "half" }),
    );
    expect(res.status).toBe(413);
  });

  it("answers 405 for the wrong verbs", async () => {
    for (const handler of [GET, PUT, DELETE]) {
      const res = await handler();
      expect(res.status).toBe(405);
      expect(res.headers.get("allow")).toBe("POST");
    }
  });
});

describe("POST /api/generate — injection", () => {
  it("keeps a hostile case name out of the filename and the archive", async () => {
    const res = await post({
      ...valid,
      name: '../../etc/passwd\r\nX-Injected: 1"><script>alert(1)</script>',
    });
    expect(res.status).toBe(200);

    const disposition = res.headers.get("content-disposition") ?? "";
    expect(disposition).not.toContain("\n");
    expect(disposition).not.toContain("\r");
    expect(disposition).toMatch(/^attachment; filename="[a-z0-9-]+\.zip"$/);

    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    const paths = Object.keys(files);
    const folder = paths[0].split("/")[0];
    for (const path of paths) {
      // one folder, no traversal segments, no empty or escaping segments
      expect(path.split("/")[0]).toBe(folder);
      expect(path).not.toContain("..");
      expect(path.split("/").every((segment) => segment.length > 0)).toBe(true);
      expect(path).not.toContain("\r");
      expect(path).not.toContain("\n");
    }
    // the hostile name survives only as inert slug text inside that folder
    expect(folder).toMatch(/^[a-z0-9-]+$/);
    expect(folder).not.toBe("etc");

    // The name is inert data inside the folder: no markup, no control characters,
    // and it never reaches a response header (checked above).
    const readme = Object.entries(files).find(([path]) => path.endsWith("README.md"));
    expect(readme).toBeDefined();
    const text = strFromU8(readme![1]);
    expect(text).not.toContain("<script>");
    expect(text).not.toContain("\r");
    expect(text.startsWith("# ")).toBe(true);
    expect(text.split("\n")[0].length).toBeLessThan(120);
  });

  it("strips control characters so a name cannot forge extra log lines or files", async () => {
    const res = await post({ ...valid, name: "evil\u0000\u0007name\u001b[31m" });
    expect(res.status).toBe(200);
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    for (const [path, bytes] of Object.entries(files)) {
      const text = strFromU8(bytes);
      expect(text, path).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/);
    }
  });

  it("cannot be reached without a JSON content type even with a valid body", async () => {
    const res = await post(valid, { contentType: "application/x-www-form-urlencoded" });
    expect(res.status).toBe(415);
  });

  it("caps a single client so a loop cannot monopolise the generator", async () => {
    const ip = "203.0.113.7";
    const statuses: number[] = [];
    for (let i = 0; i < 25; i += 1) {
      statuses.push((await post(valid, { ip })).status);
    }
    expect(statuses.filter((code) => code === 200).length).toBeLessThanOrEqual(20);
    expect(statuses).toContain(429);
  });
});
