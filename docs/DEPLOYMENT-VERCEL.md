# Déploiement Wooka sur Vercel

Projet à publier : `wooka-shop` (Next.js), pas le thème Liquid `wooka_site`.

## Mise à jour du 30 novembre 2026 — saison 2027, vidéo et catalogue

- Version promue : `dpl_FYcWPt2vzdezjq3PDD5aBHh2MFGg`, https://wooka-shop-37ikcsp1z-hadjfns-projects.vercel.app.
- Accueil : la vidéo est préchargée, muette et lancée automatiquement depuis le début avec lecture intégrée sur mobile ; le bouton pause/lecture reste disponible.
- Saison : tous les contenus publics, métadonnées et textes FR/EN du maillot affichent 2027. L’URL courante est `/produits/maillot-collector-2027` ; les anciennes URLs 2026 redirigent en 307 vers celle-ci.
- Catalogue de production : maillot à 44,99 € ; stocks XS 5, S 9, M 9, L 8, XL 7, 2XL 2. Les tailles XS et 2XL ont été créées ; les quatre variantes existantes ont reçu le nouveau prix et stock. Aucun identifiant de paiement ni aucune commande n’a été modifié.
- Contrôles : TypeScript, ESLint, 309 tests unitaires, 30 contrôles HTTP publics ; fiche 2027, prix, tailles et redirections vérifiés. Contrôle isolé de la base production après écriture conforme aux six tailles et stocks ci-dessus.
- Aucune migration et aucun changement de configuration des paiements. Version précédente : `dpl_FsqDGbXpi5hgGVcdEvXYvwiLkFBa`.

## Mise à jour du 15 octobre 2026 — référence Shopify WOOKA 29

- Version promue : `dpl_FsqDGbXpi5hgGVcdEvXYvwiLkFBa`, https://wooka-shop-57t0y5jzn-hadjfns-projects.vercel.app.
- Ajustement visuel selon la nouvelle capture : pseudo 105 unités maximum, ligne de base 285 ; numéro 330, ligne de base 600. Police BarcaByRoca et réduction automatique des pseudos longs conservées. La photo de fond diffère de Shopify ; proportions adaptées au dos du maillot existant.
- TypeScript et build Vercel réussis ; contrôle WOOKA 29 sur ordinateur/mobile, pseudo de 16 W contenu dans le maillot, rendu public vérifié. Capture : `.local/qa-flock-shopify/production.png`.
- Aucun changement des paiements ni migration. Version précédente : `dpl_HU5FoZTyoDCSwgEjqDWMG4UiMYuW`.

## Mise à jour du 15 octobre 2026 — chiffres du flocage agrandis

- Version promue : `dpl_HU5FoZTyoDCSwgEjqDWMG4UiMYuW`, https://wooka-shop-4kpy587uz-hadjfns-projects.vercel.app.
- Numéro de l’aperçu partagé passé de 250 à 300 unités SVG (+20 %), pseudo et position conservés. Changement commun au produit, au panier et aux commandes.
- TypeScript et build Vercel réussis ; contrôle visuel TEST 99 sur ordinateur et mobile 390 px, puis vérification sur le domaine public. Capture : `.local/qa-flock-larger/production.png`.
- Aucun changement des paiements ni migration. Version précédente : `dpl_HYNcHmKhN4YtxwQv2KqmecqxEb7s`.

## Mise à jour du 12 octobre 2026 — proportions du flocage

- Version promue : `dpl_HYNcHmKhN4YtxwQv2KqmecqxEb7s`, https://wooka-shop-3gyxoxh7y-hadjfns-projects.vercel.app.
- Aperçu partagé JerseyBack ajusté d’après la capture TEST 99 : pseudo 90 unités SVG maximum au lieu de 54, numéro 250 au lieu de 270, ligne de base du numéro remontée de 625 à 585. Réduction automatique des pseudos longs conservée dans une zone de 460 unités.
- Police BarcaByRoca et proportions SVG communes au produit, au panier et aux commandes conservées. Aucun changement des données de flocage enregistrées.
- Contrôles : TypeScript, build Vercel/lint/types/précontrôle réussis ; TEST 99 contrôlé sur ordinateur et mobile 390 px, nom de 16 W contenu dans la zone ; rendu public vérifié. Capture : `.local/qa-flock-sizing/production.png`.
- Aucune migration ni changement de configuration des paiements. Version précédente : `dpl_5Dih35UABaKmFFiYFLqDE495bq3N`, https://wooka-shop-gqf0yxd2v-hadjfns-projects.vercel.app.

## Mise à jour du 11 octobre 2026 — boutique à un seul produit

- Version promue : `dpl_5Dih35UABaKmFFiYFLqDE495bq3N`, https://wooka-shop-gqf0yxd2v-hadjfns-projects.vercel.app.
- Boutique dans le menu ordinateur/mobile et le pied de page ouvre directement `/produits/maillot-collector-2026`. Les anciennes URLs `/boutique` et `/en/boutique` redirigent en 307 vers le produit dans la bonne langue ; sitemap et fil d’Ariane ajustés.
- « Flocage offert » près du formulaire et du prix. Mention d’aperçu indicatif et non contractuel sous la visualisation du produit et dans les aperçus partagés du panier et des commandes. FR/EN disponibles.
- Vérifications : TypeScript, build Vercel avec lint/types/précontrôle, redirections FR/EN, rendu mobile 390 px sans débordement, mentions et redirection vérifiées sur le domaine public. Aucune migration et aucun changement des paiements.
- Retour arrière : `dpl_Bt4R6qKxvUvFDaD57SmvzYoZvRyQ`, https://wooka-shop-dq2rzlmtc-hadjfns-projects.vercel.app.
- Audit daté : 1 alerte modérée Next en dépendances de production, plus les 5 alertes de développement déjà documentées. Les deux avis Next concernent respectivement le Pages Router auto-hébergé (Vercel exclu) et une page catch-all à la racine (absente ici : seul le handler API Auth est catch-all). Pas de montée de version dans ce changement ciblé ; patch 15.5.27 signalé par npm à prévoir dans la maintenance. Sources : https://github.com/vercel/next.js/security/advisories/GHSA-4jqv-mc3x-m676 et https://github.com/vercel/next.js/security/advisories/GHSA-mcj8-r9mp-w47p.

**Prochaine publication :** lire d’abord [le dossier de préparation du 7 octobre](RELEASE-READINESS-2026-10-07.md).
Les sections datées ci-dessous décrivent les publications passées.
Le script de build contrôle désormais la configuration avant les migrations,
et exige les prérequis live lorsque `LEGAL_LAUNCH_APPROVED=true`.
Le candidat du 7 octobre a été publié après le feu vert du propriétaire ; les clés Stripe restent locales et de test.

## Mise à jour du 7 octobre 2026 — validation et bandeau

### Accès à l’administration depuis Mon compte

- Publication suivante : `dpl_Bt4R6qKxvUvFDaD57SmvzYoZvRyQ`, https://wooka-shop-dq2rzlmtc-hadjfns-projects.vercel.app, promue sur le domaine public.
- Lien Administration dans la navigation du compte et bloc Gérer la boutique avec accès direct au tableau de bord et aux commandes, réservés au rôle ADMIN fourni par la session serveur. Traductions FR/EN incluses.
- Vérification locale : compte administrateur, navigation mobile et absence des raccourcis pour un client. TypeScript et build Vercel (lint/types/précontrôle) réussis ; aucune migration.
- Compte propriétaire activé : connexion et accès à `/admin/commandes` vérifiés avec sa session existante sur le domaine public. Aucun mot de passe lu ni modifié.
- Version précédente : `dpl_2Sa1WkbqkzYQDwpdGN41S1rbPK9w`.

Accès administrateur : compte de production créé le 7 octobre à la demande du propriétaire, avec l’adresse exacte fournie dans la conversation. Rôle ADMIN vérifié en base ; mot de passe initial à définir par le propriétaire via un jeton SHA-256 à usage unique, valable 30 minutes. Aucun mot de passe de démonstration utilisé ; aucun e-mail envoyé et aucune clé Stripe modifiée. La première connexion reste à vérifier après activation. Aucun secret d’activation n’est consigné dans ce document.

- Publication demandée explicitement : « publie ».
- Déploiement promu : `dpl_2Sa1WkbqkzYQDwpdGN41S1rbPK9w`, READY.
- Domaine : https://wooka-shop.vercel.app ; URL de version : https://wooka-shop-jnqa3t1wj-hadjfns-projects.vercel.app.
- Correctifs du dossier de préparation inclus, avec un espace inférieur proportionnel à la police du bandeau pour conserver la descente du « g » de « légende ».
- 309 tests unitaires réussis ; audit des dépendances de production : 0 vulnérabilité. Les 5 alertes de la chaîne de développement braces restent documentées dans le dossier de préparation ; aucune rétrogradation forcée effectuée.
- Build Vercel, lint, types et précontrôle de configuration réussis. Migrations déjà à jour : aucune migration exécutée.
- Contrôles authentifiés avant promotion : accueil et produit 200, `/dev` 404, API commandes admin 401, ventes fermées.
- Après promotion : 27 contrôles HTTP publics réussis et bandeau vérifié visuellement sur le domaine public. Capture locale : `.local/qa-banner/production.png`.
- `salesReady=false`, `testCheckoutAvailable=false` : encaissements réels non activés, aucune clé Stripe modifiée.
- Version précédente pour retour arrière : https://wooka-shop-1q0jnolmc-hadjfns-projects.vercel.app (`dpl_GFiq1WbdPhPat84TBRjayNmWzfEB`).

## État au 17 septembre 2026

Publié : https://wooka-shop.vercel.app

- Projet Vercel : `hadjfns-projects/wooka-shop`.
- Déploiement : `dpl_51apWQYhKyPb7ANGhbRM6rPgAp19`, état READY.
- Base Neon `wooka-shop-db`, offre gratuite `free_v3`, région Francfort `fra1`.
- Deux migrations Prisma appliquées ; un produit et une collection importés.
- Secrets de session et de panier propres à la production configurés.
- URLs publiques configurées sur le domaine Vercel ci-dessus.
- Aucun compte de démonstration, client ou commande locale importé.
- Compte administrateur de production à créer ; Stripe et Resend non configurés.

L’audit npm signale encore des dépendances à examiner (notamment la chaîne
Prisma/config et PostCSS). Aucune montée de version majeure automatique n’a
été effectuée dans ce déploiement.

## Configuration du projet

- Framework : Next.js ; installation : `npm ci` ; build : `npm run build`.
- `postinstall` génère le client Prisma.
- Aucun fichier `.env` local n’est envoyé : les valeurs sont configurées dans Vercel.
- Utiliser une base distincte pour les previews et la production.

## Variables côté Vercel

- `DATABASE_URL` : connexion PostgreSQL hébergée, fournie par le prestataire.
- `NEXTAUTH_SECRET` et `CART_COOKIE_SECRET` : secrets aléatoires propres au déploiement.
- `NEXTAUTH_URL` et `NEXT_PUBLIC_SITE_URL` : URL HTTPS publique exacte.
- `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` : nécessaires au paiement.
- `RESEND_API_KEY` et `MAIL_FROM` : nécessaires aux notifications réelles.

Les secrets ne doivent jamais être préfixés `NEXT_PUBLIC_`.

## Mise en service

1. Connecter le projet au compte Vercel et créer/configurer la base hébergée.
2. Appliquer les migrations sur cette base avec `npm run prisma:deploy`, en
   fournissant sa connexion uniquement au processus de migration.
3. Importer le catalogue choisi ; créer un administrateur avec des identifiants
   privés. Ne pas exécuter le seed local, qui crée des comptes de test.
4. Définir les variables, puis déployer avec `vercel --prod`.
5. Vérifier l’accueil, les produits, la connexion, les protections admin et le panier.
6. Brancher le webhook Stripe `/api/webhooks/stripe` et tester le cycle complet
   d’une commande avant d’activer les encaissements réels.

Les migrations sont une étape explicite : elles ne sont pas exécutées
à chaque build de preview sur une éventuelle base partagée.

Documentation : https://vercel.com/docs/cli/deploy

Vidéo d’accueil optimisée : 104,7 → 23,4 MiB. Original conservé dans
`../media-originals`, hors du dossier de publication.

## Mise à jour du 28 septembre 2026 — flocage

- Déploiement production READY : `dpl_9T6LTGTHRxvQM83hFX59JxBhNaaH`.
- Migration `20260928000000_order_flocking` appliquée en local et sur Neon production.
- Pseudo/numéro conservés par ligne du panier et de la commande ; les flocages différents ne fusionnent pas.
- Aperçu partagé utilisant l’image fournie et BarcaByRoca dans le panier, la confirmation, le compte client et la préparation admin.
- Checkout personnalisé : prix du catalogue serveur et métadonnées du produit Stripe propres à la session, relues par le webhook ; le panier peut changer sans altérer le flocage commandé.
- Vérifications : build réussi, suite unitaires (186 tests réussis puis test supplémentaire de fusion réussi), panier vérifié en production et confirmation sur une commande synthétique locale supprimée après contrôle.
- Stripe toujours non configuré, ventes désactivées ; aucun paiement réel réalisé.

## Mise à jour du 1er octobre 2026 — Contact et Partenaires

- Publication explicitement demandée par le propriétaire après validation locale.
- Déploiement promu : `dpl_GFiq1WbdPhPat84TBRjayNmWzfEB`, READY.
- URL : https://wooka-shop.vercel.app ; build : https://wooka-shop-1q0jnolmc-hadjfns-projects.vercel.app.
- Contact reprend la capture Shopify : Satoshi, formulaire centré 800 px, nom/prénom, e-mail, objet obligatoire et message. Soumission locale vérifiée, message QA nettoyé.
- Partenaires : Kappa France, Sylical Gear, GXS Racing, textes et destinations du thème Shopify, logos locaux, lien de contact et affichage mobile. Les anciens sponsors fictifs de cette page sont supprimés.
- Correctifs de développement précédents inclus ; migration `20260930120000_checkout_attempts_and_fulfillment` appliquée directement dans Vercel après vérification de ventes désactivées et d’absence de commande/tentative de paiement. Aucun seed exécuté.
- Aucun secret de production exporté localement, aucune clé Stripe modifiée. Encaissements toujours désactivés (`salesReady: false`).
- Build Vercel réussi, lint et types validés ; contrôle navigateur des deux pages sur le domaine public.

### Contrôle des prochaines publications

`vercel.json` lance `scripts/vercel-release.cjs` avant la compilation. Le script
ignore les environnements local/preview et vérifie les migrations en production.
Une migration en attente bloque la publication sans un indicateur explicite.
L’indicateur de cette publication était
`WOOKA_RELEASE_MIGRATION=20260930120000_checkout_attempts_and_fulfillment` ; il
n’autorise que cette migration revue, avec les préconditions ci-dessus. Toute
autre migration ou présence de commandes exige une nouvelle revue. Les secrets
restent dans Vercel et ne sont jamais imprimés par le script.

Procédure utilisée : déploiement `--prod --skip-domain`, vérification authentifiée
via `vercel curl`, puis `vercel promote` après validation. Les versions intermédiaires
non promues ne sont pas la version servie par `wooka-shop.vercel.app`.
