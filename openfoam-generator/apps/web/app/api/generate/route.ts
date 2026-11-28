import { NextResponse } from "next/server";
import { z } from "zod";
import { GEOMETRIES, PROFILES, buildCase, validate } from "@/lib/site/casegen";
import type { CaseSpec } from "@/lib/site/casegen";
import { buildZipWithSlug } from "@/lib/engine/packager/zip-builder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

/** Bodies are a fixed-size spec, so anything large is hostile or a bug. */
const MAX_BODY_BYTES = 8 * 1024;

const geometryIds = Object.keys(GEOMETRIES) as [CaseSpec["geometry"], ...CaseSpec["geometry"][]];
const profileIds = Object.keys(PROFILES) as [CaseSpec["profile"], ...CaseSpec["profile"][]];

/**
 * Strict schema: unknown keys are rejected rather than stripped, so a client sending
 * `{"__proto__": …}` or a stray field gets a 400 instead of silently different output.
 */
const caseSpecSchema = z
  .object({
    name: z.string().max(80),
    profile: z.enum(profileIds),
    geometry: z.enum(geometryIds),
    L: z.number().finite().min(1e-6).max(1e4),
    cells: z.number().int().min(1).max(2000),
    U: z.number().finite().min(0).max(1e5),
    nu: z.number().finite().gt(0).max(10),
    deltaT: z.number().finite().gt(0).max(1e4),
    endTime: z.number().finite().gt(0).max(1e7),
    writeInterval: z.number().int().min(1).max(1e7),
    residuals: z.boolean(),
    probes: z.boolean(),
    python: z.boolean(),
    parallel: z.boolean(),
    nCores: z.number().int().min(1).max(512),
  })
  .strict();

/* Best-effort fixed-window limiter. Serverless instances are ephemeral, so this
 * raises the cost of a trivial scripted loop; it is not a substitute for a WAF. */
const WINDOW_MS = 60_000;
const LIMIT = 20;
const hits = new Map<string, { count: number; reset: number }>();

function rateLimited(key: string) {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || now > entry.reset) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
    }
    return { limited: false, remaining: LIMIT - 1, reset: now + WINDOW_MS };
  }
  entry.count += 1;
  return { limited: entry.count > LIMIT, remaining: Math.max(0, LIMIT - entry.count), reset: entry.reset };
}

/**
 * Read at most `limit` bytes. `req.text()` would buffer an unbounded chunked body
 * first and only then compare lengths, which is a memory-exhaustion primitive; here
 * the stream is abandoned as soon as the budget is exceeded.
 */
async function readBounded(req: Request, limit: number): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => {});
    return null;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

const clientKey = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "anonymous";

export async function POST(req: Request) {
  const limited = rateLimited(clientKey(req));
  const limitHeaders = {
    "X-RateLimit-Limit": String(LIMIT),
    "X-RateLimit-Remaining": String(limited.remaining),
    "X-RateLimit-Reset": String(Math.ceil(limited.reset / 1000)),
  };
  if (limited.limited) {
    return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429, headers: limitHeaders });
  }

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Expected application/json" }, { status: 415, headers: limitHeaders });
  }

  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413, headers: limitHeaders });
  }

  const text = await readBounded(req, MAX_BODY_BYTES);
  if (text === null) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413, headers: limitHeaders });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400, headers: limitHeaders });
  }

  const parsed = caseSpecSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid case specification",
        issues: parsed.error.issues.slice(0, 20).map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400, headers: limitHeaders },
    );
  }

  const spec: CaseSpec = parsed.data;
  const fatal = validate(spec).filter((issue) => issue.severity === "fatal");
  if (fatal.length > 0) {
    return NextResponse.json(
      {
        error: "The case does not pass the blocking checks",
        issues: fatal.map((issue) => ({ path: issue.stage, message: `${issue.message} ${issue.fix}` })),
      },
      { status: 422, headers: limitHeaders },
    );
  }

  const build = buildCase(spec);
  const zip = await buildZipWithSlug(build.slug, build.files);
  if (zip.errors.length > 0) {
    return NextResponse.json({ error: "Case packaging failed", issues: zip.errors }, { status: 500, headers: limitHeaders });
  }

  return new NextResponse(new Uint8Array(zip.zipBytes).buffer as ArrayBuffer, {
    status: 200,
    headers: {
      ...limitHeaders,
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${build.slug}.zip"`,
      "Content-Length": String(zip.zipBytes.byteLength),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Case-Files": String(zip.fileList.length),
    },
  });
}

export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed. POST a CaseSpec to build a case." },
    { status: 405, headers: { Allow: "POST" } },
  );
}

export async function PUT() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } });
}

export async function PATCH() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } });
}
