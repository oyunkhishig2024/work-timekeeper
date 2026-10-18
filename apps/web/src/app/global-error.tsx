"use client";

import { ErrorPage } from "@/components/error-page";

/** Last resort: the root layout itself crashed, so this page has to bring its own <html>. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="mn">
      <body className="min-h-screen bg-white text-slate-900 antialiased">
        <ErrorPage code={error.digest} onRetry={reset} />
      </body>
    </html>
  );
}
