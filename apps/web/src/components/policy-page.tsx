import Link from "next/link";
import type { Block, Inline } from "@/lib/policy";

function inline(parts: Inline[]) {
  return parts.map((part, i) => {
    if (typeof part === "string") return part;
    if ("bold" in part) return <strong key={i}>{inline(part.bold)}</strong>;
    if ("code" in part) return <code key={i}>{part.code}</code>;
    return (
      <a key={i} href={part.link} className="text-teal-700 underline">
        {part.text}
      </a>
    );
  });
}

/** The public privacy policy: plain headings, paragraphs, lists and tables, no sign-in, no scripts. */
export function PolicyPage({
  blocks,
  otherLanguage,
}: {
  blocks: Block[];
  otherLanguage: { href: string; label: string } | null;
}) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-slate-900">
      {otherLanguage && (
        <p className="mb-6 text-sm">
          <Link href={otherLanguage.href} className="text-teal-700 underline">
            {otherLanguage.label}
          </Link>
        </p>
      )}
      {blocks.map((block, i) => {
        if (block.kind === "heading") {
          const Tag = block.level === 1 ? "h1" : block.level === 2 ? "h2" : "h3";
          const size = block.level === 1 ? "text-2xl" : block.level === 2 ? "text-lg" : "text-base";
          return (
            <Tag key={i} className={`${size} mb-3 mt-8 font-semibold`}>
              {inline(block.text)}
            </Tag>
          );
        }
        if (block.kind === "list")
          return (
            <ul key={i} className="mb-4 list-disc space-y-1 pl-6">
              {block.items.map((item, j) => (
                <li key={j}>{inline(item)}</li>
              ))}
            </ul>
          );
        if (block.kind === "quote")
          return (
            <blockquote key={i} className="mb-4 border-l-4 border-slate-300 pl-4 text-slate-700">
              {inline(block.text)}
            </blockquote>
          );
        if (block.kind === "table")
          return (
            <div key={i} className="mb-4 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {block.head.map((cell, j) => (
                      <th key={j} className="border border-slate-300 bg-slate-50 p-2 text-left">
                        {inline(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, j) => (
                        <td key={j} className="border border-slate-300 p-2 align-top">
                          {inline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        return (
          <p key={i} className="mb-4 leading-relaxed">
            {inline(block.text)}
          </p>
        );
      })}
    </main>
  );
}
