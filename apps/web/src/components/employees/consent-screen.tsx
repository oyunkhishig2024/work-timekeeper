"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { actionErrorText, loadErrorText } from "@/components/api-error";
import { FormError } from "@/components/form-error";
import { api } from "@/lib/api";
import { fetchOrganization } from "@/lib/attendance";
import {
  fetchOverview,
  markSignedBulk,
  MAX_PRINT,
  needsNewSignature,
  PAGE_SIZE,
  printable,
  printForms,
  signable,
  type BulkResult,
  type ConsentFilter,
  type ConsentOverview,
} from "@/lib/consent";
import { chipClass, fieldClass, primaryButton, secondaryButton, smallButton } from "../styles";

const FILTERS: Array<[ConsentFilter, string]> = [
  ["ALL", "Бүгд"],
  ["NOT_REQUESTED", "Хүсээгүй"],
  ["PRINTED", "Хэвлэсэн"],
  ["SIGNED", "Гарын үсэгтэй"],
];
const STATUS_TEXT = {
  NOT_REQUESTED: "Хүсээгүй",
  PRINTED: "Хэвлэсэн, гарын үсэг хүлээж байна",
  SIGNED: "Гарын үсэгтэй",
  WITHDRAWN: "Цуцалсан",
} as const;

/**
 * Зөвшөөрлийн хуудас, олноор (PRD 15.4): print the forms of many employees in one PDF, let them sign on paper in a room, then record
 * all the signatures from one list. The text and the rules are the same as on one employee's page.
 */
export function ConsentScreen() {
  const [filter, setFilter] = useState<ConsentFilter>("NOT_REQUESTED");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<ConsentOverview | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [today, setToday] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchOverview(filter, page));
      setError(null);
    } catch (e) {
      setError(loadErrorText(e));
    }
  }, [filter, page]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    fetchOrganization().then(
      (org) => {
        setToday(org.today);
        setDate(org.today);
      },
      () => undefined,
    );
  }, []);

  const rows = useMemo(() => data?.employees ?? [], [data]);
  const chosen = rows.filter((r) => picked.has(r.employeeId));
  const toPrint = printable(chosen, data?.activeTextVersion ?? null);
  const toSign = signable(chosen);

  function choose(filterValue: ConsentFilter) {
    setFilter(filterValue);
    setPage(0);
    setPicked(new Set());
    setResult(null);
    setMessage(null);
  }
  function toggle(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  }

  async function print() {
    if (toPrint.length === 0 || toPrint.length > MAX_PRINT) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const { blob, printed, skipped } = await printForms(toPrint.map((r) => r.employeeId));
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement("a"), {
        href: url,
        download: "consent-forms.pdf",
      }).click();
      URL.revokeObjectURL(url);
      setMessage(
        `${printed} маягт татлаа${skipped ? `, ${skipped} ажилтан өмнө нь гарын үсэгтэй тул алгасав` : ""}. Хэвлээд, ажилтнуудаар гарын үсэг зуруулна уу.`,
      );
      await load();
    } catch (e) {
      setError(actionErrorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function sign() {
    if (toSign.length === 0) return;
    if (date > today) {
      setError("Ирээдүйн огноо оруулж болохгүй.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const done = await markSignedBulk(
        toSign,
        date,
        (formCode, signedOn) =>
          api("/v1/consent/records/mark-signed", { method: "POST", body: { formCode, signedOn } }),
        actionErrorText,
      );
      setResult(done);
      setPicked(new Set());
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Зөвшөөрлийн хуудас</h1>
        <Link href="/employees" className={`${secondaryButton} inline-flex items-center`}>
          ← Ажилтнууд
        </Link>
      </div>
      <p className="mt-2 text-sm text-slate-700">
        1) Ажилтнуудаа сонгож хуудсыг хэвлэнэ. 2) Ажилтан цаасан дээр гарын үсэг зурна. 3) Гарын
        үсэг авсан хуудсуудыг энд сонгож «Гарын үсэг авсан» дарна. Үүний дараа ажилтан QR-аар утсаа
        бүртгүүлнэ.
      </p>
      {data && (
        <p className="mt-2 text-sm text-slate-700">
          Идэвхтэй текст: <b>{data.activeTextVersion ?? "алга"}</b> · Хүсээгүй{" "}
          <b>{data.summary.NOT_REQUESTED}</b> · Хэвлэсэн <b>{data.summary.PRINTED}</b> · Гарын
          үсэгтэй <b>{data.summary.SIGNED}</b>
          {data.summary.RECONSENT_REQUIRED > 0 && (
            <>
              {" "}
              · Шинэ текстээр дахин <b>{data.summary.RECONSENT_REQUIRED}</b>
            </>
          )}
        </p>
      )}
      {data && data.activeTextVersion === null && (
        <p className="mt-2 rounded-md bg-amber-50 p-2 text-sm text-amber-900" role="alert">
          Идэвхтэй зөвшөөрлийн текст алга. Эхлээд текстийг ачаална уу.
        </p>
      )}

      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Төлөвөөр шүүх">
        {FILTERS.map(([value, label]) => (
          <li key={value}>
            <button
              type="button"
              className={chipClass(filter === value)}
              aria-pressed={filter === value}
              onClick={() => choose(value)}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <button
          type="button"
          className={smallButton}
          onClick={() => setPicked(new Set(rows.map((r) => r.employeeId)))}
        >
          Энэ хуудсыг бүгдийг сонгох
        </button>
        <button type="button" className={smallButton} onClick={() => setPicked(new Set())}>
          Сонголтыг цуцлах
        </button>
        <button
          type="button"
          disabled={busy || toPrint.length === 0 || toPrint.length > MAX_PRINT}
          className={primaryButton}
          onClick={() => void print()}
        >
          Хэвлэх (PDF) · {toPrint.length}
        </button>
        <label className="text-sm font-medium">
          Гарын үсэг зурсан огноо
          <input
            type="date"
            value={date}
            max={today || undefined}
            onChange={(e) => setDate(e.target.value)}
            className={fieldClass}
          />
        </label>
        <button
          type="button"
          disabled={busy || toSign.length === 0}
          className={primaryButton}
          onClick={() => void sign()}
        >
          Гарын үсэг авсан · {toSign.length}
        </button>
      </div>

      <FormError message={error} className="mt-3 text-sm text-red-700" />
      {message && (
        <p role="status" className="mt-3 rounded-md bg-teal-50 p-2 text-sm text-teal-900">
          {message}
        </p>
      )}
      {result && (
        <div role="status" className="mt-3 rounded-md bg-teal-50 p-2 text-sm text-teal-900">
          <p>{result.ok} ажилтны гарын үсгийг хүлээн авлаа.</p>
          {result.failed.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-red-800">
              {result.failed.map((f) => (
                <li key={f.fullName}>
                  {f.fullName}: {f.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-md border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-3 py-2" scope="col">
                <span className="sr-only">Сонгох</span>
              </th>
              <th className="px-3 py-2" scope="col">
                Ажилтан
              </th>
              <th className="px-3 py-2" scope="col">
                Код
              </th>
              <th className="px-3 py-2" scope="col">
                Нэгж · салбар
              </th>
              <th className="px-3 py-2" scope="col">
                Төлөв
              </th>
              <th className="px-3 py-2" scope="col">
                Маягтын код
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.employeeId} className="border-t border-slate-100">
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={picked.has(r.employeeId)}
                    onChange={() => toggle(r.employeeId)}
                    aria-label={`${r.fullName} сонгох`}
                  />
                </td>
                <td className="px-3 py-2">
                  <Link href={`/employees/${r.employeeId}`} className="text-teal-800 underline">
                    {r.fullName}
                  </Link>
                </td>
                <td className="px-3 py-2 font-mono text-xs">{r.employeeNo}</td>
                <td className="px-3 py-2">
                  {r.department} · {r.location}
                </td>
                <td className="px-3 py-2">
                  {STATUS_TEXT[r.status]}
                  {needsNewSignature(r, data?.activeTextVersion ?? null) &&
                    " · шинэ текстээр дахин"}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{r.pendingFormCode ?? ""}</td>
              </tr>
            ))}
            {data && rows.length === 0 && (
              <tr>
                <td className="px-3 py-4 text-slate-600" colSpan={6}>
                  Энэ төлөвт ажилтан алга.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {(page > 0 || rows.length === PAGE_SIZE) && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className={secondaryButton}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            ‹ Өмнөх
          </button>
          <button
            type="button"
            className={secondaryButton}
            disabled={rows.length < PAGE_SIZE}
            onClick={() => setPage(page + 1)}
          >
            Дараах ›
          </button>
        </div>
      )}
    </div>
  );
}
