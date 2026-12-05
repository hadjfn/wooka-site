import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextAuthConfig } from "next-auth";

const state = vi.hoisted(() => ({
  config: null as NextAuthConfig | null,
  findUser: vi.fn(),
  clearCookie: vi.fn(),
}));
vi.mock("next-auth", () => ({
  default: (config: NextAuthConfig) => {
    state.config = config;
    return {};
  },
}));
vi.mock("next-auth/providers/credentials", () => ({
  default: (config: unknown) => config,
}));
vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: state.findUser } },
}));
vi.mock("@/lib/cart-cookie", () => ({ clearCartCookie: state.clearCookie }));
vi.mock("@/server/services/account", () => ({
  mergeGuestCartIntoAccount: vi.fn(),
}));
await import("@/auth");
const jwt = state.config!.callbacks!.jwt!;

describe("validation de session à chaque requête", () => {
  beforeEach(() => {
    state.findUser.mockReset();
    state.clearCookie.mockClear();
  });
  it("révoque une session après changement de mot de passe", async () => {
    state.findUser.mockResolvedValue({ role: "CUSTOMER", sessionVersion: 2 });
    const result = await jwt({
      token: { id: "u", role: "CUSTOMER", sessionVersion: 1 },
    } as Parameters<typeof jwt>[0]);
    expect(result).toBeNull();
  });
  it("prend en compte immédiatement la révocation du rôle administrateur", async () => {
    state.findUser.mockResolvedValue({ role: "CUSTOMER", sessionVersion: 1 });
    const result = await jwt({
      token: { id: "u", role: "ADMIN", sessionVersion: 1 },
    } as Parameters<typeof jwt>[0]);
    expect(result?.role).toBe("CUSTOMER");
    expect(state.findUser).toHaveBeenCalledWith({
      where: { id: "u" },
      select: { role: true, sessionVersion: true },
    });
  });
  it("rejette une session d'un compte supprimé", async () => {
    state.findUser.mockResolvedValue(null);
    expect(
      await jwt({
        token: { id: "u", role: "CUSTOMER", sessionVersion: 1 },
      } as Parameters<typeof jwt>[0]),
    ).toBeNull();
  });
  it("rejette les anciens jetons sans version", async () => {
    expect(
      await jwt({ token: { id: "u", role: "CUSTOMER" } } as Parameters<
        typeof jwt
      >[0]),
    ).toBeNull();
  });
  it("retire le cookie panier à la déconnexion", async () => {
    await state.config!.events!.signOut!({ token: null });
    expect(state.clearCookie).toHaveBeenCalledTimes(1);
  });
});
