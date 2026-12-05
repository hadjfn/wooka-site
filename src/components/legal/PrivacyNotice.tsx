"use client";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
export function PrivacyNotice({ account = false }: { account?: boolean }) {
  const en = useLocale() === "en";
  return (
    <p className="text-sm leading-6 text-neutral-600">
      {en
        ? account
          ? "Required information is used to create and manage your account and orders (performance of the contract). "
          : "Required information is used to answer your request (pre-contractual steps or legitimate interest). "
        : account
          ? "Les informations obligatoires servent à créer et gérer votre compte et vos commandes (exécution du contrat). "
          : "Les informations obligatoires servent à répondre à votre demande (démarches précontractuelles ou intérêt légitime). "}
      <Link href="/politique-de-confidentialite" className="underline">
        {en
          ? "Recipients, retention periods and your rights"
          : "Destinataires, durées de conservation et vos droits"}
      </Link>
      . {en ? "No marketing subscription." : "Aucun abonnement publicitaire."}
    </p>
  );
}
