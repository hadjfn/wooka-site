import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();

vi.mock("@/auth", () => ({
  auth: (...args: unknown[]) => authMock(...args),
}));

const { requireAdmin, requireUser } = await import("@/server/http/guards");
const { UnauthorizedError, ForbiddenError } = await import("@/server/errors");

describe("requireUser", () => {
  beforeEach(() => authMock.mockReset());

  it("lève UnauthorizedError si aucune session", async () => {
    authMock.mockResolvedValue(null);
    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("retourne l'utilisateur si la session est valide", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", email: "a@b.com", role: "CUSTOMER" } });
    await expect(requireUser()).resolves.toEqual({ id: "u1", email: "a@b.com", role: "CUSTOMER" });
  });
});

describe("requireAdmin", () => {
  beforeEach(() => authMock.mockReset());

  it("lève UnauthorizedError si non connecté", async () => {
    authMock.mockResolvedValue(null);
    await expect(requireAdmin()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("lève ForbiddenError (403) pour un utilisateur CUSTOMER — jamais un simple masquage frontend", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", email: "customer@wooka.com", role: "CUSTOMER" } });
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("retourne l'utilisateur pour un rôle ADMIN", async () => {
    authMock.mockResolvedValue({ user: { id: "u2", email: "admin@wooka.com", role: "ADMIN" } });
    await expect(requireAdmin()).resolves.toEqual({
      id: "u2",
      email: "admin@wooka.com",
      role: "ADMIN",
    });
  });
});
