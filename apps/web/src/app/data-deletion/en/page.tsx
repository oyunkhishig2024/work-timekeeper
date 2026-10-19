import { notFound } from "next/navigation";
import { PolicyPage } from "@/components/policy-page";
import { legalDir, loadDeletionPage } from "@/lib/policy";

export const dynamic = "force-static";
export const metadata = { title: "Request deletion of your data" };

/** English translation; shown only when docs/legal/data-deletion.en.md exists and is final. */
export default function DataDeletionEnglishPage() {
  const blocks = loadDeletionPage(legalDir(), "en");
  if (!blocks) notFound();
  return <PolicyPage blocks={blocks} otherLanguage={{ href: "/data-deletion", label: "Монгол" }} />;
}
