import { notFound } from "next/navigation";
import { PolicyPage } from "@/components/policy-page";
import { legalDir, loadPolicy } from "@/lib/policy";

export const dynamic = "force-static";
export const metadata = { title: "Нууцлалын бодлого" };

/** Public (no sign-in) so Google Play can link to it. Shown only when docs/legal/privacy-policy.mn.md exists and is final. */
export default function PrivacyPage() {
  const blocks = loadPolicy(legalDir(), "mn");
  if (!blocks) notFound();
  const english = loadPolicy(legalDir(), "en");
  return (
    <PolicyPage
      blocks={blocks}
      otherLanguage={english ? { href: "/privacy/en", label: "English" } : null}
    />
  );
}
