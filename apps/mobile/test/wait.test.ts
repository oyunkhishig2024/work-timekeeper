import { describe, expect, it } from "vitest";
import { errorText, waitText } from "../src/i18n/mn";
import { ApiError } from "../src/lib/errors";
import { unlinkedReason } from "../src/lib/unlinked";
import { retryAfterOf, waitIn } from "../src/lib/wait";

const api = (status: number, code: string, extra: Record<string, unknown> = {}) =>
  new ApiError(status, code, "x", extra);

describe("how long the server asked the phone to wait", () => {
  it("reads retryAfterSeconds of a 429 and of a 423 lock, rounded up", () => {
    expect(retryAfterOf(api(429, "RATE_LIMITED", { retryAfterSeconds: 10 }))).toBe(10);
    expect(retryAfterOf(api(423, "ACCOUNT_LOCKED", { retryAfterSeconds: 899.2 }))).toBe(900);
  });

  it("is null when there is nothing to wait for", () => {
    expect(retryAfterOf(api(429, "RATE_LIMITED"))).toBeNull();
    expect(retryAfterOf(api(429, "RATE_LIMITED", { retryAfterSeconds: 0 }))).toBeNull();
    expect(retryAfterOf(api(429, "RATE_LIMITED", { retryAfterSeconds: "soon" }))).toBeNull();
    expect(retryAfterOf(api(401, "INVALID_CREDENTIALS", { retryAfterSeconds: 10 }))).toBeNull();
    expect(retryAfterOf(new Error("network"))).toBeNull();
  });

  it("says the wait in seconds under a minute and in minutes after, always rounded up", () => {
    expect(waitIn(0)).toBe("1 секундийн");
    expect(waitIn(45)).toBe("45 секундийн");
    expect(waitIn(59)).toBe("59 секундийн");
    expect(waitIn(60)).toBe("1 минутын");
    expect(waitIn(61)).toBe("2 минутын");
    expect(waitIn(900)).toBe("15 минутын");
  });

  it("writes the right sentence for a lock and for a limit", () => {
    expect(waitText("ACCOUNT_LOCKED", "15 минутын")).toBe(
      "Нэвтрэх эрх түр хаагдсан. 15 минутын дараа дахин оролдоно уу.",
    );
    expect(waitText("RATE_LIMITED", "10 секундийн")).toBe(
      "Хэт олон оролдлого. 10 секундийн дараа дахин оролдоно уу.",
    );
  });

  it("knows the 429 codes the server really sends (they used to show «Алдаа гарлаа»)", () => {
    for (const code of ["RATE_LIMITED", "IP_TEMPORARILY_BLOCKED", "DEVICE_RATE_LIMITED"])
      expect(errorText(code)).not.toBe(errorText("some-unknown-code"));
  });
});

describe("accounts with nothing to do on the phone", () => {
  it("tells a staff account without an employee record from a role that is web-only", () => {
    expect(unlinkedReason(api(403, "EMPLOYEE_ONLY"))).toBe("NOT_LINKED");
    expect(unlinkedReason(api(403, "FORBIDDEN"))).toBe("WEB_ONLY");
  });

  it("is null for every other error", () => {
    expect(unlinkedReason(api(401, "INVALID_CREDENTIALS"))).toBeNull();
    expect(unlinkedReason(new Error("x"))).toBeNull();
  });
});
