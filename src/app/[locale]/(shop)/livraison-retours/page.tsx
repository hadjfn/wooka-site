import { LegalPage } from "@/components/legal/LegalPage";
import { termsSections } from "@/lib/legal/content";
export const metadata = { title: "Livraison et retours — Wooka Shop" };
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <LegalPage
      title="Livraison et retours"
      sections={termsSections().filter(
        (s) => s.title.startsWith("4.") || s.title.startsWith("5."),
      )}
    />
  );
}
