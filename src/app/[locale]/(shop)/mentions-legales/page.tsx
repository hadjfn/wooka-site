import { LegalPage } from "@/components/legal/LegalPage";
import { legalConfig, detail } from "@/lib/legal/config";
export const metadata = { title: "Mentions légales — Wooka Shop" };
export const dynamic = "force-dynamic";
export default function Page() {
  const c = legalConfig();
  return (
    <LegalPage
      title="Mentions légales"
      sections={[
        {
          title: "Éditeur et vendeur",
          paragraphs: [
            `Nom officiel : ${detail(c.name)}. Forme juridique : ${detail(c.form)}.`,
            `Immatriculation : ${detail(c.registration)}. ${c.capital ? `Capital : ${c.capital}.` : ""}`,
            `Adresse du siège : ${detail(c.address)}`,
            `TVA : ${detail(c.tax)}`,
            `Contact : ${c.email} — ${c.phone} (appel non surtaxé, hors coût opérateur).`,
            `Responsable de publication : ${detail(c.director)}`,
          ],
        },
        {
          title: "Hébergeur",
          paragraphs: [
            "Vercel Inc. — 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis. Téléphone : +1 559 288 7060. Site : https://vercel.com. La base de données utilise Neon dans la région de Francfort (Allemagne).",
          ],
        },
        {
          title: "Propriété intellectuelle",
          paragraphs: [
            "Les textes, photographies, vidéos, marques et logos sont protégés selon les droits de leurs titulaires. Toute utilisation dépassant les exceptions prévues par la loi nécessite l’autorisation du titulaire concerné. Les droits sur les marques de partenaires leur appartiennent.",
          ],
        },
        {
          title: "Contact et signalement",
          paragraphs: [
            `Pour signaler un contenu, une difficulté d’accès ou exercer un droit concernant vos données : ${c.email}. Les CGV précisent vos droits en tant qu’acheteur. Ces mentions ne limitent pas les responsabilités et garanties prévues par la loi.`,
          ],
        },
        ...(c.rep
          ? [{ title: "Responsabilité environnementale", paragraphs: [c.rep] }]
          : []),
      ]}
    />
  );
}
