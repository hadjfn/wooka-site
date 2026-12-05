import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { LOW_STOCK_THRESHOLD } from "@/server/dto/catalog";

export async function getInventory(
  search = "",
  filter = "all",
  requestedPage = 1,
) {
  const page = Number.isSafeInteger(requestedPage)
    ? Math.max(1, requestedPage)
    : 1;
  const pageSize = 30;
  const where: Prisma.ProductVariantWhereInput = {
    product: { status: "ACTIVE" },
  };
  if (filter === "out") where.stock = 0;
  if (filter === "low") where.stock = { gt: 0, lte: LOW_STOCK_THRESHOLD };
  if (search.trim())
    where.OR = [
      { sku: { contains: search.trim(), mode: "insensitive" } },
      { product: { nameFr: { contains: search.trim(), mode: "insensitive" } } },
      { product: { nameEn: { contains: search.trim(), mode: "insensitive" } } },
    ];
  const active = { product: { status: "ACTIVE" as const } };
  const [rows, total, units, low, out] = await Promise.all([
    prisma.productVariant.findMany({
      where,
      select: {
        id: true,
        productId: true,
        sku: true,
        size: true,
        color: true,
        stock: true,
        product: { select: { nameFr: true, nameEn: true } },
      },
      orderBy: [{ stock: "asc" }, { sku: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.productVariant.count({ where }),
    prisma.productVariant.aggregate({ where: active, _sum: { stock: true } }),
    prisma.productVariant.count({
      where: { ...active, stock: { gt: 0, lte: LOW_STOCK_THRESHOLD } },
    }),
    prisma.productVariant.count({ where: { ...active, stock: 0 } }),
  ]);
  return {
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    units: units._sum.stock ?? 0,
    low,
    out,
  };
}
