"use client";

import { ErrorPage } from "@/components/error-page";

/** Shown when a page crashes while it is shown. The message of the error is never displayed (it can hold internal details). */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorPage code={error.digest} onRetry={reset} />;
}
