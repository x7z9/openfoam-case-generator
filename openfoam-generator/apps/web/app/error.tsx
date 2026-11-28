"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Client-side failures in the generator are actionable; log for the console only.
    console.error(error);
  }, [error]);

  return (
    <main className="min-h-screen bg-graphite-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-border rounded-lg p-6 space-y-4">
        <h1 className="text-xl font-semibold text-gray-900">Something went wrong</h1>
        <p className="text-sm text-gray-600">
          Your drafts are still stored locally in this browser — nothing was lost. Retry, or reload the page if the
          error persists.
        </p>
        {error.digest && <p className="text-xs font-mono text-gray-500">Reference: {error.digest}</p>}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
