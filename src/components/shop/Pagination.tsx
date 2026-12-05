import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Pagination classique numérotée (décision Team Leader — pas d'infinite
 * scroll). Vrais `<a href>` pour navigation clavier et compatibilité SEO
 * (cf. docs/ux/02-plp-collection.md).
 */
export function Pagination({
  currentPage,
  totalPages,
  pathname,
  searchParams,
}: {
  currentPage: number;
  totalPages: number;
  pathname: string;
  searchParams: Record<string, string | undefined>;
}) {
  const t = useTranslations("Shop");

  if (totalPages <= 1) return null;

  function hrefForPage(page: number): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (value && key !== "page") params.set(key, value);
    }
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav
      aria-label="Pagination"
      className="mt-10 flex flex-wrap items-center justify-center gap-2"
    >
      <Link
        href={hrefForPage(Math.max(1, currentPage - 1))}
        aria-label={t("paginationPrev")}
        aria-disabled={currentPage === 1}
        tabIndex={currentPage === 1 ? -1 : undefined}
        className={[
          "border-border flex h-10 w-10 items-center justify-center border",
          currentPage === 1
            ? "pointer-events-none opacity-40"
            : "hover:bg-surface-alt",
        ].join(" ")}
      >
        ‹
      </Link>
      {pages.map((page) => (
        <Link
          key={page}
          href={hrefForPage(page)}
          aria-label={
            page === currentPage
              ? t("paginationCurrent", { page })
              : t("paginationPage", { page })
          }
          aria-current={page === currentPage ? "page" : undefined}
          className={[
            "flex h-10 w-10 items-center justify-center border text-sm font-semibold",
            page === currentPage
              ? "border-primary bg-primary text-white"
              : "border-border hover:bg-surface-alt",
          ].join(" ")}
        >
          {page}
        </Link>
      ))}
      <Link
        href={hrefForPage(Math.min(totalPages, currentPage + 1))}
        aria-label={t("paginationNext")}
        aria-disabled={currentPage === totalPages}
        tabIndex={currentPage === totalPages ? -1 : undefined}
        className={[
          "border-border flex h-10 w-10 items-center justify-center border",
          currentPage === totalPages
            ? "pointer-events-none opacity-40"
            : "hover:bg-surface-alt",
        ].join(" ")}
      >
        ›
      </Link>
    </nav>
  );
}
