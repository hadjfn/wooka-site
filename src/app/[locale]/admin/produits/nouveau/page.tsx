import { requireAdminPage } from "@/server/http/page-guards";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { listCollectionsAdmin } from "@/server/services/admin-catalog";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { ProductForm } from "@/components/admin/ProductForm";

export const metadata: Metadata = {
  title: "Nouveau produit — Admin Wooka",
  robots: { index: false, follow: false },
};

export default async function AdminNewProductPage({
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
      <Link
        href="/admin/produits"
        className="font-heading mb-6 inline-block text-sm font-semibold uppercase underline-offset-2 hover:underline"
      >
        ← {t("productFormBackToList")}
      </Link>

      <AutoFocusHeading className="font-heading mb-8 text-3xl font-bold tracking-wide uppercase">
        {t("productFormNewTitle")}
      </AutoFocusHeading>

      <ProductForm mode="create" collections={collections} />
    </div>
  );
}
