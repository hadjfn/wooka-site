import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireAdmin } from "@/server/http/guards";
import { ForbiddenError, UnauthorizedError } from "@/server/errors";

/** Chaque page protège ses propres lectures : un layout persistant ne suffit pas. */
export async function requireAdminPage(locale?: string) {
  const resolvedLocale = locale ?? (await getLocale());
  try {
    return await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError)
      redirect({ href: "/compte/connexion", locale: resolvedLocale });
    if (error instanceof ForbiddenError)
      redirect({ href: "/compte", locale: resolvedLocale });
    throw error;
  }
}
