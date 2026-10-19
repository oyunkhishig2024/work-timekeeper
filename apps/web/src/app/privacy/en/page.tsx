import { notFound } from "next/navigation";
import { PolicyPage } from "@/components/policy-page";
import { legalDir, loadPolicy } from "@/lib/policy";

export const dynamic = "force-static";
export const metadata = { title: "Privacy Policy" };

/** English translation of the policy; shown only when docs/legal/privacy-policy.en.md exists and is final. */
export default function PrivacyEnglishPage() {
  const blocks = loadPolicy(legalDir(), "en");
  if (!blocks) notFound();
  return <PolicyPage blocks={blocks} otherLanguage={{ href: "/privacy", label: "Монгол" }} />;
}
