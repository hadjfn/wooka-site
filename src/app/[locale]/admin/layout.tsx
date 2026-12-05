import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

/**
 * Layout back-office — protection SERVEUR stricte (jamais un simple
 * masquage CSS/JS) : `auth()` est vérifié ici, avant tout rendu, pour
 * TOUTES les routes `/admin/**`.
 *
 * - Non connecté → redirection vers `/compte/connexion`.
 * - Connecté mais rôle ≠ ADMIN → redirection vers `/compte` (jamais un 403
 *   qui laisserait deviner l'existence de la zone admin — même logique de
 *   non-révélation que côté API, voir `requireAdmin` dans guards.ts).
 *
 * Volontairement distinct du header/footer boutique : pas de header public
 * ni de panier ici, l'admin est un outil interne (cf. docs/ux/07-back-office-admin.md).
 * `/admin/**` est hors du groupe de routes `(shop)` (voir
 * `[locale]/(shop)/layout.tsx`), donc aucun header/footer marchand n'est
 * monté en amont de cette zone.
 */
export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Admin" });
  const session = await auth();

  if (!session || !session.user) {
    redirect({ href: { pathname: "/compte/connexion" }, locale });
    throw new Error("unreachable");
  }

  if (session.user.role !== "ADMIN") {
    redirect({ href: { pathname: "/compte" }, locale });
  }

  return (
    <div className="bg-surface border-border border-t">
      <div className="border-border border-b px-4 py-4 sm:px-6 lg:px-8">
        <p className="font-heading text-lg font-bold uppercase">{t("sidebarTitle")}</p>
        <p className="text-foreground/70 text-sm">
          {t("connectedAs", { name: session.user.name ?? session.user.email ?? "" })}
        </p>
      </div>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[220px_1fr] lg:px-8">
        <AdminSidebar />
        <div>{children}</div>
      </div>
    </div>
  );
}
