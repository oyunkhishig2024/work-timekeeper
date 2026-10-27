"use client";

import { AppShell } from "@/components/app-shell";
import { ConsentScreen } from "@/components/employees/consent-screen";

export default function ConsentPage() {
  return (
    <AppShell>
      {(user) =>
        user.role === "ORG_ADMIN" || user.role === "HR" ? (
          <ConsentScreen />
        ) : (
          <p className="text-slate-700">
            Зөвшөөрлийн хуудсыг Байгууллагын админ, Хүний нөөц удирдана.
          </p>
        )
      }
    </AppShell>
  );
}
