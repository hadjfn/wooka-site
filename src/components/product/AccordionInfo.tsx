"use client";

import { useId, useState } from "react";
import type { ReactNode } from "react";

interface AccordionSection {
  title: string;
  content: ReactNode;
}

/** Accordéons PDP (description, matière & entretien, livraison & retours). */
export function AccordionInfo({ sections }: { sections: AccordionSection[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();

  return (
    <div className="border-border border-t">
      {sections.map((section, index) => {
        const isOpen = openIndex === index;
        const panelId = `${baseId}-panel-${index}`;
        const buttonId = `${baseId}-button-${index}`;
        return (
          <div key={section.title} className="border-border border-b">
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="font-heading flex w-full items-center justify-between py-4 text-left text-sm font-semibold uppercase focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                {section.title}
                <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
              </button>
            </h3>
            {isOpen && (
              <div id={panelId} role="region" aria-labelledby={buttonId} className="text-foreground pb-4 text-sm">
                {section.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
