import { escapeHtml } from "@/lib/legal/request";
import { SOCIALS } from "@/lib/socials";

/**
 * Shared look of the order e-mails: tables and inline styles only, because
 * mail clients ignore stylesheets. Images are served by the shop itself; every
 * message must stay readable when they are blocked.
 */
const RED = "#960a13";
const FONT = "Arial,Helvetica,sans-serif";
const HEADING = `'Barlow Condensed','Arial Narrow',${FONT}`;

export interface EmailItem {
  name: string;
  size: string;
  color: string;
  quantity: number;
  flockName?: string;
  flockNumber?: string;
  /** Already formatted; omitted when the e-mail does not show prices. */
  price?: string;
}

export function emailSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

export function formatEmailPrice(cents: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

export function emailHeading(text: string): string {
  return `<h2 style="margin:0 0 14px;font-family:${HEADING};font-size:20px;line-height:1.2;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;color:#111111;">${escapeHtml(text)}</h2>`;
}

export function emailSection(content: string): string {
  return `<tr><td class="pad" style="padding:28px 40px 0;">${content}</td></tr>`;
}

export function emailButton(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td bgcolor="${RED}" style="background:${RED};"><a href="${escapeHtml(href)}" style="display:inline-block;padding:16px 34px;font-family:${HEADING};font-size:17px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#ffffff;text-decoration:none;">${escapeHtml(label)}</a></td></tr></table>`;
}

/** One card per jersey: the red tile looks like the back of the jersey. */
export function emailItems(items: EmailItem[]): string {
  return items
    .map((item) => {
      const flocked = Boolean(item.flockName || item.flockNumber);
      const tile = flocked
        ? `${item.flockName ? `<div style="font-family:${HEADING};font-size:${item.flockName.length > 9 ? 10 : 13}px;line-height:1.2;font-weight:bold;letter-spacing:1px;color:#ffffff;">${escapeHtml(item.flockName)}</div>` : ""}${item.flockNumber ? `<div style="font-family:${HEADING};font-size:40px;line-height:1.05;font-weight:bold;color:#ffffff;">${escapeHtml(item.flockNumber)}</div>` : ""}`
        : `<div style="font-family:${HEADING};font-size:15px;line-height:1.3;font-weight:bold;letter-spacing:1px;color:#ffffff;">WOOKA</div>`;
      const flocking = [
        item.flockName && `Pseudo : ${item.flockName}`,
        item.flockNumber && `Numéro : ${item.flockNumber}`,
      ]
        .filter(Boolean)
        .join(" · ");
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border:1px solid #eadfdf;background:#fbf8f8;"><tr>
<td width="104" height="88" align="center" valign="middle" bgcolor="${RED}" style="width:104px;height:88px;background:${RED};text-align:center;">${tile}</td>
<td valign="middle" style="padding:12px 14px;font-family:${FONT};font-size:14px;line-height:1.5;color:#444444;"><strong style="color:#111111;">${escapeHtml(item.name)}</strong><br>Taille ${escapeHtml(item.size)} · ${escapeHtml(item.color)} · Quantité ${item.quantity}<br>${flocking ? escapeHtml(flocking) : "Sans flocage"}${item.price ? `<br><strong style="color:${RED};">${escapeHtml(item.price)}</strong>` : ""}</td>
</tr></table>`;
    })
    .join("");
}

/** Progress line: `done` steps are filled with the club's red. */
export function emailSteps(steps: string[], done: number): string {
  const width = Math.floor(100 / steps.length);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${steps
    .map((step, index) => {
      const active = index < done;
      return `<td width="${width}%" align="center" valign="top" style="border-top:4px solid ${active ? RED : "#e4dcdc"};padding:12px 6px 0;font-family:${FONT};font-size:13px;line-height:1.4;color:${active ? "#111111" : "#777777"};${active ? "font-weight:bold;" : ""}">${active ? "&#10003; " : ""}${escapeHtml(step)}</td>`;
    })
    .join("")}</tr></table>`;
}

const PARTNERS = [
  ["Kappa France", "kappa", "https://www.kappa.fr/"],
  ["Sylical Gear", "sylical", "https://sylicalgear.com/en"],
  ["GXS Racing", "gxs", "https://gxs-racing.com/fr/"],
] as const;

export function emailLayout({
  title,
  preheader,
  intro,
  orderNumber,
  sections,
  footnote = "",
  contactEmail,
}: {
  title: string;
  /** Preview text displayed by the inbox next to the subject. */
  preheader: string;
  intro: string;
  orderNumber: string;
  /** Rows built with `emailSection`. */
  sections: string[];
  /** Trusted HTML displayed in small print under the message. */
  footnote?: string;
  contactEmail: string;
}): string {
  const site = emailSiteUrl();
  const link = `color:#ffffff;text-decoration:underline;`;
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${escapeHtml(title)}</title>
<style>@media (max-width:600px){.pad{padding-left:20px !important;padding-right:20px !important}.title{font-size:30px !important}}</style></head>
<body style="margin:0;padding:0;background:#efebeb;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#efebeb" style="background:#efebeb;"><tr><td align="center" style="padding:24px 10px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;">
<tr><td align="center" bgcolor="#2a0406" style="background:#2a0406;padding:26px 20px 20px;"><a href="${site}" style="color:#ffffff;text-decoration:none;font-family:${HEADING};font-size:22px;font-weight:bold;letter-spacing:3px;"><img src="${site}/email/logo-wooka.png" width="72" height="72" alt="" style="display:block;margin:0 auto 8px;border:0;">WOOKA ESPORT</a></td></tr>
<tr><td bgcolor="#2a0406" style="background:#2a0406;"><img src="${site}/email/maillot.jpg" width="600" alt="Maillot collector Wooka Esport 2027" style="display:block;width:100%;height:auto;border:0;color:#ffffff;font-family:${FONT};font-size:14px;"></td></tr>
<tr><td height="6" bgcolor="${RED}" style="height:6px;line-height:6px;font-size:0;background:${RED};">&nbsp;</td></tr>
<tr><td class="pad" align="center" style="padding:34px 40px 0;">
<h1 class="title" style="margin:0 0 12px;font-family:${HEADING};font-size:36px;line-height:1.1;font-weight:bold;text-transform:uppercase;color:#111111;">${escapeHtml(title)}</h1>
<p style="margin:0 0 18px;font-family:${FONT};font-size:16px;line-height:1.6;color:#444444;">${escapeHtml(intro)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td style="border:1px solid ${RED};padding:9px 18px;font-family:${FONT};font-size:14px;color:${RED};">Commande <strong>${escapeHtml(orderNumber)}</strong></td></tr></table>
</td></tr>
${sections.join("\n")}
<tr><td class="pad" style="padding:32px 40px 0;"><p style="margin:0;padding:18px 0 0;border-top:1px solid #eadfdf;font-family:${FONT};font-size:14px;line-height:1.6;color:#444444;text-align:center;">Une question ? Répondez simplement à cet e&#8209;mail.<br>Merci de porter nos couleurs,<br><strong style="color:#111111;">L’équipe Wooka Esport</strong></p></td></tr>
<tr><td class="pad" align="center" style="padding:26px 40px 28px;"><p style="margin:0 0 8px;font-family:${FONT};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#777777;">Nos partenaires</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr>${PARTNERS.map(([name, file, url]) => `<td align="center" style="padding:0 6px;"><a href="${url}" style="color:#777777;font-family:${FONT};font-size:12px;text-decoration:none;"><img src="${site}/email/partenaire-${file}.png" width="128" alt="${name}" style="display:block;width:100%;max-width:128px;height:auto;border:0;"></a></td>`).join("")}</tr></table></td></tr>
<tr><td align="center" bgcolor="#2a0406" style="background:#2a0406;padding:24px 20px;font-family:${FONT};font-size:13px;line-height:1.9;color:#e9d5d6;">${SOCIALS.map(({ label, href }) => `<a href="${href}" style="${link}">${label}</a>`).join(" &nbsp;·&nbsp; ")}<br><a href="${site}" style="${link}">${site.replace(/^https?:\/\//, "")}</a> &nbsp;·&nbsp; <a href="mailto:${escapeHtml(contactEmail)}" style="${link}">${escapeHtml(contactEmail)}</a></td></tr>
</table>
${footnote ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;"><tr><td class="pad" style="padding:24px 40px;font-family:${FONT};font-size:11px;line-height:1.6;color:#6d6565;text-align:left;">${footnote}</td></tr></table>` : ""}
</td></tr></table>
</body></html>`;
}
