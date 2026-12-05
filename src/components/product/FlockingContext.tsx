"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
const FlockingContext = createContext<{
  name: string;
  number: string;
  setName: (value: string) => void;
  setNumber: (value: string) => void;
} | null>(null);
export function FlockingProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  return (
    <FlockingContext.Provider value={{ name, number, setName, setNumber }}>
      {children}
    </FlockingContext.Provider>
  );
}
export function useFlocking() {
  const context = useContext(FlockingContext);
  if (!context) throw new Error("FlockingProvider missing");
  return context;
}
