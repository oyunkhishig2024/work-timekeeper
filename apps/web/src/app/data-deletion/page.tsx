import { notFound } from "next/navigation";
import { PolicyPage } from "@/components/policy-page";
import { legalDir, loadDeletionPage } from "@/lib/policy";

export const dynamic = "force-static";
export const metadata = { title: "Өгөгдөл устгуулах хүсэлт" };

/** Public (no sign-in): how to ask for data to be deleted. Shown only when docs/legal/data-deletion.mn.md exists and is final. */
export default function DataDeletionPage() {
  const blocks = loadDeletionPage(legalDir(), "mn");
  if (!blocks) notFound();
  const english = loadDeletionPage(legalDir(), "en");
  return (
    <PolicyPage
      blocks={blocks}
      otherLanguage={english ? { href: "/data-deletion/en", label: "English" } : null}
    />
  );
}
