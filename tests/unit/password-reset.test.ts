import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type TokenRecord = { identifier: string; token: string; expires: Date };
let records: TokenRecord[];
let user: {
  id: string;
  email: string;
  passwordHash: string | null;
  sessionVersion: number;
} | null;
const sendMock = vi.fn();
const hashMock = vi.fn(async (value: string) => `hashed:${value}`);
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const rawToken = "a".repeat(64);
vi.mock("@/server/services/mailer", () => ({
  sendEmail: (...args: unknown[]) => sendMock(...args),
}));
vi.mock("@/lib/password", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/password")>();
  return { ...original, hashPassword: (value: string) => hashMock(value) };
});
vi.mock("@/lib/prisma", () => {
  const tx = {
    $queryRaw: vi.fn(async () => []),
    user: {
      findUnique: vi.fn(
        async ({ where }: { where: { email?: string; id?: string } }) =>
          user && (where.email === user.email || where.id === user.id)
            ? user
            : null,
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { passwordHash: string; sessionVersion: { increment: number } };
        }) => {
          if (!user || user.id !== where.id) throw new Error("Missing user");
          user.passwordHash = data.passwordHash;
          user.sessionVersion += data.sessionVersion.increment;
          return user;
        },
      ),
    },
    verificationToken: {
      findUnique: vi.fn(
        async ({ where }: { where: { token: string } }) =>
          records.find((r) => r.token === where.token) ?? null,
      ),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { identifier: string; expires: { gt: Date } };
        }) =>
          records.find(
            (r) =>
              r.identifier === where.identifier && r.expires > where.expires.gt,
          ) ?? null,
      ),
      deleteMany: vi.fn(
        async ({
          where,
        }: {
          where: {
            identifier?: string;
            token?: string;
            expires?: { gt: Date };
          };
        }) => {
          const before = records.length;
          records = records.filter(
            (r) =>
              !(
                (!where.identifier || r.identifier === where.identifier) &&
                (!where.token || r.token === where.token) &&
                (!where.expires || r.expires > where.expires.gt)
              ),
          );
          return { count: before - records.length };
        },
      ),
      create: vi.fn(async ({ data }: { data: TokenRecord }) => {
        records.push(data);
        return data;
      }),
    },
  };
  return {
    prisma: {
      ...tx,
      $transaction: async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
    },
  };
});
const { requestPasswordReset, resetPassword } =
  await import("@/server/services/password-reset");
const { POST, PATCH } = await import("@/app/api/auth/password-reset/route");
function request(method: string, body: unknown, origin?: string) {
  return new Request("http://localhost/api/auth/password-reset", {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(origin ? { origin } : {}),
    },
    body: JSON.stringify(body),
  });
}
function validRecord(overrides: Partial<TokenRecord> = {}): TokenRecord {
  return {
    identifier: "password-reset:u",
    token: digest(rawToken),
    expires: new Date(Date.now() + 30 * 60_000),
    ...overrides,
  };
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-30T12:00:00Z"));
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  records = [];
  user = {
    id: "u",
    email: "client@example.test",
    passwordHash: "old-hash",
    sessionVersion: 3,
  };
  sendMock.mockReset().mockResolvedValue(true);
  hashMock.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("demande de réinitialisation", () => {
  it("n'enregistre que le SHA256 du jeton et envoie un lien local valable 30 minutes", async () => {
    await requestPasswordReset(" CLIENT@EXAMPLE.TEST ", "en");
    expect(records).toHaveLength(1);
    const mail = sendMock.mock.calls[0][0];
    const token = mail.text.match(/token=([a-f0-9]{64})/)?.[1];
    expect(token).toHaveLength(64);
    expect(records[0].token).toBe(digest(token));
    expect(records[0].token).not.toBe(token);
    expect(records[0].expires.getTime() - Date.now()).toBe(30 * 60_000);
    expect(mail.text).toContain(
      "http://localhost:3000/en/compte/reinitialiser",
    );
  });
  it("ne régénère ni ne renvoie le lien durant la minute de temporisation", async () => {
    await requestPasswordReset(user!.email, "fr");
    const stored = records[0].token;
    await requestPasswordReset(user!.email, "fr");
    expect(records[0].token).toBe(stored);
    expect(sendMock).toHaveBeenCalledTimes(1);
  });
  it("invalide le lien antérieur lors d'une nouvelle demande après la temporisation", async () => {
    await requestPasswordReset(user!.email, "fr");
    const stored = records[0].token;
    vi.setSystemTime(new Date(Date.now() + 61_000));
    await requestPasswordReset(user!.email, "fr");
    expect(records).toHaveLength(1);
    expect(records[0].token).not.toBe(stored);
    expect(sendMock).toHaveBeenCalledTimes(2);
  });
  it("supprime un lien non envoyé pour permettre une nouvelle tentative", async () => {
    sendMock.mockResolvedValue(false);
    await requestPasswordReset(user!.email, "fr");
    expect(records).toHaveLength(0);
  });
  it("retourne la même réponse pour un compte connu et inconnu", async () => {
    const known = await POST(request("POST", { email: user!.email }));
    const unknown = await POST(
      request("POST", { email: "unknown@example.test" }),
    );
    expect(known.status).toBe(unknown.status);
    expect(await known.json()).toEqual(await unknown.json());
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(known.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("nouveau mot de passe", () => {
  it("une seule tentative concurrente peut consommer le même jeton", async () => {
    records.push(validRecord());
    const results = await Promise.allSettled([
      resetPassword(rawToken, "FirstStrong8"),
      resetPassword(rawToken, "SecondStrong9"),
    ]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter(result => result.status === "rejected")).toHaveLength(1);
    expect(user!.sessionVersion).toBe(4);
    expect(records).toHaveLength(0);
  });

  it("consomme une seule fois le jeton, remplace le hash et révoque les anciennes sessions", async () => {
    records.push(validRecord());
    await resetPassword(rawToken, "StrongPass8");
    expect(user!.passwordHash).toBe("hashed:StrongPass8");
    expect(user!.sessionVersion).toBe(4);
    expect(records).toHaveLength(0);
    await expect(resetPassword(rawToken, "Different9")).rejects.toThrow(
      /invalide ou expiré/,
    );
    expect(user!.sessionVersion).toBe(4);
    expect(hashMock).toHaveBeenCalledTimes(1);
  });
  it.each(["missing", "expired", "other-purpose"])(
    "rejette %s avant tout calcul bcrypt",
    async (kind) => {
      if (kind === "expired")
        records.push(validRecord({ expires: new Date(Date.now() - 1) }));
      if (kind === "other-purpose")
        records.push(validRecord({ identifier: "email-verification:u" }));
      await expect(resetPassword(rawToken, "StrongPass8")).rejects.toThrow(
        /invalide ou expiré/,
      );
      expect(hashMock).not.toHaveBeenCalled();
      expect(user!.sessionVersion).toBe(3);
    },
  );
  it("refuse aussi un jeton qui expire pendant le calcul du hash", async () => {
    records.push(validRecord({ expires: new Date(Date.now() + 1) }));
    hashMock.mockImplementationOnce(async () => {
      vi.setSystemTime(new Date(Date.now() + 2));
      return "new-hash";
    });
    await expect(resetPassword(rawToken, "StrongPass8")).rejects.toThrow(
      /invalide ou expiré/,
    );
    expect(user!.passwordHash).toBe("old-hash");
    expect(user!.sessionVersion).toBe(3);
  });
  it.each([
    "short",
    "lowercaseonly1",
    "UPPERCASEONLY1",
    "MissingNumbers",
    `Aa1${"é".repeat(35)}`,
  ])(
    "refuse les mots de passe faibles ou dépassant 72 octets",
    async (password) => {
      records.push(validRecord());
      await expect(resetPassword(rawToken, password)).rejects.toThrow(
        /Mot de passe invalide/,
      );
      expect(records).toHaveLength(1);
      expect(hashMock).not.toHaveBeenCalled();
    },
  );
  it("la route refuse une origine extérieure et les corps trop longs", async () => {
    const external = await PATCH(
      request(
        "PATCH",
        { token: rawToken, password: "StrongPass8" },
        "https://outside.test",
      ),
    );
    const tooLarge = await POST(request("POST", { email: "x".repeat(5000) }));
    expect(external.status).toBe(400);
    expect(tooLarge.status).toBe(400);
    expect(hashMock).not.toHaveBeenCalled();
    expect(sendMock).not.toHaveBeenCalled();
  });
});
