import { termsText, withdrawalTemplate } from "@/lib/legal/content";
export function GET(request: Request) {
  const withdrawal =
    new URL(request.url).searchParams.get("document") === "retractation";
  return new Response(withdrawal ? withdrawalTemplate() : termsText(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="wooka-${withdrawal ? "retractation" : "cgv"}.txt"`,
      "Cache-Control": "no-store",
    },
  });
}
