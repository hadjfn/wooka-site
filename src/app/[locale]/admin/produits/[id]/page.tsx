import { requireAdminPage } from "@/server/http/page-guards";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import {
  getProductAdmin,
  listCollectionsAdmin,
} from "@/server/services/admin-catalog";
import { NotFoundError } from "@/server/errors";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { ProductForm } from "@/components/admin/ProductForm";
import { VariantsManager } from "@/components/admin/VariantsManager";

export const metadata: Metadata = {
  title: "Modifier un produit — Admin Wooka",
  robots: { index: false, follow: false },
};

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  await requireAdminPage(locale);
  const t = await getTranslations({ locale, namespace: "Admin" });

  const [product, collections] = await Promise.all([
    getProductAdmin(id).catch((error) => {
      if (error instanceof NotFoundError) return null;
      throw error;
    }),
    listCollectionsAdmin(),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <div>
      <Link
        href="/admin/produits"
        className="font-heading mb-6 inline-block text-sm font-semibold uppercase underline-offset-2 hover:underline"
      >
        ← {t("productFormBackToList")}
      </Link>

      <AutoFocusHeading className="font-heading mb-8 text-3xl font-bold tracking-wide uppercase">
        {t("productFormEditTitle", { name: product.nameFr })}
      </AutoFocusHeading>

      <ProductForm mode="edit" product={product} collections={collections} />

      <h2 className="font-heading mt-12 mb-4 text-xl font-bold uppercase">
        {t("productFormSectionVariants")}
      </h2>
      <VariantsManager productId={product.id} variants={product.variants} />
    </div>
  );
}
