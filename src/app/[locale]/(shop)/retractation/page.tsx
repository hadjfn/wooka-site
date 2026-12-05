import { LegalPage } from "@/components/legal/LegalPage";
import { WithdrawalForm } from "@/components/legal/WithdrawalForm";
import { detail, legalConfig } from "@/lib/legal/config";
export const metadata = { title: "Renoncer au contrat — Wooka Shop" };
export const dynamic = "force-dynamic";
export default function Page() {
  const legal = legalConfig();
  return (
    <LegalPage
      title="Exercer ma rétractation"
      sections={[
        {
          title: "Votre droit, sans justification",
          paragraphs: [
            `Vous disposez en principe de quatorze jours à compter de la réception du bien pour notifier votre rétractation. Aucun compte client n’est nécessaire. Vous pouvez également envoyer une déclaration explicite par e-mail à ${legal.email} ou par courrier au vendeur à l’adresse suivante : ${detail(legal.address)}. Les modalités, délais de renvoi et exceptions légales figurent dans les CGV. La réception de votre déclaration ne déclenche pas automatiquement un remboursement.`,
          ],
        },
      ]}
    >
      <WithdrawalForm />
      <a
        className="mt-6 inline-block underline"
        href="/api/legal/documents?document=retractation"
        download
      >
        Télécharger le formulaire type (.txt)
      </a>
    </LegalPage>
  );
}
