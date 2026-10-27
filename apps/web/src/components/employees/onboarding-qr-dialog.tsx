"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { onboardingQrBody, type OnboardingQr } from "@/lib/employees";
import { Modal } from "../modal";
import { fieldClass, primaryButton, secondaryButton } from "../styles";
import { FormError } from "@/components/form-error";

/**
 * A shared registration QR (PRD 5): one code for many employees, first registration only. The code is shown once, here; the API keeps
 * only its hash. It can be saved as a picture (a printed notice, or a static link for the Google Play reviewers).
 */
export function OnboardingQrDialog({ onClose }: { onClose: () => void }) {
  const [label, setLabel] = useState("");
  const [hours, setHours] = useState("72");
  const [uses, setUses] = useState("50");
  const [qr, setQr] = useState<OnboardingQr | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!qr) return;
    let alive = true;
    void QRCode.toDataURL(qr.qrPayload, { width: 560, margin: 2, errorCorrectionLevel: "M" }).then(
      (url) => alive && setImage(url),
    );
    return () => {
      alive = false;
    };
  }, [qr]);

  async function create() {
    const parsed = onboardingQrBody(hours, uses, label);
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setQr(await api<OnboardingQr>("/v1/qr/onboarding", { method: "POST", body: parsed.body }));
    } catch (e) {
      setError(e instanceof ApiRequestError ? e.message : "QR үүсгэж чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Бүртгэлийн нийтийн QR" onClose={onClose}>
      {!qr ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-slate-700">
            Нэг QR олон ажилтанд хэрэглэгдэнэ. Зөвхөн анх удаа утсаа бүртгүүлэхэд ашиглана. Ажилтан
            өөрийн нэвтрэх нэр, нууц үгээр орно; зөвшөөрлийн хуудас шаардлагатай хэвээр.
          </p>
          <label className="block text-sm font-medium">
            Нэр (заавал биш)
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={120}
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Хүчинтэй хугацаа (цаг, 720 хүртэл)
            <input
              type="number"
              min={1}
              max={720}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Хэдэн удаа ашиглах боломжтой (5000 хүртэл)
            <input
              type="number"
              min={1}
              max={5000}
              value={uses}
              onChange={(e) => setUses(e.target.value)}
              className={fieldClass}
            />
          </label>
          <FormError message={error} className="text-sm text-red-700" />
          <div className="flex justify-end gap-2">
            <button type="button" className={secondaryButton} onClick={onClose}>
              Болих
            </button>
            <button
              type="button"
              disabled={busy}
              className={primaryButton}
              onClick={() => void create()}
            >
              QR үүсгэх
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 text-center">
          {image ? (
            <img
              src={image}
              alt="Бүртгэлийн нийтийн QR код"
              width={280}
              height={280}
              className="mx-auto"
            />
          ) : (
            <p>Үүсгэж байна…</p>
          )}
          <p className="mt-2 text-sm text-slate-700">
            Хүчинтэй:{" "}
            {new Date(qr.expiresAt).toLocaleString("mn-MN", { timeZone: "Asia/Ulaanbaatar" })}{" "}
            хүртэл · {qr.maxUses ?? "хязгааргүй"} удаа
          </p>
          <p className="mt-2 rounded-md bg-amber-50 p-2 text-sm text-amber-900">
            Энэ кодыг дахин харах боломжгүй. Хаахаасаа өмнө зургаар хадгалах эсвэл хэвлэнэ үү.
          </p>
          <div className="mt-3 flex justify-end gap-2">
            {image && (
              <a href={image} download="tsagchin-registration-qr.png" className={secondaryButton}>
                Зураг татах
              </a>
            )}
            <button type="button" className={primaryButton} onClick={onClose}>
              Хаах
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
