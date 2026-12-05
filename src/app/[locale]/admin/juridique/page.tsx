import { requireAdminPage } from "@/server/http/page-guards";
import { prisma } from "@/lib/prisma";
import { missingLegalDetails, salesReady } from "@/lib/legal/config";
import { RequestActions } from "@/components/legal/RequestActions";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Juridique — Admin Wooka",
  robots: { index: false, follow: false },
};
export default async function Page() {
  await requireAdminPage();
  const requests = await prisma.customerRequest.findMany({
    orderBy: { receivedAt: "desc" },
    take: 100,
  });
  const missing = missingLegalDetails();
  return (
    <div>
      <h1 className="text-3xl font-bold">Juridique et demandes clients</h1>
      <section className="my-6 border p-5">
        <h2 className="text-xl font-bold">
          Ouverture des ventes : {salesReady() ? "activée" : "bloquée"}
        </h2>
        <p className="mt-3">
          L’ouverture nécessite les coordonnées réelles du vendeur, les
          conditions de livraison et retour (médiateur facultatif), les
          paiements, les e-mails et la validation du dossier juridique.
        </p>
        {missing.length > 0 && (
          <ul className="mt-3 list-inside list-disc">
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
      </section>
      <h2 className="mb-4 text-xl font-bold">
        Demandes clients — 100 dernières
      </h2>
      <p className="mb-4 text-sm">
        Envoyer les accusés en attente sans délai. Une déclaration ne modifie
        pas automatiquement la commande : vérifier son périmètre, organiser le
        retour et le remboursement dans les délais légaux. « Clôturer » ne
        rembourse pas le paiement.
      </p>
      {requests.length === 0 && <p>Aucune demande reçue.</p>}
      <div className="space-y-5">
        {requests.map((r) => (
          <section key={r.id} className="border p-5">
            <h3 className="font-bold break-words">
              {r.kind === "WITHDRAWAL" ? "Rétractation" : "Contact"} · {r.name}{" "}
              — {r.reference}
            </h3>
            <p className="text-sm">
              {r.receivedAt.toLocaleString("fr-FR", {
                timeZone: "Europe/Paris",
              })}{" "}
              (Paris) · {r.closedAt ? "Clôturée" : "À traiter"} ·{" "}
              {r.kind === "WITHDRAWAL"
                ? r.acknowledgedAt
                  ? "Accusé envoyé"
                  : "Accusé À ENVOYER"
                : "Réponse à apporter"}
            </p>
            <a className="underline" href={`mailto:${r.email}`}>
              {r.email}
            </a>
            <details className="my-3">
              <summary>Déclaration et accusé</summary>
              <pre className="mt-2 font-sans text-sm break-words whitespace-pre-wrap">
                {r.receiptText}
              </pre>
            </details>
            <RequestActions
              id={r.id}
              acknowledged={
                r.kind !== "WITHDRAWAL" || Boolean(r.acknowledgedAt)
              }
              closed={Boolean(r.closedAt)}
            />
          </section>
        ))}
      </div>
    </div>
  );
}
