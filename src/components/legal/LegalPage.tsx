import { Link } from "@/i18n/navigation";
import { salesReady, LEGAL_VERSION } from "@/lib/legal/config";
import type { LegalSection } from "@/lib/legal/content";
export function LegalPage({
  title,
  sections,
  children,
}: {
  title: string;
  sections: LegalSection[];
  children?: React.ReactNode;
}) {
  return (
    <article lang="fr" className="mx-auto max-w-4xl px-5 py-12 sm:py-20">
      <p className="text-primary mb-3 text-sm font-semibold tracking-widest uppercase">
        Wooka Shop · Informations légales
      </p>
      <h1 className="font-heading text-3xl font-black uppercase sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 text-sm text-neutral-600">
        Version du {LEGAL_VERSION} · Texte en français
      </p>
      {!salesReady() && (
        <p
          role="status"
          className="border-primary my-6 border-l-4 bg-neutral-50 p-4 text-sm"
        >
          La boutique prépare l’ouverture de ses ventes. Certaines informations
          du vendeur restent à compléter ; le paiement est actuellement
          indisponible. Vos droits sur une commande existante restent inchangés.
        </p>
      )}
      <nav
        aria-label="Informations juridiques"
        className="my-8 flex flex-wrap gap-x-5 gap-y-3 border-y py-4 text-sm underline"
      >
        <Link href="/mentions-legales">Mentions légales</Link>
        <Link href="/cgv">CGV</Link>
        <Link href="/livraison-retours">Livraison et retours</Link>
        <Link href="/politique-de-confidentialite">Confidentialité</Link>
        <Link href="/cookies">Cookies</Link>
        <Link href="/retractation">Renoncer au contrat ici</Link>
      </nav>
      <div className="space-y-8">
        {sections.map((s) => (
          <section
            key={s.title}
            className={s.boxed ? "border-2 border-neutral-800 p-5" : ""}
          >
            <h2 className="mb-3 text-xl font-bold">{s.title}</h2>
            <div className="space-y-3 text-base leading-7">
              {s.paragraphs.map((p, i) => (
                <p key={i} className="break-words whitespace-pre-line">
                  {p}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
      {children}
    </article>
  );
}
