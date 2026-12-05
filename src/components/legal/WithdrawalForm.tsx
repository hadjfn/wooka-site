"use client";
import { useState, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
export function WithdrawalForm() {
  const key = useRef<string | null>(null);
  const [values, setValues] = useState({
    name: "",
    email: "",
    reference: "",
    message: "",
    website: "",
  });
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    id: string;
    receipt: string;
    emailSent: boolean;
  } | null>(null);
  async function confirm() {
    setBusy(true);
    setError("");
    key.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/retractation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          requestKey: key.current,
          confirmed: true,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Enregistrement impossible.");
      setResult(data);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Enregistrement indisponible. Réessayez plus tard ou utilisez les coordonnées indiquées dans les CGV.",
      );
    } finally {
      setBusy(false);
    }
  }
  function download() {
    if (!result) return;
    const url = URL.createObjectURL(
      new Blob([result.receipt], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `wooka-retractation-${result.id}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (result)
    return (
      <div role="status" className="mt-8 border border-black p-5">
        <h2 className="text-xl font-bold">
          Votre rétractation est enregistrée
        </h2>
        <p className="mt-3">
          {result.emailSent
            ? "Un accusé de réception a été envoyé à votre adresse électronique."
            : "L’envoi du courriel est en attente. Téléchargez votre accusé ci-dessous ; votre déclaration est bien enregistrée et son horodatage est conservé."}
        </p>
        <pre className="my-5 font-sans text-sm break-words whitespace-pre-wrap">
          {result.receipt}
        </pre>
        <Button onClick={download}>Télécharger l’accusé de réception</Button>
      </div>
    );
  return (
    <form
      className="mt-8 space-y-5 border border-neutral-200 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setReview(true);
      }}
    >
      <h2 className="text-xl font-bold">
        {review ? "Vérifiez votre déclaration" : "Renoncer au contrat ici"}
      </h2>
      {error && (
        <p role="alert" className="text-primary">
          {error}
        </p>
      )}
      {!review ? (
        <>
          <p className="text-sm">
            Les champs marqués * sont obligatoires. Vous n’avez pas à justifier
            votre décision.
          </p>
          {(
            [
              ["name", "Nom et prénom *", "text", 160],
              ["email", "E-mail pour recevoir l’accusé *", "email", 254],
              [
                "reference",
                "Commande ou éléments permettant de l’identifier *",
                "text",
                500,
              ],
            ] as const
          ).map(([field, label, type, max]) => (
            <label key={field} className="block">
              {label}
              <input
                name={field}
                required
                type={type}
                maxLength={max}
                autoComplete={
                  field === "name"
                    ? "name"
                    : field === "email"
                      ? "email"
                      : "off"
                }
                value={values[field]}
                onChange={(e) =>
                  setValues({ ...values, [field]: e.target.value })
                }
                className="mt-2 block w-full border border-neutral-400 p-3"
              />
            </label>
          ))}
          <p className="text-sm text-neutral-600">
            Sans numéro de commande, indiquez par exemple les articles et la
            date d’achat. Pour une rétractation partielle, précisez les articles
            et quantités concernés.
          </p>
          <label className="block">
            Précisions (facultatif)
            <textarea
              maxLength={2000}
              value={values.message}
              onChange={(e) =>
                setValues({ ...values, message: e.target.value })
              }
              className="mt-2 block w-full border border-neutral-400 p-3"
            />
          </label>
          <div className="hidden" aria-hidden="true">
            <label>
              Site web
              <input
                tabIndex={-1}
                autoComplete="off"
                value={values.website}
                onChange={(e) =>
                  setValues({ ...values, website: e.target.value })
                }
              />
            </label>
          </div>
          <Button type="submit">Vérifier ma déclaration</Button>
        </>
      ) : (
        <>
          <dl className="space-y-2 break-words">
            <dt className="font-bold">Nom et prénom</dt>
            <dd>{values.name}</dd>
            <dt className="font-bold">Accusé par e-mail</dt>
            <dd>{values.email}</dd>
            <dt className="font-bold">Contrat concerné</dt>
            <dd>{values.reference}</dd>
            {values.message && (
              <>
                <dt className="font-bold">Précisions</dt>
                <dd className="whitespace-pre-wrap">{values.message}</dd>
              </>
            )}
          </dl>
          <p>
            Je notifie ma décision de me rétracter du contrat indiqué ci-dessus.
          </p>
          <div className="flex flex-wrap gap-4">
            <Button type="button" onClick={confirm} disabled={busy}>
              {busy ? "Enregistrement…" : "Confirmer la rétractation"}
            </Button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setReview(false)}
              className="underline"
            >
              Modifier
            </button>
          </div>
        </>
      )}
      <p className="text-sm text-neutral-600">
        Ces informations servent à traiter votre rétractation et à vous en
        accuser réception (contrat et obligations légales). Elles sont
        accessibles à l’équipe habilitée et conservées pour la gestion de vos
        droits.{" "}
        <Link href="/politique-de-confidentialite" className="underline">
          Données personnelles et droits
        </Link>
        .
      </p>
    </form>
  );
}
