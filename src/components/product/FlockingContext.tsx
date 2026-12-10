"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
const FlockingContext = createContext<{
  name: string;
  number: string;
  setName: (value: string) => void;
  setNumber: (value: string) => void;
  /** Gallery tab: photos (false) or "Flocage et aperçu" (true). */
  preview: boolean;
  setPreview: (value: boolean) => void;
} | null>(null);
export function FlockingProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [preview, setPreview] = useState(false);
  return (
    <FlockingContext.Provider
      value={{ name, number, setName, setNumber, preview, setPreview }}
    >
      {children}
    </FlockingContext.Provider>
  );
}
export function useFlocking() {
  const context = useContext(FlockingContext);
  if (!context) throw new Error("FlockingProvider missing");
  return context;
}

/** Opens the personalization tab and puts the cursor in the name field. */
export function focusFlockingForm() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const input = document.getElementById("flock-name");
      input?.scrollIntoView({ behavior: "smooth", block: "center" });
      input?.focus({ preventScroll: true });
    }),
  );
}
