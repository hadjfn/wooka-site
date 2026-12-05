# Validation de développement — mise à jour du 7 octobre 2026

La validation Stripe du 7 octobre concerne uniquement le développement. Le site
a été publié sur Vercel le 1er octobre, mais les ventes réelles restent fermées.
Aucun déploiement ni changement des clés de production n’a été effectué lors de
cette configuration Stripe. L’ouverture des ventes attend le feu vert du propriétaire.

## Stripe distant vérifié le 7 octobre

La clé de test existante du compte Wooka Esport a été enregistrée uniquement
dans `.env` local (permissions 0600). La CLI officielle Stripe relaie les quatre
événements Checkout vers `/api/webhooks/stripe`, avec contrôle de signature réel.
`npm run dev:stripe` configure le secret local sans l’afficher et lance ce relais.
La production et les clés live sont refusées par ce script.

| Scénario dans Stripe Checkout | Résultat observé |
| --- | --- |
| Carte de test 4242, session connectée | Commande WK-2026-179798, total 94 € (89 € + 5 €), flocage TEST WOOKA / 27, stock M 18 → 17, panier converti |
| Expédition de cette commande depuis l’administration | Statut SHIPPED, suivi fictif TEST-WOOKA-20261007, historique et e-mail local avec flocage |
| Rejeu local signé du vrai événement Stripe après expédition | Réponse 200, aucune double commande ni double décrémentation, statut expédié préservé, exactement deux e-mails locaux (commande + expédition) |
| Retour/annulation depuis Stripe | Panier invité et flocage conservés ; reprise de la même session Checkout |
| Carte refusée 4000…0002 | Message de refus, statut unpaid/requires_payment_method, aucune commande, stock S inchangé à 24 |
| Carte 3D Secure 4000…3155, authentification échouée | payment_intent_authentication_failure, aucune commande, stock inchangé |
| Nouvelle tentative 3D Secure réussie, achat invité | Commande WK-2026-819753 sans userId, total 94 €, flocage TEST INVITE / 08, stock S 24 → 23, panier converti, un e-mail local ; Stripe confirme three_d_secure.result=authenticated |

Deux paiements fictifs de 94 € ont été réalisés, sans mouvement d’argent réel.
Ces commandes de démonstration sont conservées dans la base locale pour inspection.
Les e-mails applicatifs restent capturés localement ; la délivrabilité réelle
ne fait pas partie de cette validation. Les autres moyens de paiement proposés
par Stripe (Klarna, Bancontact, etc.) n’ont pas été testés dans ces essais.

Correction observée pendant les essais : le bouton « Retourner au panier » de
la page d’annulation ouvre maintenant le panier et restitue le focus à la fermeture.
Le focus automatique des titres ne déplace plus le défilement de la page.
ESLint/TypeScript validés ; 46 tests ciblés checkout/fulfillment/mode local et
les 7 intégrations PostgreSQL réussis. Captures locales dans `.local/qa-stripe/`.

## Utiliser le projet local

1. Depuis `wooka-shop`, lancer `npm run dev:setup` puis `npm run dev`.
2. Ouvrir `http://localhost:3000/dev` : état de la configuration, accès boutique,
   administration et e-mails locaux.
3. Comptes de démonstration : `admin@wooka.local` / `admin123` et
   `client@wooka.local` / `client123`. Ces comptes sont exclusivement locaux.
4. `npm run dev:check` signale les variables manquantes sans afficher leur valeur.

Le mode local exige `WOOKA_DEV_MODE=true`, des URL application/authentification
locales, une base locale et l’absence d’environnement Vercel. Il refuse les clés
Stripe live et les événements live. Le serveur Next et PostgreSQL sont limités à
l’interface locale. Les e-mails ne quittent pas la machine ; ils sont stockés dans
`.local/mail` et ne sont pas inclus dans un déploiement.

La livraison France à 5 € sous 3–7 jours est une donnée de démonstration lorsqu’aucune
politique de livraison n’est configurée. Elle ne vaut pas engagement commercial.

## Ce qui a été corrigé

- Panier : restauration après retrait avec pseudo et numéro, articles distincts
  selon flocage, gestion des mutations concurrentes, stock cumulé, images et erreurs.
- Produit : tailles utilisables au clavier, quantité limitée au stock, prix de
  variante correct, bouton mobile unique et flocage conservé jusqu’aux commandes.
- Catalogue : prix en euros sans conversion répétée, filtres combinés sur la même
  variante, options issues du catalogue actif, vrais stocks et affichage mobile.
- Comptes : rattachement du panier invité au bon compte, isolation après déconnexion,
  contrôle des rôles serveur et réinitialisation par lien temporaire à usage unique.
  Changer le mot de passe révoque les sessions antérieures.
- Confirmation : après une minute sans réponse définitive, l’attente automatique
  laisse place à une vérification manuelle et à un accès au contact ; le client est
  invité à ne pas payer une seconde fois.
- Checkout : un double clic partage la même tentative ; les prix et le flocage sont
  figés côté serveur, les tentatives obsolètes sont remplacées sans perdre un paiement.
- Notifications Stripe : signature réelle contrôlée, transactions atomiques,
  événements répétés sans double commande/stock/e-mail, statuts expédiés/livrés protégés.
- Stock : correction d’un interblocage PostgreSQL entre paiements concurrents,
  réservation exacte des quantités disponibles, alerte et résolution des manques.
- Expéditions : commande payée puis expédiée avec suivi, puis livrée ; aucune
  transition manuelle ne prétend effectuer un remboursement bancaire.
- E-mails : confirmation et suivi incluent le flocage ; les liens des commandes
  invitées fonctionnent sans compte. La confirmation ne prétend plus qu’un e-mail
  a été envoyé si son envoi n’est pas confirmé.
- Initialisation : le seed ajoute les données manquantes sans effacer commandes,
  produits existants, stocks ou mots de passe déjà définis.

## Validation automatisée et navigateur

| Vérification               | Portée                                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                 | 298 tests unitaires : catalogue, panier, checkout, commandes, droits, stocks, reset et mode local                         |
| `npm run test:integration` | 7 scénarios avec PostgreSQL réel : concurrence, doublons, stock restant, rollback, événements tardifs et signature Stripe |
| `npm run test:smoke`       | 30 contrôles HTTP/DB : inscription, connexion, flocage, commande, admin, expédition, stock, contact et reset              |
| Navigateur local           | FR/EN, prix après rechargement, ajout/retrait/annulation du panier, flocage, clavier et viewport mobile 390 px            |
| ESLint et TypeScript       | Validation du code et des types                                                                                           |

Les tests créent leurs propres données identifiées QA et les nettoient. Ils ne
s’exécutent pas sur une base distante. Le contrôle HTTP exige aussi que le serveur
interrogé confirme son mode test avant toute mutation.

**Distinction importante :** les sept intégrations automatisées utilisent la vraie base et la
vraie vérification cryptographique Stripe, mais simulent les appels Stripe distants.
Les essais navigateur du 7 octobre décrits ci-dessus complètent cette couverture
avec de vrais appels au compte Stripe de test du vendeur.

La compilation optimisée locale (`npm run build`) a également réussi, avec
validation ESLint/TypeScript et génération des 82 pages prévues. Cette commande
n’a publié aucun fichier sur Vercel.

## Dépendances

L’audit npm complet, dépendances de développement incluses, ne signale plus de
vulnérabilité connue au 30 septembre 2026. Next 15.5.25 et Prisma 6.19.3 sont
conservés ; leurs dépendances PostCSS et deepmerge-ts sont corrigées par overrides
ciblés. Vitest est passé à 4.1.11. Les tests sont exécutés fichier par fichier pour
éviter de saturer un ordinateur portable et de faire expirer les calculs bcrypt.

## Relancer les tests Stripe locaux

Les variables `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` sont configurées
sur cette machine depuis le 7 octobre. Ne pas coller les clés dans une conversation.

1. Dans l’environnement de test Stripe du vendeur, renseigner une clé `sk_test_…`
   dans `.env`. La clé publique n’est pas requise pour la redirection Checkout hébergée.
2. Avec la [CLI officielle Stripe](https://docs.stripe.com/stripe-cli) installée,
   lancer dans un second terminal :

   ```bash
   npm run dev:stripe
   ```

3. Le script enregistre automatiquement le secret dans `.env`, sans l’afficher.
   Garder ce relais ouvert, lancer `npm run dev` et relancer `npm run dev:check`.
4. Réaliser une commande avec flocage sur la boutique locale et une
   [carte de test Stripe](https://docs.stripe.com/testing), jamais une vraie carte.
   Tester succès, refus, authentification et retour/annulation.
5. Vérifier : une commande, bon total et frais, pseudo/numéro exacts, stock décrémenté
   une fois, panier vidé et confirmation dans `/dev`. Expédier depuis l’administration,
   vérifier le suivi et l’e-mail local. Vérifier un achat invité et un achat connecté.

## Limites à décider avant l’ouverture des ventes

- Les paiements par carte de test sont validés ; les autres moyens de paiement,
  les paiements réels et le webhook Vercel restent à valider avant ouverture.
- Le stock est réservé à la confirmation du paiement, pas pendant Checkout. Deux
  paiements simultanés peuvent donc produire une commande à réapprovisionner ; elle
  est signalée et son expédition est bloquée jusqu’à résolution. Une réservation
  temporaire avant paiement reste une évolution possible.
- Les remboursements Stripe et les étiquettes transporteur ne sont pas intégrés.
  L’expédition actuelle utilise la saisie manuelle du suivi.
- Les e-mails sont capturés localement ; la délivrabilité Resend réelle reste à tester.
- Les informations légales, tarifs/pays/délais réels, domaine d’envoi, sauvegardes et
  comptes administrateurs définitifs doivent être validés avant toute ouverture.
- L’historique durable de chaque mouvement manuel de stock reste à ajouter ; les
  transitions de statut des commandes sont historisées.

Le feu vert de production devra inclure ces décisions et une validation Stripe
complète. Le mode de développement ne doit jamais être activé sur Vercel.
