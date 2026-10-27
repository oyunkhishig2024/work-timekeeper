import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  isPublishable,
  loadDeletionPage,
  loadPolicy,
  parseInline,
  parseMarkdown,
} from "../src/lib/policy";

const legal = path.join(__dirname, "..", "..", "..", "docs", "legal");
const FINAL = `# Нууцлалын бодлого

Бид **ирцийн** мэдээллийг л ашиглана. Асуулт: [и-мэйл](mailto:privacy@example.mn)

## 2. Мэдээлэл

- Нэр, код
- Ирэх, гарах цаг
  үргэлжилсэн мөр

| Мэдээлэл | Зорилго |
| --- | --- |
| Нэр | Таних |

> Тэмдэглэл

---
`;

describe("parsing the policy text", () => {
  it("reads headings, paragraphs, bullets, quotes and tables", () => {
    const blocks = parseMarkdown(FINAL);
    expect(blocks.map((b) => b.kind)).toEqual([
      "heading",
      "paragraph",
      "heading",
      "list",
      "table",
      "quote",
    ]);
    const list = blocks[3];
    expect(list?.kind === "list" && list.items).toHaveLength(2);
    const table = blocks[4];
    expect(table?.kind === "table" && table.rows).toHaveLength(1);
  });

  it("keeps bold and mail/web links, and never makes a link of a script address", () => {
    expect(parseInline("a **b** c")).toEqual(["a ", { bold: ["b"] }, " c"]);
    expect(parseInline("[x](https://example.mn/p)")).toEqual([
      { link: "https://example.mn/p", text: "x" },
    ]);
    expect(parseInline("[x](javascript:alert(1))")).toEqual(["[x](javascript:alert(1))"]);
  });

  it("joins the lines of one paragraph and does not treat text as markup", () => {
    const [p] = parseMarkdown("one\ntwo <script>x</script>");
    expect(p).toEqual({ kind: "paragraph", text: ["one two <script>x</script>"] });
  });
});

describe("what may be published", () => {
  it("a final text is publishable, a draft or one with a [placeholder] is not", () => {
    expect(isPublishable(FINAL)).toBe(true);
    expect(isPublishable("# Policy (DRAFT)\n\ntext")).toBe(false);
    expect(isPublishable("# Бодлого (ТӨСӨЛ)\n\ntext")).toBe(false);
    expect(isPublishable("Version privacy-v1-draft")).toBe(false);
    expect(isPublishable("Call [phone] now")).toBe(false);
    expect(isPublishable("- [ ] to do")).toBe(false);
    expect(isPublishable("- [x] done")).toBe(false);
  });

  it("the drafts in docs/legal are NOT publishable (the page stays a 404 until counsel approves)", () => {
    for (const name of [
      "privacy-policy-draft.mn.md",
      "privacy-policy-draft.en.md",
      "data-deletion-draft.mn.md",
      "data-deletion-draft.en.md",
    ]) {
      const text = readFileSync(path.join(legal, name), "utf8");
      expect(isPublishable(text), name).toBe(false);
    }
  });

  it("loads only the approved file, and only when it is final", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "policy-"));
    try {
      expect(loadPolicy(dir, "mn")).toBeNull();
      writeFileSync(path.join(dir, "privacy-policy.mn.md"), "# Бодлого [огноо]\n");
      expect(loadPolicy(dir, "mn")).toBeNull();
      writeFileSync(path.join(dir, "privacy-policy.mn.md"), FINAL);
      expect(loadPolicy(dir, "mn")?.length).toBe(6);
      expect(loadPolicy(dir, "en")).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("the approved Mongolian policy is publishable and keeps what counsel and the owner approved", () => {
    expect(loadPolicy(legal, "mn")?.length).toBeGreaterThan(10);
    const text = readFileSync(path.join(legal, "privacy-policy.mn.md"), "utf8");
    expect(text).toContain("privacy@tsagchin.com");
    expect(text).toContain("Сингапур");
    expect(text).toContain("Хувилбар: privacy-v1, 2026-10-24");
    expect(text).toContain("сөрөг нөлөө үзүүлэхгүй");
  });

  it("the approved Mongolian deletion page is publishable, names no personal address and agrees with the policy on backups", () => {
    expect(loadDeletionPage(legal, "mn")?.length).toBeGreaterThan(8);
    const page = readFileSync(path.join(legal, "data-deletion.mn.md"), "utf8");
    expect(page).toContain("privacy@tsagchin.com");
    expect(page).not.toMatch(/ЧД\d|тоотод|Баянзүрх/);
    const policy = readFileSync(path.join(legal, "privacy-policy.mn.md"), "utf8");
    expect(page).toContain("3 сар хүртэл");
    expect(policy).toContain("3 сар хүртэл");
  });

  it("no English translation exists in the repository yet", () => {
    expect(loadPolicy(legal, "en")).toBeNull();
    expect(loadDeletionPage(legal, "en")).toBeNull();
  });

  it("the deletion page reads its own approved file, not the privacy policy", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "deletion-"));
    try {
      writeFileSync(path.join(dir, "privacy-policy.mn.md"), FINAL);
      expect(loadDeletionPage(dir, "mn")).toBeNull();
      writeFileSync(path.join(dir, "data-deletion.mn.md"), FINAL);
      expect(loadDeletionPage(dir, "mn")?.length).toBe(6);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
