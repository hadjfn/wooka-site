import { PrismaClient } from "@prisma/client";

/**
 * Singleton Prisma Client.
 *
 * En développement, Next.js recharge les modules à chaque requête (HMR),
 * ce qui créerait une nouvelle instance de PrismaClient à chaque fois et
 * épuiserait rapidement le pool de connexions PostgreSQL. On la met donc
 * en cache sur `globalThis` en dehors de la production.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
