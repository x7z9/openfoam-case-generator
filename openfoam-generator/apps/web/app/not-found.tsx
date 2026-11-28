import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-6">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-white p-8 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-faint">404</p>
        <h1 className="font-serif text-[1.6rem] leading-tight text-ink">This page does not exist</h1>
        <p className="text-[14px] leading-relaxed text-mute">
          The route was moved or never existed. Start from the course overview, generate a case, or open the
          curriculum.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link href="/" className="rounded-full bg-ink px-5 py-2 text-[13px] font-medium text-white transition hover:bg-accent">
            Course overview
          </Link>
          <Link
            href="/generator"
            className="rounded-full border border-line px-5 py-2 text-[13px] font-medium text-ink transition hover:border-ink"
          >
            Case generator
          </Link>
          <Link
            href="/curriculum"
            className="rounded-full border border-line px-5 py-2 text-[13px] font-medium text-ink transition hover:border-ink"
          >
            Curriculum
          </Link>
        </div>
      </div>
    </main>
  );
}
