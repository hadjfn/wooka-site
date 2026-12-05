"use client";
import { useEffect, useRef } from "react";

/** Content stays visible without JavaScript and when reduced motion is requested. */
export function Reveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!element || preference.matches || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        element.classList.add("reveal-visible");
        observer.disconnect();
      }
    }, { threshold: 0.08 });
    element.classList.add("reveal-ready");
    observer.observe(element);
    return () => { observer.disconnect(); element.classList.remove("reveal-ready"); };
  }, []);
  return <div ref={ref} className="home-reveal">{children}</div>;
}
