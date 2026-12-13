"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white p-8 rounded-xl border border-slate-200 max-w-md w-full text-center shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Application Error</h2>
          <p className="mt-2 text-sm text-slate-600">{error.message || "Please reload the page."}</p>
          <button
            onClick={() => reset()}
            className="mt-6 px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700"
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
