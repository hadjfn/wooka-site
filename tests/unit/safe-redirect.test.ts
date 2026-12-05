import { describe, expect, it } from "vitest";
import { safeAccountRedirect } from "@/lib/safe-redirect";

describe("redirection après connexion", () => {
  it.each([
    undefined,
    "https://outside.test",
    "//outside.test",
    "/\\outside.test",
    "/\n/outside.test",
  ])("rejette %s", (value) => {
    expect(safeAccountRedirect(value)).toBe("/compte");
  });
  it("conserve la destination locale", () => {
    expect(safeAccountRedirect("/compte/commandes/id?x=1")).toBe(
      "/compte/commandes/id?x=1",
    );
  });
});
