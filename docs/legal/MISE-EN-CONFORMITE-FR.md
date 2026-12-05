# Wooka — dossier avant ouverture des ventes

État au 30 novembre 2026. Ces changements préparent la conformité du site ; ils ne certifient pas sa conformité et ne remplacent pas les décisions et obligations du vendeur. Le paiement reste fermé : aucun paramètre ne doit être inventé pour franchir ce contrôle.

## Mise à jour du 30 novembre 2026

- Les dépendances exposées en production ont été mises à jour et `npm audit --omit=dev` ne signale aucune vulnérabilité. La chaîne de développement conserve des alertes séparées, sans exposition au runtime de la boutique ; elle doit être recontrôlée à chaque publication.
- Les coordonnées publiées dans le footer, les réponses d’erreur et les accusés de réception de rétractation proviennent désormais toutes de `LEGAL_CONTACT_EMAIL`, `LEGAL_CONTACT_PHONE` et `LEGAL_ADDRESS`. Une modification de ces valeurs ne laisse donc pas une ancienne adresse dans un document contractuel.
- Le verrou d’ouverture refuse aussi les valeurs de brouillon manifestes (par exemple « Test », « À renseigner », « N/A ») et une URL de médiateur invalide. Ce contrôle réduit le risque de déverrouillage accidentel ; il ne valide ni l’identité du vendeur, ni l’adhésion effective au médiateur.
- Contrôles techniques locaux rejoués : 310 tests unitaires, 30 contrôles HTTP/DB, lint et build réussis. Les encaissements réels, la délivrabilité e-mail et les obligations de l’exploitant ne sont pas déduits de ces tests.

## Livré

- Mentions légales, CGV détaillées avec encadré réglementaire D211-2 (biens hors animaux), formulaire type, livraison/retours, confidentialité et inventaire des cookies.
- Fonctionnalité « Renoncer au contrat ici », sans compte, sans motif imposé : saisie, vérification, confirmation explicite, stockage horodaté, accusé téléchargeable et envoi transactionnel quand disponible. Une panne e-mail n’efface pas la déclaration. Les accusés non envoyés sont signalés dans `/admin/juridique`, avec relance manuelle. Aucun remboursement automatique sur la seule base d’une déclaration non vérifiée.
- CGV non précochées, validation serveur de l’acceptation/version, copie immuable du texte et du panier avant Stripe, consentement Stripe et mention de l’obligation de paiement. Total commandé issu de `session.amount_total`, livraison incluse.
- Confirmation contractuelle avec CGV complètes et formulaire envoyée après paiement. En cas d’échec, le webhook répond en erreur après transaction métier, afin que Stripe relivre l’événement ; la confirmation peut alors être retentée sans rejouer le stock. Idempotency-Key Resend + date d’envoi. Surveiller les webhooks en échec ; après épuisement des relivraisons Stripe, les relancer depuis son tableau de bord. La date d’envoi technique n’est pas une preuve de lecture.
- Formulaires contact/partenariat réellement enregistrés, visibles au back-office ; notices RGPD aux points de collecte. Pas de consentement marketing forcé.
- Aucune intégration analytics/pixel découverte dans le code. Cookies techniques uniquement : pas de faux bandeau « accepter tout ». Réexaminer en ajoutant un prestataire/outil.
- Retrait des promesses génériques non documentées (polyester recyclé, 24–48 h, retours 30 jours).

## Informations à récupérer de Shopify et vérifier

L’export local `wooka_site` contient un thème, pas les textes des politiques du compte Shopify. Retrouvés : e-mail wookaesport@gmail.com, téléphone +33 7 82 89 83 20 et ville Meudon 92190. Aucun SIREN, responsable de publication ni médiateur dans les templates/config/sections. Le vendeur doit confirmer son identité ; un registre public ne prouve pas à lui seul qui exploite la boutique.

Une piste trouvée : association WOOKA ESPORT, SIREN 924555568, SIRET 92455556800014, 11 rue des Galons, rez-de-chaussée, 92190 Meudon. Source : https://annuaire-entreprises.data.gouv.fr/etablissement/92455556800014. **Non publiée comme vendeur en l’absence de confirmation.** Ne pas déduire la TVA effectivement applicable d’un numéro calculé sur un annuaire.

Renseigner les variables publiques de `src/lib/legal/config.ts`, en production Vercel puis redéployer :

- LEGAL_SELLER_NAME, LEGAL_SELLER_FORM, LEGAL_REGISTRATION (SIREN/SIRET/RNA et registre pertinent), LEGAL_CAPITAL si applicable.
- LEGAL_ADDRESS, LEGAL_PUBLICATION_DIRECTOR, LEGAL_TAX_NOTICE (régime réel, numéro TVA s’il s’applique ; pas d’exonération supposée).
- LEGAL_CONTACT_EMAIL, LEGAL_CONTACT_PHONE (contacts déjà repris du thème, à confirmer).
- LEGAL_RETURN_ADDRESS, LEGAL_RETURN_COSTS (qui paie et conditions réelles).
- LEGAL_DELIVERY_POLICY : transporteur/mode, territoires exacts y compris exclusions, coûts, délai total de livraison après confirmation.
- LEGAL_MEDIATOR_NAME, LEGAL_MEDIATOR_ADDRESS, LEGAL_MEDIATOR_URL : **adhésion effective**, ne pas citer un organisme au hasard. L’ancien lien européen ODR, fermé en 2025, n’est pas ajouté.
- LEGAL_REP_NOTICE : filières/IDU pertinents si Wooka est metteur sur le marché, ou position vérifiée si non applicable.
- LEGAL_SHIPPING_JSON : zones, pays et tarifs explicites. Structure : `{"zones":[{"id":"france","labelFr":"France","labelEn":"France","countries":["FR"],"feeCents":759,"minDays":3,"maxDays":7}]}`. Chaque pays ne peut appartenir qu’à une zone. Le pays est choisi dans le panier puis verrouillé dans Stripe avec le tarif de sa zone ; un acheteur ne peut donc pas choisir un tarif France pour une adresse internationale. Les durées doivent être celles réellement annoncées par le transporteur. FR au paiement ne distingue pas métropole et outre-mer : si vous excluez des codes postaux, mettre en place une vérification du territoire avant encaissement, et ne pas ouvrir en se contentant d’une clause dans les CGV.

Avant de renseigner ces variables, conserver une preuve datée des informations communiquées (statuts/immatriculation, décision sur le régime de TVA, adhésion au médiateur, grille et contrat transporteur, adresse de retour). Le site peut vérifier leur présence et leur format ; il ne peut pas les authentifier.

Une fois les éléments vérifiés et les contrôles ci-dessous effectués, LEGAL_LAUNCH_APPROVED=true ouvre le contrôle juridique. Le code exige aussi des paramètres de livraison valides, Stripe/webhook, Resend et MAIL_FROM. Ce drapeau est une validation d’exploitation, **pas une certification automatique**.

## Obligations qui restent à réaliser/vérifier avec le vendeur

1. Identifier l’exploitant, le directeur de publication, l’assujettissement fiscal et la capacité de l’association à vendre. Remplir les informations manquantes même pendant la phase vitrine : bloquer le paiement n’exonère pas des obligations de publication et de protection des données.
2. Souscrire effectivement un médiateur, organiser les retours/remboursements (incluant livraison standard), traiter les garanties et les réclamations dans les délais. Fournir une adresse de retour opérationnelle.
3. Compléter chaque fiche produit : composition exacte en fibres/%, tailles vérifiées, fabricant et adresses postale/électronique, responsable UE si fabricant hors UE, identification du produit et avertissements nécessaires (RGSP/GPSR). Utiliser les descriptions FR/EN existantes, administrables. Obtenir les justificatifs de toute allégation environnementale/origine. Actuellement les informations matière sont marquées à vérifier et la vente est fermée.
4. Déterminer les obligations REP textiles et emballages, adhésion/IDU/Triman/Info-tri selon le rôle réel de Wooka. La page générique seule ne suffit pas.
5. Activer un compte administrateur de production avec accès restreint ; consulter les demandes régulièrement. Relancer sans délai les accusés en échec. Aucun compte admin de production n’a été créé lors du déploiement initial.
6. Vérifier les accords de sous-traitance (Vercel, Neon, Stripe, Resend), les destinataires/transferts exacts, tenir le registre RGPD, appliquer le tri et la purge. Il n’existe pas de purge automatique des anciens comptes/contacts dans cette version. Organiser les droits d’accès, export, effacement et les incidents. Les mentions de conservation constituent une politique à mettre en œuvre et non une suppression automatique.
7. Configurer Stripe en test puis en réel, le webhook signé, l’URL des CGV/confidentialité et les informations publiques du marchand sur Stripe ; vérifier le bouton final et le total sur la vraie page hébergée. Aucun test réel Stripe/e-mail possible sans clés et domaine d’envoi validé. Vérifier réception des confirmations/accusés et leurs textes complets avant ouverture.
8. Mettre en place une facturation conforme au régime réel, une numérotation et un archivage comptable de dix ans ; évaluer les obligations de facturation électronique selon statut et calendrier. Le courriel de confirmation n’est **pas une facture fiscale**. L’archivage DB doit être complété par une politique de sauvegarde/restauration et restitution des contrats électroniques d’au moins 120 €.
9. Évaluer l’applicabilité des règles d’accessibilité du commerce électronique (depuis le 28 juin 2025) et des exemptions microentreprises ; effectuer un audit et publier les informations requises si concerné. Ne pas déclarer « conforme RGAA » sans audit.
10. Si promotions/avis sont ajoutés : historique du prix de référence (30 jours selon les règles), informations sur le contrôle des avis, aucun faux avis. Si abonnement : résiliation en ligne adaptée. Aucun de ces services n’est activé ici.

## Sources officielles consultées

- Commerce en ligne : https://entreprendre.service-public.gouv.fr/vosdroits/F23455
- CGV : https://entreprendre.service-public.gouv.fr/vosdroits/F33527
- Rétractation en ligne depuis le 19 juin 2026 : https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000053303365/2026-06-19
- Encadré garanties (texte réglementaire reproduit) : https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000045978303
- Cookies CNIL : https://www.cnil.fr/fr/definition/cookie
- Vercel, adresse : https://vercel.com/legal/privacy-notice ; téléphone : https://vercel.com/legal/dmca-policy
- Étiquetage : https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/letiquetage-des-vetements
- REP : https://entreprendre.service-public.gouv.fr/vosdroits/F37937
- Accessibilité : https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/la-nouvelle-directive-europeenne-accessibilite-pour-des-produits-et-des-services-accessibles-aux-personnes-en-situation

## Validation et publication

- 174 tests réussis ; 5 tests réels Stripe restent ignorés faute de clés.
- Build Next.js, TypeScript et vérifications ESLint du build réussis.
- Migration `20260917140000_legal_records` appliquée localement et sur Neon production.
- Parcours local navigateur : saisie → vérification → confirmation → accusé horodaté, transport inactif explicitement signalé. Données fictives supprimées ensuite. Contact local : réponse 201 et persistance contrôlée.
- Déploiement Vercel READY : `dpl_H7MsBfeAoquZF4kGG2k4HSrz24tA`, alias https://wooka-shop.vercel.app.
- Paiement désactivé en production (`salesReady: false`). Aucun email réel ni paiement n’a été envoyé pendant les essais.
