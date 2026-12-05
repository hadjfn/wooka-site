import { notFound } from "next/navigation";
import { isLocalDevMode, missingTestConfig } from "@/lib/dev-mode";
import { listDevEmails } from "@/server/services/dev-mailbox";
import { Link } from "@/i18n/navigation";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Atelier de test Wooka",
  robots: { index: false, follow: false },
};
export default async function DevPage() {
  if (!isLocalDevMode()) notFound();
  const missing = missingTestConfig();
  const emails = await listDevEmails();
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12">
      <div>
        <p className="text-primary text-sm font-semibold">
          DÉVELOPPEMENT LOCAL
        </p>
        <h1 className="font-heading text-4xl font-bold">Atelier de test</h1>
        <p className="mt-3">
          Base locale, paiements Stripe de test et e-mails capturés ici. Aucun
          e-mail n’est envoyé à un destinataire réel.
        </p>
      </div>
      <section className="border-border border p-5">
        <h2 className="text-xl font-semibold">Paiement</h2>
        {missing.length ? (
          <p className="mt-2">
            Configuration à compléter dans .env : {missing.join(", ")}. Les
            commandes payantes restent bloquées tant que cette configuration
            manque.
          </p>
        ) : (
          <p className="mt-2">
            Configuration de test présente. Utilisez la carte 4242 4242 4242
            4242, une date future et un CVC de test. Le relais webhook doit être
            lancé pour recevoir la commande : <code>npm run dev:stripe</code>{" "}
            dans un second terminal, à garder ouvert avec le serveur local.
          </p>
        )}
        <p className="mt-2 text-sm">
          Livraison de démonstration si aucun tarif n’est renseigné : France, 5
          €, 3 à 7 jours. Ce tarif ne définit pas la politique commerciale
          finale.
        </p>
      </section>
      <nav className="flex flex-wrap gap-4">
        <Link className="underline" href="/boutique">
          Tester la boutique
        </Link>
        <Link className="underline" href="/compte/commandes">
          Commandes client
        </Link>
        <Link className="underline" href="/admin">
          Administration
        </Link>
        <Link className="underline" href="/admin/expeditions">
          Expéditions
        </Link>
      </nav>
      <section>
        <h2 className="text-2xl font-semibold">Boîte de réception locale</h2>
        <p className="my-2 text-sm">
          Rechargez cette page après une commande ou une expédition pour
          consulter son e-mail.
        </p>
        {!emails.length ? (
          <p className="border-border border p-5">
            Aucun e-mail capturé pour le moment.
          </p>
        ) : (
          <div className="space-y-3">
            {emails.map((email) => (
              <details key={email.id} className="border-border border p-4">
                <summary className="cursor-pointer font-semibold">
                  {email.subject}
                  <span className="mt-1 block text-sm font-normal">
                    {email.to} ·{" "}
                    {new Date(email.createdAt).toLocaleString("fr-FR")}
                  </span>
                </summary>
                <pre className="mt-4 font-sans text-sm leading-relaxed break-words whitespace-pre-wrap">
                  {email.text}
                </pre>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
