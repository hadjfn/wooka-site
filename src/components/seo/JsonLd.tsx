/**
 * Injecte un bloc de données structurées Schema.org en JSON-LD. Le
 * contenu vient toujours de générateurs serveur typés (`src/lib/structured-data.ts`),
 * jamais de données brutes non contrôlées — `JSON.stringify` suffit donc
 * comme échappement (pas d'injection HTML possible via ces champs, dérivés
 * du catalogue et non d'un input utilisateur libre affiché tel quel).
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
       
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
