import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "@/server/services/mailer";

const message = {
  to: "client@example.com",
  subject: "Commande",
  html: "<p>Merci</p>",
  text: "Merci",
};

function sentBody(fetchMock: ReturnType<typeof vi.fn>) {
  const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

describe("mailer reply-to", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubEnv("WOOKA_DEV_MODE", "false");
    vi.stubEnv("RESEND_API_KEY", "re_test_key_1234567890");
    vi.stubEnv("MAIL_FROM", "Wooka Esport <commandes@wookaesport.fr>");
    fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends replies to MAIL_REPLY_TO", async () => {
    vi.stubEnv("MAIL_REPLY_TO", "wookaesport@gmail.com");
    expect(await sendEmail(message)).toBe(true);
    expect(sentBody(fetchMock).reply_to).toBe("wookaesport@gmail.com");
  });

  it("falls back to the legal contact e-mail", async () => {
    vi.stubEnv("MAIL_REPLY_TO", "");
    vi.stubEnv("LEGAL_CONTACT_EMAIL", "contact@example.org");
    await sendEmail(message);
    expect(sentBody(fetchMock).reply_to).toBe("contact@example.org");
  });

  it("omits reply_to when no valid address is configured", async () => {
    vi.stubEnv("MAIL_REPLY_TO", "pas-une-adresse");
    await sendEmail(message);
    expect(sentBody(fetchMock)).not.toHaveProperty("reply_to");
  });
});
