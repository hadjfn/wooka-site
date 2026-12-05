import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { AccountSidebar } from "@/components/account/AccountSidebar";

/**
 * Layout du tableau de bord "Mon compte" (`/compte`, `/compte/commandes`,
 * `/compte/commandes/[id]`) — regroupé dans le groupe de routes
 * `(dashboard)` pour ne pas s'appliquer à `/compte/connexion` et
 * `/compte/inscription` (accessibles hors session).
 *
 * Protection SERVEUR (jamais un simple masquage client) : `auth()` est
 * vérifié ici, avant tout rendu de contenu protégé — un visiteur non
 * connecté est redirigé vers `/compte/connexion` avec un `callbackUrl`
 * pour revenir sur la page demandée après connexion.
 */
export default async function AccountDashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await auth();

  if (!session || !session.user) {
    redirect({ href: { pathname: "/compte/connexion" }, locale });
    throw new Error("unreachable");
  }

  return (
    <section className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[200px_1fr]">
      <AccountSidebar isAdmin={session.user.role === "ADMIN"} />
      <div>{children}</div>
    </section>
  );
}
