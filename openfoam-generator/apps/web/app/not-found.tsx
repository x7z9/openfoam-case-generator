import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-graphite-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-border rounded-lg p-6 space-y-4 text-center">
        <p className="text-xs font-mono uppercase tracking-wider text-gray-500">404</p>
        <h1 className="text-xl font-semibold text-gray-900">Page not found</h1>
        <p className="text-sm text-gray-600">
          That route does not exist. Start from the generator, browse the template catalogue, or read the equation
          documentation.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500">
            Home
          </Link>
          <Link href="/projects/new" className="rounded-md border border-border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            New project
          </Link>
          <Link href="/docs" className="rounded-md border border-border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Docs
          </Link>
        </div>
      </div>
    </main>
  );
}
