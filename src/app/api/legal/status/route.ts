import { isLocalDevMode, missingTestConfig } from "@/lib/dev-mode";
import { salesReady } from "@/lib/legal/config";
import { shippingConfig } from "@/lib/legal/shipping";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    {
      salesReady: salesReady(),
      mode: isLocalDevMode() ? "test" : "live",
      testCheckoutAvailable: isLocalDevMode() && salesReady(),
      missingTestConfig: isLocalDevMode() ? missingTestConfig() : [],
      shippingZones: shippingConfig()?.zones ?? [],
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
