# Wooka Shop

Boutique e-commerce officielle de **Wooka Esport** (maillots collector,
merchandising) — conversion du thème Shopify (Liquid, famille Horizon) vers
une application autonome **Next.js 15 + Stripe**.

La boutique dispose du catalogue, du panier, des comptes clients, de Stripe
Checkout et d’un espace administrateur. Le thème Shopify de référence est
conservé dans `../wooka_site` ; l’application autonome se trouve ici.

## Avancement au 7 octobre 2026

- Catalogue bilingue FR/EN, fiches produits, panier et comptes clients.
- Stripe Checkout validé sur le compte Stripe de test : paiement connecté et invité, refus de carte, échec puis succès 3D Secure, notifications, stock et flocage.
- Flocage conservé du formulaire à la commande et dans les e-mails.
- Réinitialisation du mot de passe, révocation des anciennes sessions et contrôle des droits serveur.
- Atelier `/dev` : configuration de test et boîte locale des e-mails.
- Rapport, couverture des tests et limites : [DEV-VALIDATION.md](docs/DEV-VALIDATION.md).
- Prochaine publication, blocages et retour arrière : [préparation du 7 octobre](docs/RELEASE-READINESS-2026-10-07.md).
- Back-office : produits, variantes, collections, commandes et file d’expédition.
- **Nouveau : `/admin/stock`** — recherche produit/SKU, filtres rupture/stock faible,
  indicateurs globaux, pagination et ajustement des quantités.
- Protection des ajustements par comparaison atomique du stock : une modification
  concurrente provoque une erreur 409 et ne doit pas être écrasée.
- Les expéditions actuelles sont manuelles : saisie d’un numéro de suivi.
  Aucun achat ni génération d’étiquette transporteur n’est intégré.

### À terminer avant la mise en production

1. Après le feu vert du propriétaire, configurer les clés de production et le
   webhook public, puis valider la configuration avant l’ouverture des ventes.
2. Choisir le transporteur, les pays et les tarifs de livraison définitifs ;
   intégrer les étiquettes si nécessaire.
3. Configurer Resend et un domaine d’envoi vérifié pour les e-mails.
4. Implémenter les remboursements Stripe si souhaité :
   un changement manuel de statut ne constitue pas un remboursement bancaire.
5. Valider les contenus commerciaux et légaux, les données réelles, les sauvegardes
   et l’hébergement. Les comptes de démonstration ne doivent pas être utilisés en production.

## Apparence du thème Shopify

La référence reste `../wooka_site` (thème inchangé). L’application reprend
le logo blanc et l’en-tête transparent sur la vidéo d’accueil, l’ordre des
sections actives, leurs séparateurs et le pied de page à quatre colonnes.
Les coordonnées et les destinations sociales proviennent du footer Shopify.
La recherche de l’en-tête interroge maintenant les noms FR/EN et les SKU ;
le sélecteur de langue permet de passer de FR à EN.

Les polices actuelles sont hébergées localement : Inter pour le texte, Barlow
Condensed pour les titres et Barca By Roca pour le pseudo/numéro du maillot.
Les fichiers de référence Shopify sont conservés sans modification.

## Stack

- **Framework** : Next.js 15 (App Router) + React 19 + TypeScript strict
- **Style** : Tailwind CSS v4 (tokens de design system Wooka : couleurs,
  polices, rayons à 0)
- **i18n** : next-intl (`fr` par défaut, `en` disponible) — routing
  `[locale]`, préfixe `as-needed`
- **Base de données** : PostgreSQL + Prisma ORM
- **Auth** : Auth.js (NextAuth v5) +
  `@auth/prisma-adapter`
- **Paiement** : Stripe Checkout Sessions
- **Qualité** : ESLint (flat config, `eslint-config-next` + `eslint-config-prettier`),
  Prettier + `prettier-plugin-tailwindcss`

## Prérequis

- Node.js 22 (version 22.12 minimum) ou 24, et npm 11.20.0
- Docker (pour PostgreSQL en local)

## Démarrage rapide

```bash
npx --yes npm@11.20.0 ci
# Sur une nouvelle installation seulement : ne pas écraser un .env existant.
cp -n .env.example .env
# Renseigner NEXTAUTH_SECRET et CART_COOKIE_SECRET avec deux secrets aléatoires.
npm run dev:setup
npm run dev
```

`dev:setup` refuse une base distante, attend PostgreSQL, applique les migrations
locales et ajoute les données de démonstration manquantes sans effacer les données
existantes. PostgreSQL et le serveur de développement écoutent uniquement sur
cet ordinateur. `WOOKA_DEV_MODE=true` est réservé au développement local.

Ouvrir [l’atelier de test](http://localhost:3000/dev) pour vérifier la configuration
et lire les e-mails capturés. Sans clés Stripe de test, la boutique et le
back-office fonctionnent, mais le bouton de paiement reste bloqué.

Pour les paiements de test, installer la CLI officielle Stripe
(`brew install stripe/stripe-cli/stripe` sur macOS), renseigner
`STRIPE_SECRET_KEY` dans `.env`, puis garder `npm run dev:stripe` ouvert dans
un second terminal. Ce script configure automatiquement le secret de signature
local et relaie les confirmations vers l’application ; il refuse la production.
Les deux processus (`npm run dev` et `npm run dev:stripe`) doivent rester actifs.

L'application est disponible sur [http://localhost:3000](http://localhost:3000)
(`/` et `/fr` → français par défaut, `/en` → anglais).

## Scripts disponibles

| Commande                   | Description                                                |
| -------------------------- | ---------------------------------------------------------- |
| `npm run dev:setup`        | Prépare la base locale sans supprimer les données          |
| `npm run dev:check`        | Vérifie la configuration sans afficher les secrets         |
| `npm run dev:stripe`       | Configure et lance le relais Stripe de test local          |
| `npm run release:check`    | Contrôle de configuration avant publication, sans écriture |
| `npm run release:check -- --launch` | Vérifie les prérequis de configuration des ventes réelles |
| `npm run test:release`     | 27 contrôles HTTP de la version compilée (port 3001)       |
| `npm test`                 | Tests unitaires                                            |
| `npm run test:integration` | Transactions et notifications Stripe avec PostgreSQL local |
| `npm run test:smoke`       | Parcours HTTP complet, serveur local démarré               |
| `npm run dev`              | Serveur de développement (Turbopack)                       |
| `npm run build`            | Build de production (Turbopack)                            |
| `npm run start`            | Démarre le serveur en mode production                      |
| `npm run lint`             | Vérifie le code avec ESLint                                |
| `npm run format`           | Formate le code avec Prettier                              |
| `npm run format:check`     | Vérifie le formatage sans modifier les fichiers            |
| `npm run prisma:generate`  | Régénère le client Prisma                                  |
| `npm run prisma:migrate`   | Crée/applique une migration Prisma (dev)                   |
| `npm run prisma:studio`    | Ouvre Prisma Studio                                        |

## Structure du projet

```
src/
  app/
    [locale]/         # Routes internationalisées (layout + pages)
    globals.css        # Design tokens Tailwind (couleurs, polices, radius=0)
  components/
    ui/                 # Composants UI génériques réutilisables
    layout/             # Header, footer, drawer panier, etc.
  i18n/
    routing.ts          # Locales supportées (fr par défaut, en)
    navigation.ts        # Link / useRouter / usePathname localisés
    request.ts           # Chargement des messages par locale
  lib/
    prisma.ts            # Singleton Prisma Client
  server/
    actions/             # Server actions
    services/             # Services métier
  middleware.ts           # Middleware next-intl (détection/redirection de locale)
messages/
  fr.json, en.json        # Traductions
prisma/
  schema.prisma           # Catalogue, comptes, commandes et événements Stripe
docker-compose.yml         # PostgreSQL de dev
```

## Design system

Les tokens ci-dessous sont reproduits fidèlement depuis
`config/settings_data.json` du thème Shopify de référence, et exposés comme
variables Tailwind (`bg-primary`, `text-primary`, `bg-surface`,
`bg-surface-alt`, `border-border`, `font-heading`, `font-sans`) dans
`src/app/globals.css` :

- Couleur primaire : `#a42325` (hover `#780406`)
- Fond principal : `#ffffff` / fond alterné : `#f1f1f1`
- Texte : `#000000`, bordures : `#e6e6e6`
- Police de corps : **Inter** — titres : **Barlow Condensed** — flocage : **Barca By Roca**
- Rayons de bordure : **0 partout** (forcé globalement via les tokens
  `--radius-*` de Tailwind v4)
- Panier : type **drawer**

## Comptes de test

Le script `prisma/seed.ts` crée (de façon idempotente) deux comptes de
**démonstration locale uniquement** — à ne jamais utiliser en production :

| Rôle     | Email                | Mot de passe |
| -------- | -------------------- | ------------ |
| ADMIN    | `admin@wooka.local`  | `admin123`   |
| CUSTOMER | `client@wooka.local` | `client123`  |

Les mots de passe sont hashés via `hashPassword` (bcryptjs, voir
`src/lib/password.ts`), la même fonction que celle utilisée par le flux
d'inscription réel de l'application.

## Variables d'environnement

Voir `.env.example` pour la liste complète et les commentaires associés
(`DATABASE_URL`, `NEXTAUTH_URL`/`NEXTAUTH_SECRET`, `STRIPE_*`,
`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_DEFAULT_LOCALE`). Les clés Stripe ne sont
pas encore disponibles : elles seront fournies par l'utilisateur ultérieurement
(mode test en premier).

## Notes

- Aucun dépôt Git n'est initialisé dans ce projet à ce stade.
- Les ajustements de stock sont journalisés ; un historique persistant des mouvements reste à ajouter.
