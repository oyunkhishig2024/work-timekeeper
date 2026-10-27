import { api, download } from "@/lib/api";

export type ConsentFilter = "ALL" | "NOT_REQUESTED" | "PRINTED" | "SIGNED";

export interface ConsentOverviewRow {
  employeeId: string;
  employeeNo: string;
  fullName: string;
  department: string;
  location: string;
  status: "NOT_REQUESTED" | "PRINTED" | "SIGNED" | "WITHDRAWN";
  signedTextVersion: string | null;
  /** The printed form waiting for a signature (null when none). */
  pendingFormCode: string | null;
}

export interface ConsentOverview {
  activeTextVersion: string | null;
  summary: Record<
    "NOT_REQUESTED" | "PRINTED" | "SIGNED" | "WITHDRAWN" | "RECONSENT_REQUIRED",
    number
  >;
  employees: ConsentOverviewRow[];
}

export const PAGE_SIZE = 200;
/** The API prints at most this many forms in one PDF. */
export const MAX_PRINT = 500;

export const fetchOverview = (filter: ConsentFilter, page: number) => {
  const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
  if (filter !== "ALL") query.set("status", filter);
  return api<ConsentOverview>(`/v1/consent/overview?${query}`);
};

/** A signed form for an older text counts as "sign again" (PRD 15.4). */
export function needsNewSignature(row: ConsentOverviewRow, activeVersion: string | null): boolean {
  return (
    row.status === "SIGNED" && activeVersion !== null && row.signedTextVersion !== activeVersion
  );
}

/** Who can get a form printed: everyone except those who already signed the current text. */
export function printable(
  rows: ConsentOverviewRow[],
  activeVersion: string | null,
): ConsentOverviewRow[] {
  return rows.filter((r) => r.status !== "SIGNED" || needsNewSignature(r, activeVersion));
}

/** Who has a printed form waiting for the signature to be recorded. */
export function signable(rows: ConsentOverviewRow[]): ConsentOverviewRow[] {
  return rows.filter((r) => r.pendingFormCode !== null);
}

/** One PDF for the chosen employees (reprinting an unsigned form keeps its code). */
export async function printForms(employeeIds: string[]) {
  const { blob, headers } = await download("/v1/consent/print", {
    method: "POST",
    body: { employeeIds },
  });
  return {
    blob,
    printed: Number(headers.get("X-Consent-Printed") ?? 0),
    skipped: Number(headers.get("X-Consent-Skipped") ?? 0),
  };
}

export interface BulkResult {
  ok: number;
  failed: Array<{ fullName: string; reason: string }>;
}

/** Records the signature of each chosen form, one request each; a failure never stops the others. */
export async function markSignedBulk(
  rows: Array<{ fullName: string; pendingFormCode: string | null }>,
  signedOn: string,
  send: (formCode: string, signedOn: string) => Promise<unknown>,
  reason: (error: unknown) => string,
): Promise<BulkResult> {
  const result: BulkResult = { ok: 0, failed: [] };
  for (const row of rows) {
    if (!row.pendingFormCode) continue;
    try {
      await send(row.pendingFormCode, signedOn);
      result.ok += 1;
    } catch (e) {
      result.failed.push({ fullName: row.fullName, reason: reason(e) });
    }
  }
  return result;
}
