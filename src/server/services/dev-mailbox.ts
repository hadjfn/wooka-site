import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { isLocalDevMode } from "@/lib/dev-mode";
import type { SendEmailInput } from "./mailer";
export interface DevEmail extends SendEmailInput {
  id: string;
  createdAt: string;
}
const directory = () => path.join(process.cwd(), ".local", "mail");
/** Captures only local development mail. Does not call a delivery provider. */
export async function captureDevEmail(input: SendEmailInput) {
  if (!isLocalDevMode()) throw new Error("Local mail is disabled");
  const id = input.idempotencyKey
    ? createHash("sha256").update(input.idempotencyKey).digest("hex")
    : randomUUID();
  await mkdir(directory(), { recursive: true, mode: 0o700 });
  const message: DevEmail = {
    ...input,
    id,
    createdAt: new Date().toISOString(),
  };
  try {
    await writeFile(
      path.join(directory(), `${id}.json`),
      JSON.stringify(message),
      { flag: "wx", mode: 0o600 },
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
}
export async function listDevEmails(): Promise<DevEmail[]> {
  if (!isLocalDevMode()) return [];
  let names: string[];
  try {
    names = await readdir(directory());
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const emails = await Promise.all(
    names
      .filter((n) => /^[a-f0-9-]+\.json$/.test(n))
      .map(
        async (n) =>
          JSON.parse(
            await readFile(path.join(directory(), n), "utf8"),
          ) as DevEmail,
      ),
  );
  return emails
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 100);
}
