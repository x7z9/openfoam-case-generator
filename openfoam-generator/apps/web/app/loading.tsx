export default function Loading() {
  return (
    <main className="min-h-screen bg-graphite-50 flex items-center justify-center p-6" aria-busy="true">
      <div className="flex items-center gap-3 text-sm text-gray-600">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" aria-hidden="true" />
        Loading local workspace…
      </div>
    </main>
  );
}
