import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/** The privacy policy page shows a text only after counsel approved it (docs/legal/README, privacy-policy.<lang>.md). */
export type Inline =
  string | { bold: Inline[] } | { code: string } | { link: string; text: string };

export type Block =
  | { kind: "heading"; level: 1 | 2 | 3; text: Inline[] }
  | { kind: "paragraph"; text: Inline[] }
  | { kind: "list"; items: Inline[][] }
  | { kind: "quote"; text: Inline[] }
  | { kind: "table"; head: Inline[][]; rows: Inline[][][] };

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/[^)\s]+|mailto:[^)\s]+)\))/u;

/** `**bold**`, `code` and [text](https://…) links; everything else is plain text (React escapes it). */
export function parseInline(text: string): Inline[] {
  return text
    .split(INLINE)
    .filter((part) => part !== "")
    .map((part): Inline => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
        return { bold: parseInline(part.slice(2, -2)) };
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
        return { code: part.slice(1, -1) };
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/u.exec(part);
      if (link) return { link: link[2] ?? "", text: link[1] ?? "" };
      return part;
    });
}

const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/u, "")
    .replace(/\|$/u, "")
    .split("|")
    .map((c) => c.trim());

const isSeparator = (line: string): boolean =>
  /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/u.test(line.trim());

/** The small part of Markdown the policy uses: headings, paragraphs, bullet lists, quotes and tables. */
export function parseMarkdown(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/gu, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.trim() === "" || /^-{3,}$/u.test(line.trim())) {
      i += 1;
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/u.exec(line);
    if (heading) {
      blocks.push({
        kind: "heading",
        level: (heading[1]?.length ?? 1) as 1 | 2 | 3,
        text: parseInline(heading[2] ?? ""),
      });
      i += 1;
      continue;
    }
    if (line.trim().startsWith("|") && isSeparator(lines[i + 1] ?? "")) {
      const head = cells(line).map(parseInline);
      const rows: Inline[][][] = [];
      i += 2;
      while ((lines[i] ?? "").trim().startsWith("|")) {
        rows.push(cells(lines[i] ?? "").map(parseInline));
        i += 1;
      }
      blocks.push({ kind: "table", head, rows });
      continue;
    }
    if (/^[-*]\s+/u.test(line)) {
      const items: Inline[][] = [];
      while (/^[-*]\s+/u.test(lines[i] ?? "")) {
        let item = (lines[i] ?? "").replace(/^[-*]\s+/u, "");
        i += 1;
        // a wrapped line of the same bullet
        while ((lines[i] ?? "").startsWith("  ") && (lines[i] ?? "").trim() !== "") {
          item += ` ${(lines[i] ?? "").trim()}`;
          i += 1;
        }
        items.push(parseInline(item));
      }
      blocks.push({ kind: "list", items });
      continue;
    }
    if (line.startsWith(">")) {
      const parts: string[] = [];
      while ((lines[i] ?? "").startsWith(">")) {
        parts.push((lines[i] ?? "").replace(/^>\s?/u, ""));
        i += 1;
      }
      blocks.push({ kind: "quote", text: parseInline(parts.join(" ")) });
      continue;
    }
    const parts: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() !== "" &&
      !/^(#{1,3}\s|>|[-*]\s|\|)/u.test(lines[i] ?? "")
    ) {
      parts.push((lines[i] ?? "").trim());
      i += 1;
    }
    blocks.push({ kind: "paragraph", text: parseInline(parts.join(" ")) });
  }
  return blocks;
}

/**
 * A text may go on the public page only when it is final: no «draft» marker (ТӨСӨЛ / DRAFT) and no [placeholder] left
 * ("[text]" not followed by a link address, "[ ]" or "[x]" checkboxes included).
 */
export function isPublishable(markdown: string): boolean {
  if (/DRAFT|ТӨСӨЛ|-draft\b/iu.test(markdown)) return false;
  return !/\[[^\]]*\](?!\()/u.test(markdown);
}

/** The approved text of `<name>.<lang>.md` in `dir`, or null when it does not exist or is not final. */
export function loadLegalText(dir: string, name: string, lang: "mn" | "en"): Block[] | null {
  const file = path.join(dir, `${name}.${lang}.md`);
  if (!existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  return isPublishable(text) ? parseMarkdown(text) : null;
}

/** The approved privacy policy (`privacy-policy.<lang>.md`). */
export const loadPolicy = (dir: string, lang: "mn" | "en"): Block[] | null =>
  loadLegalText(dir, "privacy-policy", lang);

/** The approved page about asking for data to be deleted (`data-deletion.<lang>.md`), linked from Google Play's Data safety form. */
export const loadDeletionPage = (dir: string, lang: "mn" | "en"): Block[] | null =>
  loadLegalText(dir, "data-deletion", lang);

/** docs/legal, next to apps/web (the production image copies the whole repository). */
export const legalDir = (): string => path.join(process.cwd(), "..", "..", "docs", "legal");
