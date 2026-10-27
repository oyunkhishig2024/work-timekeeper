import { describe, expect, it } from "vitest";
import {
  markSignedBulk,
  needsNewSignature,
  printable,
  signable,
  type ConsentOverviewRow,
} from "../src/lib/consent";

const row = (id: string, over: Partial<ConsentOverviewRow> = {}): ConsentOverviewRow => ({
  employeeId: id,
  employeeNo: id,
  fullName: `Ажилтан ${id}`,
  department: "Санхүү",
  location: "Төв",
  status: "NOT_REQUESTED",
  signedTextVersion: null,
  pendingFormCode: null,
  ...over,
});

describe("consent lists", () => {
  const rows = [
    row("a"),
    row("b", { status: "PRINTED", pendingFormCode: "FORM-B" }),
    row("c", { status: "SIGNED", signedTextVersion: "consent-v3" }),
    row("d", { status: "SIGNED", signedTextVersion: "consent-v2-draft" }),
  ];

  it("marks a signature on an older text as needing a new one", () => {
    expect(needsNewSignature(rows[2]!, "consent-v3")).toBe(false);
    expect(needsNewSignature(rows[3]!, "consent-v3")).toBe(true);
    expect(needsNewSignature(rows[3]!, null)).toBe(false);
  });

  it("prints for everyone except those who signed the current text", () => {
    expect(printable(rows, "consent-v3").map((r) => r.employeeId)).toEqual(["a", "b", "d"]);
  });

  it("offers a signature only where a printed form waits", () => {
    expect(signable(rows).map((r) => r.employeeId)).toEqual(["b"]);
  });
});

describe("markSignedBulk", () => {
  it("records each form and keeps going when one fails", async () => {
    const sent: string[] = [];
    const result = await markSignedBulk(
      [
        { fullName: "Нэг", pendingFormCode: "F1" },
        { fullName: "Хоёр", pendingFormCode: "F2" },
        { fullName: "Гурав", pendingFormCode: null },
        { fullName: "Дөрөв", pendingFormCode: "F4" },
      ],
      "2026-10-27",
      async (formCode, signedOn) => {
        if (formCode === "F2") throw new Error("boom");
        sent.push(`${formCode}@${signedOn}`);
      },
      (e) => (e instanceof Error ? e.message : "?"),
    );
    expect(sent).toEqual(["F1@2026-10-27", "F4@2026-10-27"]);
    expect(result).toEqual({ ok: 2, failed: [{ fullName: "Хоёр", reason: "boom" }] });
  });
});
