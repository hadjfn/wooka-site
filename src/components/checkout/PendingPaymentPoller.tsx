"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";

/** Poll briefly for the webhook; delayed payments can be checked again manually. */
export function PendingPaymentPoller() {
  const router = useRouter();
  const en = useLocale() === "en";
  const [waiting, setWaiting] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => router.refresh(), 3000);
    const timeout = setTimeout(() => {
      clearInterval(interval);
      setWaiting(false);
    }, 60000);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [router, attempt]);

  if (waiting) return null;
  return (
    <div className="border-border mt-4 space-y-4 border p-5" role="status">
      <p>
        {en
          ? "Confirmation is taking longer than expected. You can check again or contact us. If your payment was accepted, please do not pay again."
          : "La confirmation prend plus de temps que prévu. Vous pouvez vérifier à nouveau ou nous contacter. Si votre paiement a été accepté, ne payez pas une seconde fois."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Button
          type="button"
          onClick={() => {
            setWaiting(true);
            setAttempt((value) => value + 1);
            router.refresh();
          }}
        >
          {en ? "Check again" : "Vérifier à nouveau"}
        </Button>
        <Link href="/contact" className="underline">
          {en ? "Contact us" : "Nous contacter"}
        </Link>
      </div>
    </div>
  );
}
