import { warrantyParagraphs } from "./warranty";
import { shippingConfig } from "./shipping";
import { detail, hasMediator, legalConfig, LEGAL_VERSION } from "./config";
export type LegalSection = {
  title: string;
  paragraphs: string[];
  boxed?: boolean;
};
export function termsSections(): LegalSection[] {
  const c = legalConfig();
  return [
    {
      title: "1. Vendeur et champ d’application",
      paragraphs: [
        `Wooka Shop est l’enseigne du vendeur suivant : ${detail(c.name)} — ${detail(c.form)}. Immatriculation : ${detail(c.registration)}. Siège : ${detail(c.address)}. ${c.capital ? `Capital : ${c.capital}.` : ""}`,
        `Contact : ${c.email} — ${c.phone} (appel non surtaxé, hors coût de votre opérateur). Ces conditions concernent la vente à distance de biens physiques à des consommateurs. Version : ${LEGAL_VERSION}. Les conditions acceptées à la commande sont celles applicables à cette commande.`,
      ],
    },
    {
      title: "2. Produits et prix",
      paragraphs: [
        "Les caractéristiques essentielles, tailles, couleurs et prix sont indiqués sur la fiche de chaque produit. Vérifiez votre sélection avant de commander. Une photographie ne peut restituer exactement les couleurs de tous les écrans ; cette précision ne limite pas les garanties légales.",
        `Les prix sont indiqués en euros, toutes taxes applicables comprises, hors frais de livraison affichés avant paiement. Régime fiscal du vendeur : ${detail(c.tax)}. Aucun supplément ne doit être ajouté après votre confirmation sans votre accord exprès.`,
      ],
    },
    {
      title: "3. Commande et paiement",
      paragraphs: [
        "Vous choisissez vos articles, vérifiez et pouvez corriger votre panier, prenez connaissance des présentes CGV puis les acceptez par une case non précochée. Vous renseignez vos coordonnées et votre livraison sur la page sécurisée Stripe. Le montant total et les frais sont présentés avant le bouton de paiement. La validation finale implique une obligation de paiement. Aucun abonnement n’est souscrit.",
        "Le paiement est traité par Stripe selon les moyens effectivement proposés sur sa page sécurisée. Wooka ne conserve pas vos numéros complets de carte. Une confirmation reprenant la commande, son prix, les CGV acceptées et le formulaire de rétractation est adressée par courriel sur un support durable. Conservez-la.",
        "Une indisponibilité constatée après commande vous est signalée ; aucun produit de remplacement ni délai supplémentaire ne vous est imposé sans accord. Les sommes dues sont remboursées selon les règles applicables.",
      ],
    },
    {
      title: "4. Livraison",
      paragraphs: [
        detail(c.delivery),
        ...(shippingConfig()?.zones.map(
          (zone) =>
            `${zone.labelFr} : ${zone.countries.join(", ")}. Frais : ${(zone.feeCents / 100).toFixed(2)} € TTC. Livraison de ${zone.minDays} à ${zone.maxDays} jours ouvrés à compter de la confirmation de commande.`,
        ) ?? []),
        "La date ou le délai de livraison convenu est communiqué avant la commande. En cas de retard, vous pouvez demander l’exécution dans un délai supplémentaire raisonnable puis résoudre le contrat dans les conditions des articles L216-6 et suivants du Code de la consommation ; une résolution immédiate est possible dans les cas prévus par la loi. En cas de résolution, le remboursement intervient au plus tard dans les quatorze jours.",
        "Le vendeur reste responsable de la bonne exécution de la commande et des risques jusqu’à votre prise de possession physique, ou celle du tiers que vous avez désigné, sous réserve des exceptions légales. Un colis abîmé peut être signalé à notre contact ; l’absence de réserves au transporteur ne supprime pas vos droits légaux.",
      ],
    },
    {
      title: "5. Droit de rétractation",
      paragraphs: [
        "Vous pouvez vous rétracter sans motif dans les quatorze jours à compter du lendemain de la réception du bien par vous-même ou un tiers désigné autre que le transporteur. Pour plusieurs biens d’une même commande livrés séparément, le délai court à compter de la réception du dernier bien. Si le dernier jour est un samedi, un dimanche ou un jour férié ou chômé, le délai est prolongé jusqu’au premier jour ouvrable suivant.",
        `Avant l’expiration du délai, utilisez la fonctionnalité « Renoncer au contrat ici » à l’adresse ${process.env.NEXT_PUBLIC_SITE_URL || "https://wooka-shop.vercel.app"}/retractation, envoyez le formulaire type ci-dessous ou toute déclaration dénuée d’ambiguïté à ${c.email} ou à ${detail(c.address)}. Aucun compte client ni motif n’est exigé. Un accusé de réception de votre déclaration en ligne vous est adressé par courriel.`,
        `Renvoyez les biens au plus tard quatorze jours après avoir communiqué votre décision, à : ${detail(c.returns)}. Frais directs de retour : ${detail(c.returnCosts)}. Les frais d’un retour lié à un défaut relevant de la garantie légale restent à la charge du vendeur.`,
        "Le remboursement comprend le prix payé et les frais de livraison initiaux correspondant au mode standard le moins coûteux proposé (pour une rétractation de l’ensemble de la commande). Il intervient au plus tard quatorze jours après votre notification, par le même moyen de paiement sauf accord exprès pour un autre moyen sans frais. Il peut être différé jusqu’à récupération du bien ou réception d’une preuve d’expédition, la première de ces dates étant retenue.",
        "Vous pouvez manipuler les produits dans la mesure nécessaire pour en établir la nature, les caractéristiques et le bon fonctionnement, comme en magasin. Seule une dépréciation résultant de manipulations excédant cette mesure peut engager votre responsabilité. L’emballage d’origine n’est pas une condition absolue d’exercice de ce droit.",
        "Le simple choix d’une taille ou d’une couleur standard ne supprime pas le droit de rétractation. En revanche, un maillot floqué à votre pseudo ou à votre numéro est un bien confectionné selon vos spécifications et nettement personnalisé : conformément à l’article L221-28, 3° du Code de la consommation, il ne bénéficie pas du droit de rétractation et n’est ni repris ni échangé pour un changement d’avis ou de taille. Cette exception vous est signalée sur la fiche produit et dans le panier avant la commande. Un maillot commandé sans flocage conserve le droit de rétractation de quatorze jours. Les garanties légales de conformité et contre les vices cachés s’appliquent à tous les articles, floqués ou non, et une erreur de notre part (article, taille ou flocage différent de la commande) reste à notre charge.",
      ],
    },
    {
      title: "6. Garanties légales",
      boxed: true,
      paragraphs: [
        "Le vendeur répond des défauts de conformité et des vices cachés. Pour exercer ces garanties, contactez le vendeur aux coordonnées figurant à l’article 1. Les garanties légales s’appliquent indépendamment d’une éventuelle garantie commerciale.",
        ...warrantyParagraphs,
      ],
    },
    {
      title: hasMediator(c)
        ? "7. Réclamations et médiation"
        : "7. Réclamations et litiges",
      paragraphs: hasMediator(c)
        ? [
            `Adressez d’abord votre réclamation écrite à ${c.email} ou au siège du vendeur. Après cette démarche, en cas de litige non résolu, vous pouvez saisir gratuitement le médiateur de la consommation compétent : ${detail(c.mediator)}. Adresse : ${detail(c.mediatorAddress)}. Site : ${detail(c.mediatorUrl)}. La saisine intervient dans l’année qui suit votre réclamation écrite, sous réserve des conditions légales de recevabilité.`,
            "La médiation est facultative pour le consommateur et ne prive pas du droit de saisir une juridiction. Le droit français s’applique, sans priver le consommateur des dispositions impératives protectrices de son pays de résidence lorsqu’elles sont applicables. Les juridictions compétentes sont déterminées par les règles légales ; aucune compétence exclusive au siège du vendeur n’est imposée.",
          ]
        : [
            `Adressez votre réclamation écrite à ${c.email} ou au siège du vendeur ; nous recherchons avec vous une solution amiable.`,
            "Cette démarche ne prive pas du droit de saisir une juridiction. Le droit français s’applique, sans priver le consommateur des dispositions impératives protectrices de son pays de résidence lorsqu’elles sont applicables. Les juridictions compétentes sont déterminées par les règles légales ; aucune compétence exclusive au siège du vendeur n’est imposée.",
          ],
    },
    {
      title: "8. Données personnelles et archivage",
      paragraphs: [
        "Les traitements de données sont décrits dans la politique de confidentialité. L’acceptation des CGV n’est pas un consentement à recevoir de la publicité. Les contrats électroniques d’au moins 120 € sont archivés pendant dix ans dans les conditions légales ; vous pouvez en demander l’accès au contact du vendeur. Les pièces comptables sont conservées pendant dix ans.",
        ...(c.rep ? [c.rep] : []),
      ],
    },
    {
      title: "9. Formulaire type de rétractation",
      paragraphs: [withdrawalTemplate()],
    },
  ];
}
export function withdrawalTemplate() {
  const c = legalConfig();
  return `Veuillez compléter et renvoyer ce formulaire uniquement si vous souhaitez vous rétracter du contrat.\nÀ l’attention de : ${detail(c.name)}, ${detail(c.address)}, ${c.email}.\nJe/Nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien (*) ci-dessous :\nBien(s) : …\nCommandé le (*) / reçu le (*) : …\nRéférence de commande (si disponible) : …\nNom du/des consommateur(s) : …\nAdresse du/des consommateur(s) : …\nSignature du/des consommateur(s) (uniquement en cas de notification du présent formulaire sur papier) : …\nDate : …\n(*) Rayez la mention inutile.`;
}
export function termsText() {
  return (
    `CONDITIONS GÉNÉRALES DE VENTE — WOOKA SHOP\nVersion ${LEGAL_VERSION}\n\n` +
    termsSections()
      .map((s) => `${s.title}\n${s.paragraphs.join("\n\n")}`)
      .join("\n\n")
  );
}
