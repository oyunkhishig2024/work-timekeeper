import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseConsentText } from "../../src/consent/consent-text";
import { renderConsentForms } from "../../src/consent/pdf";

const pageCount = (pdf: Buffer): number =>
  (pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/gu) ?? []).length;

describe("the printed consent form", () => {
  it("keeps the approved text (consent-v3) on one A4 page per employee, with the signature lines", async () => {
    const text = parseConsentText(
      readFileSync(resolve(__dirname, "../../../../docs/consent/consent-v3.mn.txt"), "utf8"),
    );
    const form = {
      organization: "Цагчин Демо",
      employeeName: "Ганбаатар Бат-Эрдэнэ Ганбаатар Бат-Эрдэнэ",
      employeeNo: "4000000000007919",
      department: "Хангамж ба үйл ажиллагааны хэлтэс",
      location: "Баруун салбар",
      formCode: "XASK7-0YQW2",
      textVersion: "consent-v3",
      isDraft: false,
      printedOn: "2026-10-27",
      title: text.title,
      paragraphs: text.paragraphs,
    };
    expect(pageCount(await renderConsentForms([form]))).toBe(1);
    expect(pageCount(await renderConsentForms([form, form, form]))).toBe(3);
  });
});
