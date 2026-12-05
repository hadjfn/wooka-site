import { redirect } from "@/i18n/navigation";
import { COLLECTOR_JERSEY_SLUG } from "@/lib/collector-jersey";

/** The shop currently sells a single jersey, so open its product page directly. */
export default async function ShopPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect({ href: `/produits/${COLLECTOR_JERSEY_SLUG}`, locale });
}
