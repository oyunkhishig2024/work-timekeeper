export const errorPageText = {
  title: "Алдаа гарлаа",
  body: "Уучлаарай, хуудсыг харуулах үед алдаа гарлаа. Дахин оролдоно уу.",
  retry: "Дахин оролдох",
  home: "Нүүр хуудас",
  code: "Алдааны код",
  notFoundTitle: "Хуудас олдсонгүй",
  notFoundBody: "Таны хайсан хуудас байхгүй эсвэл зөөгдсөн байна.",
};

/** Friendly error page. `code` is the opaque digest of the error (matches the server log); never pass error.message here. */
export function ErrorPage({ code, onRetry }: { code?: string; onRetry: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-semibold">{errorPageText.title}</h1>
      <p className="text-sm text-slate-600">{errorPageText.body}</p>
      {code ? (
        <p className="text-xs text-slate-500">
          {errorPageText.code}: <code>{code}</code>
        </p>
      ) : null}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white"
        >
          {errorPageText.retry}
        </button>
        {/* a plain link (full page load) so it works even when the app state is broken */}
        <a href="/" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium">
          {errorPageText.home}
        </a>
      </div>
    </main>
  );
}
