import { describe, expect, it } from "vitest";
import { hashPassword, isPasswordStrongEnough, verifyPassword } from "@/lib/password";

describe("hashPassword / verifyPassword", () => {
  it("hash un mot de passe et le vérifie avec succès", async () => {
    const hash = await hashPassword("Sup3rSecret!");
    expect(hash).not.toBe("Sup3rSecret!");
    expect(await verifyPassword("Sup3rSecret!", hash)).toBe(true);
  });

  it("rejette un mot de passe incorrect", async () => {
    const hash = await hashPassword("Sup3rSecret!");
    expect(await verifyPassword("WrongPassword1", hash)).toBe(false);
  });

  it("génère un hash différent à chaque appel (salt aléatoire)", async () => {
    const hashA = await hashPassword("Sup3rSecret!");
    const hashB = await hashPassword("Sup3rSecret!");
    expect(hashA).not.toBe(hashB);
  });
});

describe("isPasswordStrongEnough", () => {
  it("accepte un mot de passe respectant toutes les règles", () => {
    expect(isPasswordStrongEnough("Sup3rSecret")).toBe(true);
  });

  it.each([
    ["trop court", "Sh0rt"],
    ["sans majuscule", "sup3rsecret"],
    ["sans minuscule", "SUP3RSECRET"],
    ["sans chiffre", "SuperSecret"],
  ])("rejette : %s", (_label, password) => {
    expect(isPasswordStrongEnough(password)).toBe(false);
  });
});
