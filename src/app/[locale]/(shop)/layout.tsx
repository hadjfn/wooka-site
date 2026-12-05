import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

/**
 * Layout du groupe de routes `(shop)` — chrome marchand (header nav +
 * panier, footer) appliqué uniquement aux pages storefront. Ce groupe de
 * routes n'affecte aucune URL (Next.js App Router route groups) : toutes
 * les routes publiques (`/`, `/boutique`, `/produits/[slug]`, `/compte/**`,
 * etc.) restent inchangées. `/admin/**` est en dehors de ce groupe et n'en
 * hérite donc pas.
 */
export default function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Header />
      <main id="main-content">{children}</main>
      <Footer />
    </>
  );
}
