import { NextResponse } from "next/server";
import { validateProject } from "@/lib/engine/validator/validation-engine";
import { MAX_IMPORT_BYTES, parseProjectSpec } from "@/lib/domain/project-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

const MAX_BODY_BYTES = MAX_IMPORT_BYTES;

export async function POST(req: Request) {
  const contentLength = req.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let text: string;
  try {
    text = await req.text();
  } catch {
    return NextResponse.json({ error: "Unreadable request body" }, { status: 400 });
  }
  if (text.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  const parsed = parseProjectSpec(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error, issues: parsed.issues }, { status: 400 });
  }

  try {
    const result = validateProject(parsed.spec);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Invalid project structure" }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({ status: "ok", mode: "deterministic-no-ai" });
}
