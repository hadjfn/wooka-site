import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tests d'inscription client (`registerCustomer` + route
 * `POST /api/auth/register`) : validation, email dupliqué (409), et
 * non-fuite du hash de mot de passe dans la réponse API.
 */

interface FakeUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: "CUSTOMER" | "ADMIN";
}

let users: FakeUser[];
let userIdSeq = 0;

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { email: string } }) => {
        return users.find((u) => u.email === where.email) ?? null;
      }),
      create: vi.fn(async ({ data }: { data: Omit<FakeUser, "id"> }) => {
        const user: FakeUser = { id: `user_${++userIdSeq}`, ...data };
        users.push(user);
        return user;
      }),
    },
  },
}));

const { registerCustomer } = await import("@/server/services/account");
const { ConflictError, ValidationError } = await import("@/server/errors");
const { POST } = await import("@/app/api/auth/register/route");

beforeEach(() => {
  users = [];
  userIdSeq = 0;
});

describe("registerCustomer — service", () => {
  it("crée un compte CUSTOMER avec un mot de passe fort", async () => {
    const user = await registerCustomer({ email: "new@wooka.local", password: "Sup3rSecret", name: "Jean" });

    expect(user.role).toBe("CUSTOMER");
    expect(user.email).toBe("new@wooka.local");
    // Jamais de passwordHash exposé dans le DTO public.
    expect(user).not.toHaveProperty("passwordHash");
  });

  it("normalise l'email (lowercase/trim)", async () => {
    const user = await registerCustomer({ email: "  New@Wooka.LOCAL  ", password: "Sup3rSecret", name: "Jean" });
    expect(user.email).toBe("new@wooka.local");
  });

  it("rejette un email déjà utilisé (ConflictError → 409)", async () => {
    await registerCustomer({ email: "dup@wooka.local", password: "Sup3rSecret", name: "Jean" });

    await expect(
      registerCustomer({ email: "dup@wooka.local", password: "OtherPass1", name: "Marie" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("rejette un mot de passe trop faible (ValidationError → 400)", async () => {
    await expect(
      registerCustomer({ email: "weak@wooka.local", password: "weakpass", name: "Jean" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejette un nom vide", async () => {
    await expect(
      registerCustomer({ email: "noname@wooka.local", password: "Sup3rSecret", name: "   " }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("POST /api/auth/register — route", () => {
  function makeRequest(body: unknown): Request {
    return new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  it("renvoie 201 et jamais le passwordHash dans la réponse", async () => {
    const response = await POST(makeRequest({ email: "route@wooka.local", password: "Sup3rSecret", name: "Jean" }));

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).not.toHaveProperty("passwordHash");
    expect(body).not.toHaveProperty("password");
  });

  it("renvoie 400 pour un email invalide", async () => {
    const response = await POST(makeRequest({ email: "pas-un-email", password: "Sup3rSecret", name: "Jean" }));
    expect(response.status).toBe(400);
  });

  it("renvoie 400 pour un body JSON invalide", async () => {
    const response = await POST(
      new Request("http://localhost/api/auth/register", { method: "POST", body: "{invalid json" }),
    );
    expect(response.status).toBe(400);
  });

  it("renvoie 409 pour un email déjà utilisé", async () => {
    await POST(makeRequest({ email: "exists@wooka.local", password: "Sup3rSecret", name: "Jean" }));
    const response = await POST(makeRequest({ email: "exists@wooka.local", password: "Sup3rSecret", name: "Marie" }));
    expect(response.status).toBe(409);
  });
});
