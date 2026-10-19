import { ApiError } from "./errors";

/**
 * Why a signed-in account has nothing to do on the phone:
 * NOT_LINKED = a staff account without an employee record (HR can fix it);
 * WEB_ONLY = a role that is not tracked at all (Boss: view-only on the web), nothing HR needs to fix.
 */
export type UnlinkedReason = "NOT_LINKED" | "WEB_ONLY";

export function unlinkedReason(e: unknown): UnlinkedReason | null {
  if (!(e instanceof ApiError)) return null;
  if (e.code === "EMPLOYEE_ONLY") return "NOT_LINKED";
  if (e.code === "FORBIDDEN") return "WEB_ONLY";
  return null;
}
