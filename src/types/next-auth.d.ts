import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

/**
 * Augmentation des types Auth.js pour exposer `id` et `role` sur
 * `session.user` (nécessaires côté serveur pour le scoping des commandes
 * client et la protection des routes admin — voir src/server/http/guards.ts).
 */
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
    } & DefaultSession["user"];
  }

  interface User {
    sessionVersion?: number;
    role: Role;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    sessionVersion?: number;
    id: string;
    role: Role;
  }
}
