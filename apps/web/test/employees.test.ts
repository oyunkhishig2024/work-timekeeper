import { describe, expect, it } from "vitest";
import {
  createBody,
  emptyForm,
  employeeFormIssue,
  employeeFormProblem,
  employeesHref,
  formAwaitingSignature,
  formFrom,
  listQuery,
  onboardingQrBody,
  parseListState,
  patchBody,
  type EmployeeDetail,
} from "../src/lib/employees";

const id = "11111111-2222-3333-4444-555555555555";
const detail: EmployeeDetail = {
  id: "e1",
  employeeNo: "2026100800000001",
  fullName: "Бат Болд",
  lastName: "Бат",
  firstName: "Болд",
  status: "ACTIVE",
  departmentId: "d1",
  departmentName: "Агуулах",
  primaryLocationId: "l1",
  locationName: "Төв салбар",
  startDate: "2026-01-05",
  endDate: null,
  scheduleMode: "STANDARD",
  manualAttendance: false,
  rank: "Ахмад",
  position: "Нярав",
  consentStatus: "SIGNED",
  hasActiveDevice: true,
  account: null,
  device: null,
};

describe("employee form", () => {
  const valid = {
    ...emptyForm,
    lastName: "Бат",
    firstName: "Болд",
    departmentId: "d1",
    primaryLocationId: "l1",
  };
  it("needs both names, a department and a branch; the code is not a field", () => {
    expect(employeeFormIssue(valid)).toBeNull();
    expect(employeeFormIssue({ ...valid, firstName: "" })).toMatchObject({ field: "firstName" });
    expect(employeeFormIssue({ ...valid, departmentId: "" })).toMatchObject({
      field: "departmentId",
    });
    expect(employeeFormIssue({ ...valid, rank: "x".repeat(121) })).toMatchObject({ field: "rank" });
    expect(employeeFormProblem(valid)).toBeNull();
    expect(employeeFormProblem({ ...valid, lastName: " " })).toMatch(/Овго/u);
    expect(employeeFormProblem({ ...valid, firstName: "" })).toMatch(/Нэр/u);
    expect(employeeFormProblem({ ...valid, departmentId: "" })).toMatch(/Нэгж/u);
    expect(employeeFormProblem({ ...valid, primaryLocationId: "" })).toMatch(/салбар/u);
    expect(employeeFormProblem({ ...valid, startDate: "2026-02-30" })).toMatch(/огноо/u);
    expect(employeeFormProblem({ ...valid, rank: "x".repeat(121) })).toMatch(/120/u);
    expect(Object.keys(emptyForm)).not.toContain("employeeNo");
  });

  it("creates with trimmed text and leaves empty optional fields out", () => {
    expect(createBody({ ...valid, lastName: " Бат ", rank: "  ", position: " Нярав " })).toEqual({
      lastName: "Бат",
      firstName: "Болд",
      departmentId: "d1",
      primaryLocationId: "l1",
      scheduleMode: "STANDARD",
      manualAttendance: false,
      position: "Нярав",
    });
  });

  it("an edit sends only what changed; an emptied rank or position is null (removes it)", () => {
    const same = formFrom(detail);
    expect(patchBody(detail, same)).toEqual({});
    expect(patchBody(detail, { ...same, firstName: "Болдбаатар", departmentId: "d2" })).toEqual({
      firstName: "Болдбаатар",
      departmentId: "d2",
    });
    expect(patchBody(detail, { ...same, rank: "", position: "Ахлах нярав" })).toEqual({
      rank: null,
      position: "Ахлах нярав",
    });
    expect(patchBody(detail, { ...same, startDate: "" })).toEqual({ startDate: null });
    expect(patchBody(detail, { ...same, rank: " Ахмад " })).toEqual({}); // trimmed, unchanged
    expect(patchBody({ ...detail, rank: null }, { ...formFrom(detail), rank: "" })).toEqual({});
  });
});

describe("list URL and query", () => {
  it("round-trips the filters; active and page 1 are the defaults and stay out of the URL", () => {
    const state = {
      q: "бат",
      status: "DISABLED" as const,
      departmentId: id,
      locationId: null,
      page: 3,
    };
    const href = employeesHref(state);
    expect(href).toBe(`/employees?q=%D0%B1%D0%B0%D1%82&status=DISABLED&department=${id}&page=3`);
    expect(parseListState(new URLSearchParams(href.split("?")[1]!))).toEqual(state);
    expect(employeesHref({})).toBe("/employees");
    expect(employeesHref({ status: "ACTIVE", page: 1 })).toBe("/employees");
  });
  it("ignores unknown values and absurd pages", () => {
    expect(parseListState(new URLSearchParams("status=X&department=1%27&page=-4"))).toEqual({
      q: "",
      status: "ACTIVE",
      departmentId: null,
      locationId: null,
      page: 1,
    });
    expect(parseListState(new URLSearchParams("page=999999")).page).toBe(1);
  });
  it("pages through the API with limit and offset", () => {
    expect(
      listQuery({ q: " Бат ", status: "ACTIVE", departmentId: null, locationId: id, page: 3 }),
    ).toBe(
      `status=ACTIVE&limit=50&offset=100&sort=employeeNo&q=%D0%91%D0%B0%D1%82&locationId=${id}`,
    );
  });
});

describe("onboardingQrBody", () => {
  it("builds the request the API accepts", () => {
    expect(onboardingQrBody("720", "50", "  Demo  ")).toEqual({
      body: { expiresInHours: 720, maxUses: 50, label: "Demo" },
    });
    expect(onboardingQrBody("72", "1", "")).toEqual({ body: { expiresInHours: 72, maxUses: 1 } });
  });

  it("refuses values outside the API limits", () => {
    for (const hours of ["0", "721", "1.5", "", "abc"]) {
      expect(onboardingQrBody(hours, "5", "")).toHaveProperty("error");
    }
    for (const uses of ["0", "5001", "2.5", ""]) {
      expect(onboardingQrBody("24", uses, "")).toHaveProperty("error");
    }
    expect(onboardingQrBody("24", "5", "x".repeat(121))).toHaveProperty("error");
  });
});

describe("formAwaitingSignature", () => {
  const record = (formCode: string, status: string) => ({
    id: formCode,
    formCode,
    status,
    signedOn: null,
    withdrawnOn: null,
  });
  it("returns the newest printed form that is not signed yet", () => {
    const consent = {
      status: "PRINTED" as const,
      reconsentRequired: false,
      activeTextVersion: "consent-v3",
      records: [record("B-2", "PRINTED"), record("A-1", "SUPERSEDED")],
    };
    expect(formAwaitingSignature(consent)).toBe("B-2");
  });
  it("returns null when nothing waits for a signature", () => {
    expect(formAwaitingSignature(null)).toBeNull();
    expect(
      formAwaitingSignature({
        status: "SIGNED",
        reconsentRequired: false,
        activeTextVersion: "consent-v3",
        records: [record("A-1", "SIGNED")],
      }),
    ).toBeNull();
  });
});
