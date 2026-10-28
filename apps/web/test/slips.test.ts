import { describe, expect, it } from "vitest";
import { escapeHtml, SLIPS_PER_PAGE, slipsDocument, type SlipPerson } from "../src/lib/slips";

const org = { name: "Цагчин Демо", code: "310" };
const person = (i: number): SlipPerson => ({
  fullName: `Ажилтан ${i}`,
  username: String(100000 + i),
  temporaryPassword: "k7m2p-x4qd9",
});

describe("login slips", () => {
  it("puts eight slips on a page and starts a new page after that", () => {
    const html = slipsDocument(
      org,
      Array.from({ length: SLIPS_PER_PAGE + 1 }, (_, i) => person(i)),
    );
    expect(html.match(/<section class="page">/gu)).toHaveLength(2);
    expect(html.match(/class="slip"/gu)).toHaveLength(SLIPS_PER_PAGE + 1);
  });

  it("shows the organization code, the login name and the one-time password of each person", () => {
    const html = slipsDocument(org, [person(7)]);
    expect(html).toContain(">310<");
    expect(html).toContain(">100007<");
    expect(html).toContain(">k7m2p-x4qd9<");
    expect(html).toContain("Ажилтан 7");
  });

  it("escapes names so that a name cannot inject markup into the print view", () => {
    const html = slipsDocument(org, [
      { ...person(1), fullName: `<img src=x onerror="alert(1)">&` },
    ]);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;");
    expect(escapeHtml(`'`)).toBe("&#39;");
  });

  it("makes no page for nobody", () => {
    expect(slipsDocument(org, []).includes('class="page"')).toBe(false);
  });
});
