import Link from "next/link";
import { errorPageText } from "@/components/error-page";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-semibold">{errorPageText.notFoundTitle}</h1>
      <p className="text-sm text-slate-600">{errorPageText.notFoundBody}</p>
      <Link href="/" className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white">
        {errorPageText.home}
      </Link>
    </main>
  );
}
