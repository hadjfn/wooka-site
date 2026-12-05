import { z } from "zod";

export const flockingSchema = z.object({
  flockName: z
    .string()
    .trim()
    .toUpperCase()
    .max(16)
    .regex(/^[A-Z0-9 -]*$/)
    .default(""),
  flockNumber: z
    .string()
    .regex(/^[0-9]{0,2}$/)
    .default(""),
});
export type Flocking = z.infer<typeof flockingSchema>;
export function sameFlocking(a: Partial<Flocking>, b: Partial<Flocking>) {
  return (
    (a.flockName ?? "") === (b.flockName ?? "") &&
    (a.flockNumber ?? "") === (b.flockNumber ?? "")
  );
}
export function flockingText(item: Partial<Flocking>) {
  return [
    item.flockName && `Pseudo : ${item.flockName}`,
    item.flockNumber && `Numéro : ${item.flockNumber}`,
  ]
    .filter(Boolean)
    .join(" — ");
}
