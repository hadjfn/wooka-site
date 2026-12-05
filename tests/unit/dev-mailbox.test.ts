import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { sendEmail } from "@/server/services/mailer";
import { listDevEmails } from "@/server/services/dev-mailbox";
let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "wooka-mail-test-"));
  vi.spyOn(process, "cwd").mockReturnValue(directory);
  vi.stubEnv("WOOKA_DEV_MODE", "true");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("DATABASE_URL", "postgresql://t:t@localhost:5433/test");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
  vi.stubEnv("RESEND_API_KEY", "re_never_send");
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await rm(directory, { recursive: true, force: true });
});
const mail = {
  to: "client@example.invalid",
  subject: "Commande de test",
  text: "Flocage WOOKA 07",
  html: "<p>Test</p>",
  idempotencyKey: "order-test",
};
it("captures a durable, idempotent mail without contacting Resend", async () => {
  expect(await sendEmail(mail)).toBe(true);
  expect(await sendEmail(mail)).toBe(true);
  const captured = await listDevEmails();
  expect(captured).toHaveLength(1);
  expect(captured[0].text).toBe("Flocage WOOKA 07");
  expect(fetch).not.toHaveBeenCalled();
});
it("fails closed if dev mode points to a hosted database", async () => {
  vi.stubEnv("DATABASE_URL", "postgresql://t:t@production.example/db");
  expect(await sendEmail(mail)).toBe(false);
  expect(await listDevEmails()).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
});
