import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/email";
import { verifyPassword } from "@/lib/password";
import { mergeGuestCartIntoAccount } from "@/server/services/account";
import { clearCartCookie } from "@/lib/cart-cookie";
import { logger } from "@/lib/logger";

/**
 * Configuration Auth.js (NextAuth v5 beta).
 *
 * ── Stratégie de session : "jwt" (et pourquoi) ──────────────────────────
 * Le provider Credentials n'est PAS compatible avec la stratégie de session
 * "database" fournie par `@auth/prisma-adapter` : Auth.js ne crée
 * délibérément aucune ligne `Session` en base pour une connexion
 * Credentials (il n'y a pas de compte OAuth fédéré auquel rattacher une
 * session persistante côté adapter, et documenter/valider un mot de passe
 * ne doit jamais transiter par un mécanisme pensé pour des tokens OAuth).
 * C'est un comportement documenté d'Auth.js, pas une limitation de ce
 * projet : https://authjs.dev/getting-started/authentication/credentials
 * → "The Credentials provider only supports JWT sessions."
 *
 * On garde malgré tout `PrismaAdapter` branché : il reste utile pour la
 * gestion des modèles `User`/`Account` (et permettrait d'ajouter un
 * provider OAuth plus tard sans migrer de nouveau le schéma), même si la
 * table `Session` reste inutilisée tant que seul Credentials est actif.
 *
 * La session (JWT signé, cookie httpOnly posé par Auth.js) expose
 * `user.id` et `user.role` via les callbacks `jwt`/`session` ci-dessous —
 * nécessaires pour scoper l'historique de commandes et protéger les routes
 * admin (voir src/server/http/guards.ts).
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
  trustHost: true,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials) {
        const rawEmail = credentials?.email;
        const rawPassword = credentials?.password;

        if (typeof rawEmail !== "string" || typeof rawPassword !== "string") {
          return null;
        }

        const email = normalizeEmail(rawEmail);
        const user = await prisma.user.findUnique({ where: { email } });

        // Message d'erreur volontairement identique que l'email soit
        // inconnu OU que le mot de passe soit invalide (recommandation UX
        // Phase 2 : ne jamais révéler lequel des deux champs est en cause,
        // pour ne pas faciliter l'énumération de comptes existants).
        if (!user || !user.passwordHash) {
          return null;
        }

        const isValid = await verifyPassword(rawPassword, user.passwordHash);
        if (!isValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      if (user?.id) {
        // Fusion best-effort du panier invité → compte à chaque connexion
        // réussie (login classique ET connexion déclenchée par le frontend
        // juste après inscription). Ne bloque jamais la connexion en cas
        // d'échec (voir account.ts).
        await mergeGuestCartIntoAccount(user.id);
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
        token.sessionVersion = user.sessionVersion;
      }
      if (!token.id || typeof token.sessionVersion !== "number") return null;
      const current = await prisma.user.findUnique({
        where: { id: token.id },
        select: { role: true, sessionVersion: true },
      });
      // Révocation immédiate après suppression, réinitialisation du mot de passe
      // ou changement de rôle. Aucune donnée de mot de passe n'entre dans le JWT.
      if (!current || current.sessionVersion !== token.sessionVersion)
        return null;
      token.role = current.role;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
  events: {
    async signOut() {
      await clearCartCookie();
    },
    async signIn({ user }) {
      logger.info("Connexion utilisateur réussie.", { userId: user.id });
    },
  },
});
