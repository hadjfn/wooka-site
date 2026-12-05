import { LegalPage } from "@/components/legal/LegalPage";
import { termsSections } from "@/lib/legal/content";
export const metadata = { title: "Conditions générales de vente — Wooka Shop" };
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <LegalPage title="Conditions générales de vente" sections={termsSections()}>
      <a
        href="/api/legal/documents?document=cgv"
        download
        className="mt-8 inline-block border border-black px-5 py-3 font-bold"
      >
        Télécharger les CGV (.txt)
      </a>
    </LegalPage>
  );
}
