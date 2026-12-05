# Prochaine publication Wooka — préparation du 7 octobre 2026

## Décision

Version candidate validée localement pour les parcours décrits ci-dessous.
**Publication effectuée le 7 octobre après le feu vert « publie ». L’ouverture des ventes réelles n’est pas prête.**
Déploiement `dpl_2Sa1WkbqkzYQDwpdGN41S1rbPK9w` promu et 27 contrôles publics réussis.
Le correctif du « g » dans le bandeau est inclus. Les encaissements réels restent fermés.
Le détail et la référence de retour arrière figurent dans DEPLOYMENT-VERCEL.md.

Production vérifiée en lecture seule avant cette publication le 7 octobre : `wooka-shop.vercel.app`,
déploiement `dpl_GFiq1WbdPhPat84TBRjayNmWzfEB` du 1er octobre, READY.
`salesReady=false`, `/dev` retourne 404, les API admin refusent les visiteurs.
Les métadonnées des variables Vercel ne contiennent toujours pas de variables
Stripe, Resend, livraison ou identité légale. Aucune valeur secrète n’a été exportée.

## Vérifications réussies

| Contrôle | Résultat et portée |
| --- | --- |
| Tests unitaires | 309 réussis, dont 11 nouveaux cas de garde-fous de production |
| Intégrations | 7 réussies avec PostgreSQL réel ; API Stripe simulée dans cette suite |
| Parcours HTTP/DB local | 30 contrôles : inscription, connexion, droits, panier/flocage, stock concurrent, commande privée, expédition/livraison, contact, reset et révocation des sessions |
| Stripe distant de test | Paiement connecté et invité ; refus de carte ; 3D Secure échoué puis réussi ; stock et flocage conservés ; détails dans DEV-VALIDATION.md |
| Compilation optimisée | Réussie, 82 pages, contrôles ESLint et TypeScript réussis |
| HTTP de la version compilée | 27 contrôles : pages FR/EN, accès privés, ventes fermées, `/dev` absent, sitemap/canonical, manifeste et images |
| Mobile 390 px | Contact, Partenaires, formulaire de flocage et navigation : aucun débordement horizontal ; logos partenaires chargés |
| Audit des dépendances publiées | `npm audit --omit=dev` : 0 vulnérabilité signalée au 7 octobre |

Les commandes Stripe de test WK-2026-179798 et WK-2026-819753 restent locales,
avec leurs e-mails capturés et leur stock décrémenté à titre de démonstration.
Ne pas les copier sur la base de production. Les fixtures des suites automatisées
ont été nettoyées par les scripts.

## Corrections incluses

- Retour au panier après annulation : ouverture directe, flocage conservé.
- Focus des titres transactionnels sans déplacement indésirable de la page.
- Relais local reproductible `npm run dev:stripe`, secrets masqués dans les logs.
- Production : les clés de test ne permettent plus d’ouvrir les ventes sur Vercel ;
  un webhook de test signé est refusé avant toute création de commande en production.
- Contrôle `npm run release:check`, intégré au build Vercel avant les migrations.
  Il valide URL, base distante TLS et secrets dédiés ; avec `--launch`, il exige
  aussi configuration de paiement live, expéditeur, identité légale et livraison.
- Image de partage `/opengraph-image` exclue du routage linguistique : sa 404 est corrigée.
- Icône Apple du manifeste corrigée vers `/apple-icon.png`.
- `sharp` 0.35.4 → 0.35.5 et `source-map-js` 1.2.1 → 1.2.2 dans le lockfile.

## Réserves techniques

L’audit complet conserve **5 alertes élevées provenant d’une seule chaîne de
dépendances de développement** : eslint-config-next → plugin Next → fast-glob →
micromatch → braces 3.0.3. La récursion excessive de `braces` n’a pas de version
corrigée publiée au 7 octobre. Le lint reçoit ici les fichiers et motifs du dépôt,
pas les entrées des visiteurs. Ne pas rétrograder Next/ESLint avec `audit fix --force`.
Recontrôler avant publication et consigner la décision si l’alerte persiste.
Source : https://github.com/advisories/GHSA-vfj7-8cjw-p6xm.

Le build émet encore un avertissement `metadataBase` sur la page 404 générée
automatiquement par Next. La recherche dans les HTML compilés ne trouve
`localhost:3000` que dans `_not-found.html` ; les canonicals et images de partage
des pages publiques vérifiées utilisent correctement le domaine public.

Les paiements différés disposent de tests automatisés, mais les moyens de paiement
autres que la carte n’ont pas été validés de bout en bout sur Stripe. Sélectionner
les méthodes autorisées avant ouverture et tester chaque méthode conservée.
Les remboursements et les étiquettes transporteur restent manuels/externe.
Le stock est réservé après paiement : un dépassement concurrent produit une
commande signalée comme à réapprovisionner et bloque son expédition.

## Conditions avant les ventes réelles

| Élément | Action restante |
| --- | --- |
| Vendeur, retours, médiateur | Compléter et valider les champs `LEGAL_*` ; ne pas inventer les informations absentes |
| Livraison | Fixer pays, prix, délais et transporteur ; renseigner `LEGAL_SHIPPING_JSON` et le texte correspondant ; 5 € / France est actuellement une fixture locale |
| Stripe | Après autorisation, configurer les clés live dans Vercel et le webhook HTTPS public dans le bon compte/mode ; vérifier sa version d’API et ses livraisons |
| E-mails | Vérifier le domaine Resend et l’expéditeur réel ; tester réception, reset, confirmation et suivi ; les tests actuels ne prouvent pas la délivrabilité réelle |
| Administration | Vérifier/créer un administrateur de production avec identifiants privés ; aucun compte `@wooka.local` |
| Données | Relire prix, TVA applicable, variantes, stocks, catalogue et contenus réels ; ne jamais lancer le seed de développement en production |
| Sauvegarde | Vérifier la rétention Neon, créer un point de restauration et tester une restauration isolée avant une migration ; non effectué pendant cette préparation |
| Exploitation | Prévoir surveillance des webhooks en erreur, confirmations non envoyées, commandes à réapprovisionner et demandes Contact dans `/admin/juridique` |

Les contrôles de configuration valident la présence et la forme des valeurs.
Ils ne prouvent pas l’authenticité des informations légales, la validité d’une clé,
le rattachement du webhook au bon compte, ni la vérification DNS de l’expéditeur.

## Procédure au prochain feu vert

1. Refaire l’audit, les tests et le build : les résultats de ce document sont datés.
   Conserver une copie des sources et du lockfile, excluant `.env*` (hors exemple),
   `.local`, `.vercel`, `node_modules` et `.next`. Le candidat local est archivé dans
   `.local/releases/` avec somme SHA-256 ; ce n’est pas une sauvegarde de la base.
2. Vérifier que `.vercel/project.json` cible bien `hadjfns-projects/wooka-shop`.
   Lire DEPLOYMENT-VERCEL.md. Garder `LEGAL_LAUNCH_APPROVED=false` pour une simple
   mise à jour du site avec ventes fermées. Ne pas exporter les secrets Vercel.
3. Si une préproduction hébergée est nécessaire, utiliser une base et des secrets
   distincts, Stripe test et un domaine de test. Ne jamais activer WOOKA_DEV_MODE
   sur Vercel. Les commandes locales ne doivent pas être transférées.
4. Pour publier après autorisation, construire sans déplacer le domaine :

   ```bash
   npx vercel deploy --prod --skip-domain --yes --scope hadjfns-projects
   ```

   Le build appelle le précontrôle puis vérifie les migrations. Aucune nouvelle
   migration n’est ajoutée par ce candidat. Ne pas réutiliser l’ancien indicateur
   WOOKA_RELEASE_MIGRATION : toute nouvelle migration exige sa propre revue.
5. Vérifier le déploiement protégé avec `vercel curl` (authentification CLI), les
   pages, le catalogue, les accès privés et `/api/legal/status`. Ne pas désactiver
   la protection du déploiement pour les tests. La commande `npm run test:release`
   fonctionne sur une URL accessible, par défaut le serveur compilé local :

   ```bash
   npm run test:release -- http://localhost:3001
   ```

6. Après vérification, déplacer le domaine vers l’URL exacte retournée :

   ```bash
   npx vercel promote <URL_DU_CANDIDAT> --yes --scope hadjfns-projects
   ```

7. Relancer les vérifications publiques ; surveiller les erreurs. Pour activer
   les ventes, compléter les conditions ci-dessus, obtenir le feu vert spécifique,
   définir les variables réelles puis LEGAL_LAUNCH_APPROVED=true et redéployer.
   Le build déclenche alors automatiquement le contrôle `--launch`.

Documentation officielle : https://vercel.com/docs/cli/promote.

## Retour arrière

Avant publication, relever l’ID et l’URL de la version publique immédiatement
précédente (la référence du 1er octobre peut devenir obsolète). Si la publication
doit être annulée, utiliser `vercel rollback <URL_PRECEDENTE>` sur le même projet,
puis vérifier le domaine et les accès. Vérifier la disponibilité du rollback dans
le plan Vercel avant l’opération ; alternative revue : promouvoir le déploiement
précédent compatible. Documentation : https://vercel.com/docs/cli/rollback.

Un retour arrière du code ne restaure pas la base, n’annule pas un paiement et ne
rembourse pas un client. Si un incident touche les paiements, fermer les nouvelles
ventes et continuer à traiter les notifications des paiements déjà engagés.
Ne jamais restaurer aveuglément une sauvegarde en supprimant des commandes récentes.

## Relancer le développement

`npm run dev` et `npm run dev:stripe` doivent rester ouverts dans deux terminaux.
`npm run dev:check` contrôle les clés sans les afficher. La configuration locale
de test a été conservée ; l’atelier et les e-mails sont sur http://localhost:3000/dev.
