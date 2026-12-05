import { requireAdminPage } from "@/server/http/page-guards";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { listCollectionsAdmin } from "@/server/services/admin-catalog";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { CollectionsManager } from "@/components/admin/CollectionsManager";

export const metadata: Metadata = {
  title: "Collections — Admin Wooka",
  robots: { index: false, follow: false },
};

export default async function AdminCollectionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAdminPage(locale);
  const t = await getTranslations({ locale, namespace: "Admin" });
  const collections = await listCollectionsAdmin();

  return (
    <div>
      <AutoFocusHeading className="font-heading mb-8 text-3xl font-bold tracking-wide uppercase">
        {t("collectionsTitle")}
      </AutoFocusHeading>

      <CollectionsManager collections={collections} />
    </div>
  );
}
