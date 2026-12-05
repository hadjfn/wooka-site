import { randomBytes, createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword, isPasswordStrongEnough } from "@/lib/password";
import { sendEmail } from "./mailer";
import { ValidationError } from "@/server/errors";
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function requestPasswordReset(email: string, locale: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, email: true, passwordHash: true },
  });
  if (!user?.passwordHash) return;
  const identifier = `password-reset:${user.id}`;
  const token = randomBytes(32).toString("hex");
  const created = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${identifier}))`;
    const recent = await tx.verificationToken.findFirst({
      where: {
        identifier,
        expires: { gt: new Date(Date.now() + 29 * 60_000) },
      },
    });
    if (recent) return false;
    await tx.verificationToken.deleteMany({ where: { identifier } });
    await tx.verificationToken.create({
      data: {
        identifier,
        token: digest(token),
        expires: new Date(Date.now() + 30 * 60_000),
      },
    });
    return true;
  });
  if (!created) return;
  const url = new URL(
    `${locale === "en" ? "/en" : ""}/compte/reinitialiser`,
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  );
  url.searchParams.set("token", token);
  const text =
    locale === "en"
      ? `Reset your Wooka password using this link within 30 minutes:
${url}

If you did not request this, you can ignore this message.`
      : `Pour réinitialiser votre mot de passe Wooka, ouvrez ce lien dans les 30 minutes :
${url}

Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.`;
  const sent = await sendEmail({
    to: user.email,
    subject:
      locale === "en"
        ? "Reset your Wooka password"
        : "Réinitialisation de votre mot de passe Wooka",
    text,
    html: `<p>${locale === "en" ? "Password reset" : "Réinitialisation du mot de passe"}</p><p><a href="${url.toString().replaceAll("&", "&amp;")}">${locale === "en" ? "Reset my password" : "Réinitialiser mon mot de passe"}</a></p><p>30 min.</p>`,
    idempotencyKey: `reset-${digest(token)}`,
  });
  if (!sent)
    await prisma.verificationToken.deleteMany({
      where: { token: digest(token) },
    });
}
export async function resetPassword(token: string, password: string) {
  if (!/^[a-f0-9]{64}$/.test(token))
    throw new ValidationError("Lien invalide ou expiré.");
  if (
    !isPasswordStrongEnough(password) ||
    Buffer.byteLength(password, "utf8") > 72
  )
    throw new ValidationError("Mot de passe invalide.");
  // Rejeter les jetons aléatoires/expirés avant bcrypt, coûteux sur un endpoint public.
  // Le jeton reste revalidé et consommé atomiquement plus bas après le hachage.
  const existing = await prisma.verificationToken.findUnique({
    where: { token: digest(token) },
  });
  if (
    !existing ||
    !existing.identifier.startsWith("password-reset:") ||
    existing.expires <= new Date()
  )
    throw new ValidationError("Lien invalide ou expiré.");
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const record = await tx.verificationToken.findUnique({
      where: { token: digest(token) },
    });
    if (
      !record ||
      !record.identifier.startsWith("password-reset:") ||
      record.expires <= new Date()
    )
      throw new ValidationError("Lien invalide ou expiré.");
    const consumed = await tx.verificationToken.deleteMany({
      where: { token: record.token, expires: { gt: new Date() } },
    });
    if (consumed.count !== 1)
      throw new ValidationError("Lien invalide ou expiré.");
    await tx.user.update({
      where: { id: record.identifier.slice("password-reset:".length) },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
  });
}
