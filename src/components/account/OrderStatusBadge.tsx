import type { OrderStatus } from "@prisma/client";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";

const TONE_BY_STATUS: Record<OrderStatus, "primary" | "neutral" | "success" | "warning"> = {
  PENDING: "warning",
  PAID: "neutral",
  FAILED: "primary",
  CANCELLED: "primary",
  SHIPPED: "neutral",
  DELIVERED: "success",
  REFUNDED: "primary",
};

const LABEL_KEY_BY_STATUS: Record<OrderStatus, string> = {
  PENDING: "statusPending",
  PAID: "statusPaid",
  FAILED: "statusFailed",
  CANCELLED: "statusCancelled",
  SHIPPED: "statusShipped",
  DELIVERED: "statusDelivered",
  REFUNDED: "statusRefunded",
};

/** Badge de statut de commande — texte + couleur, jamais la couleur seule (cf. docs/ux/06-compte-client.md). */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("Account");
  return <Badge tone={TONE_BY_STATUS[status]}>{t(LABEL_KEY_BY_STATUS[status])}</Badge>;
}
