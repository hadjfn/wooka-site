import { LegalPage } from "@/components/legal/LegalPage";
export const metadata = { title: "Cookies — Wooka Shop" };
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <LegalPage
      title="Cookies"
      sections={[
        {
          title: "Uniquement les fonctions nécessaires",
          paragraphs: [
            "Cette version de Wooka Shop n’intègre pas de pixel publicitaire, de mesure d’audience ou de lecteur de réseau social embarqué. Les liens vers les réseaux sociaux ne chargent leur site qu’après votre clic. Les cookies strictement nécessaires aux fonctionnalités demandées ne nécessitent pas de consentement préalable. Aucun bandeau d’acceptation publicitaire n’est donc présenté.",
          ],
        },
        {
          title: "Cookies utilisés",
          paragraphs: [
            "wooka_cart : identifiant signé du panier ; durée de trente jours ; cookie interne, accessible uniquement par le serveur, sécurisé en production.",
            "authjs.session-token (éventuellement préfixé __Secure-) : authentification du compte, jusqu’à trente jours renouvelés lors de l’activité. authjs.csrf-token et authjs.callback-url (avec préfixe de sécurité éventuel) : protection et redirection de connexion, pendant la session du navigateur.",
            "NEXT_LOCALE : mémorisation du choix de langue, pendant la session du navigateur.",
          ],
        },
        {
          title: "Paiement et services externes",
          paragraphs: [
            "Si vous poursuivez vers Stripe, sa page de paiement utilise ses propres mécanismes de sécurité et de prévention de la fraude. Sa politique est consultable à https://stripe.com/fr/privacy. Les cookies des sites externes ne sont pas déposés par un clic d’acceptation global sur Wooka.",
          ],
        },
        {
          title: "Vos réglages",
          paragraphs: [
            "Vous pouvez supprimer ou bloquer les cookies dans votre navigateur ; cela peut vider le panier ou empêcher la connexion. Si des outils de publicité ou d’analyse soumis au consentement sont ajoutés, ils devront rester désactivés avant votre choix, proposer un refus aussi simple que l’acceptation et permettre de retirer ce choix.",
          ],
        },
      ]}
    />
  );
}
