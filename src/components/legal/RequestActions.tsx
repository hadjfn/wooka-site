"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function RequestActions({
  id,
  acknowledged,
  closed,
}: {
  id: string;
  acknowledged: boolean;
  closed: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function action(action: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/legal-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Échec de la mise à jour.");
      setMessage("Effectué.");
      router.refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-wrap gap-4 text-sm">
      {!acknowledged && (
        <button
          disabled={busy}
          className="border px-3 py-2"
          onClick={() => action("acknowledge")}
        >
          Envoyer l’accusé
        </button>
      )}
      <button
        disabled={busy}
        className="border px-3 py-2"
        onClick={() => action(closed ? "reopen" : "close")}
      >
        {closed ? "Rouvrir" : "Clôturer après traitement"}
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
