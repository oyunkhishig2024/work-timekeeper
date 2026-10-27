"use client";

import { actionErrorText } from "@/components/api-error";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Modal } from "../modal";
import { fieldClass, primaryButton, secondaryButton } from "../styles";
import { FormError } from "@/components/form-error";

/** "Consent received": HR records that the employee signed the printed form (PRD 15.4). The form code is printed on the page. */
export function ConsentSignedDialog({
  formCode,
  today,
  onClose,
  onSaved,
}: {
  formCode: string;
  today: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (date > today) {
      setError("Ирээдүйн огноо оруулж болохгүй.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("/v1/consent/records/mark-signed", {
        method: "POST",
        body: { formCode, signedOn: date },
      });
      onSaved();
    } catch (e) {
      setError(actionErrorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Гарын үсэг авсан" onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="mt-3 space-y-3">
        <p className="text-sm text-slate-700">
          Ажилтан гарын үсэг зурсан хуудасны код: <b className="font-mono">{formCode}</b>
        </p>
        <label className="block text-sm font-medium">
          Гарын үсэг зурсан огноо
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            className={fieldClass}
            required
          />
        </label>
        <FormError message={error} className="text-sm text-red-700" />
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButton} onClick={onClose}>
            Болих
          </button>
          <button type="submit" disabled={busy} className={primaryButton}>
            Хүлээн авсан
          </button>
        </div>
      </form>
    </Modal>
  );
}
