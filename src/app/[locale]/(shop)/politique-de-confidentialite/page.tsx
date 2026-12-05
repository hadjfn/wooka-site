import { LegalPage } from "@/components/legal/LegalPage";
import { legalConfig, detail } from "@/lib/legal/config";
export const metadata = { title: "Politique de confidentialité — Wooka Shop" };
export const dynamic = "force-dynamic";
export default function Page() {
  const c = legalConfig();
  return (
    <LegalPage
      title="Vos données personnelles"
      sections={[
        {
          title: "Responsable et contact",
          paragraphs: [
            `Le responsable du traitement est le vendeur identifié dans les mentions légales : ${detail(c.name)}. Adresse : ${detail(c.address)}. Pour toute demande concernant vos données : ${c.email}.`,
          ],
        },
        {
          title: "Données, finalités et bases légales",
          paragraphs: [
            "Compte et commandes : nom, adresse électronique, mot de passe haché, panier, coordonnées de livraison, articles et références de paiement. Ces données servent à fournir votre compte, exécuter vos commandes et gérer les retours (mesures précontractuelles et exécution du contrat, article 6.1.b du RGPD). Les champs marqués obligatoires sont nécessaires au traitement de la demande ; sans eux, nous ne pouvons pas la traiter.",
            "Réclamations, rétractations et droits : contenu de la demande, identité, référence de commande et coordonnées de réponse ; obligations légales (article 6.1.c) et gestion de la relation contractuelle. Contact et partenariat : réponse à votre demande, sur la base des démarches précontractuelles ou de notre intérêt légitime à répondre aux sollicitations professionnelles (article 6.1.f).",
            "Facturation et archivage : respect des obligations fiscales, comptables et de preuve (article 6.1.c). Journaux techniques et sécurité : intérêt légitime à protéger le service contre les abus (article 6.1.f). Aucune prospection commerciale automatique, aucun profilage publicitaire et aucune décision produisant un effet juridique fondée exclusivement sur un traitement automatisé ne sont mis en place sur cette version du site.",
          ],
        },
        {
          title: "Destinataires et transferts",
          paragraphs: [
            "Seules les personnes habilitées à gérer la boutique et les prestataires nécessaires à leurs missions accèdent aux données. Vercel héberge l’application et Neon la base de données. Lorsque les paiements et courriels sont activés, Stripe traite les paiements et Resend achemine les messages transactionnels. Le transporteur choisi reçoit les coordonnées nécessaires à la livraison. Les autorités peuvent recevoir les informations légalement exigibles. Nous ne vendons pas vos données.",
            "La base Neon est située à Francfort. L’hébergement, le support et les sous-traitants de fournisseurs internationaux peuvent néanmoins impliquer des traitements hors de l’Espace économique européen. Les garanties applicables doivent être vérifiées dans les accords de traitement des fournisseurs (notamment clauses contractuelles types ou décision d’adéquation selon le destinataire). Vous pouvez demander des précisions et une copie des garanties au contact indiqué ci-dessus ; la seule localisation de la base en Europe ne signifie pas une absence totale de transfert.",
          ],
        },
        {
          title: "Durées de conservation",
          paragraphs: [
            "Le panier invité utilise un cookie valable trente jours. Les données du compte sont utilisées pendant son activité ; vous pouvez demander sa suppression à tout moment. Les données nécessaires à la preuve d’un contrat ou d’un litige peuvent être isolées et conservées pendant les délais de prescription applicables, généralement cinq ans. Les pièces comptables sont conservées dix ans. Les contrats électroniques d’au moins 120 € sont archivés dix ans selon les règles applicables.",
            "Les demandes de contact sans suite sont destinées à être supprimées au plus tard trois ans après le dernier échange. Les demandes de rétractation et réclamations sont conservées pour leur traitement et la défense des droits pendant le délai de prescription applicable. Le tri, l’archivage et la suppression sont à la charge du responsable de la boutique ; ils ne sont pas déclenchés par la seule expiration d’un cookie. Les données conservées pour obligation légale ne sont pas réutilisées pour la prospection.",
          ],
        },
        {
          title: "Vos droits",
          paragraphs: [
            `Vous pouvez demander l’accès, la rectification, l’effacement, la limitation, la portabilité lorsque les conditions légales sont réunies, et vous opposer aux traitements fondés sur l’intérêt légitime pour des raisons tenant à votre situation. Vous pouvez définir des directives concernant vos données après votre décès. Adressez votre demande à ${c.email}. Aucun compte ni pièce d’identité n’est exigé systématiquement ; des éléments strictement nécessaires peuvent être demandés en cas de doute raisonnable sur l’identité.`,
            "Une réponse est apportée en principe dans un mois. En cas de demande complexe ou nombreuse, ce délai peut être prolongé de deux mois, avec information dans le premier mois. Vous pouvez déposer une réclamation auprès de la CNIL : https://www.cnil.fr/fr/plaintes ou 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07.",
          ],
        },
        {
          title: "Cookies et sécurité",
          paragraphs: [
            "La page Cookies décrit les traceurs techniques de cette version. L’acceptation des CGV ne vaut pas consentement publicitaire. Les connexions sont chiffrées en HTTPS en production et les accès d’administration sont réservés aux comptes habilités. N’envoyez jamais de mot de passe ni de données bancaires par un formulaire de contact.",
          ],
        },
      ]}
    />
  );
}
