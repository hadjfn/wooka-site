import type { Metadata } from "next";
import { ContactForm } from "@/components/forms/ContactForm";
import styles from "@/components/forms/ContactForm.module.css";
import { buildPageMetadata } from "@/lib/seo";
import { shopifyFont } from "@/lib/shopify-font";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildPageMetadata({
    title: "Contact",
    description:
      locale === "fr"
        ? "Contactez l’équipe Wooka Esport pour toute question sur une commande, un partenariat ou la boutique officielle."
        : "Contact the Wooka Esport team with questions about an order, a partnership or the official store.",
    pathname: "/contact",
    locale,
  });
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <section
      className={`${shopifyFont.className} ${styles.page}`}
      aria-labelledby="contact-title"
    >
      <div className={styles.container}>
        <h1 id="contact-title" className={styles.title}>
          {locale === "en" ? "LET’S GET IN TOUCH" : "ENTRONS EN CONTACT"}
        </h1>
        <ContactForm />
      </div>
    </section>
  );
}
