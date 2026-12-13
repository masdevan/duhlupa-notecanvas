"use client";

import { useRef, type ReactNode } from "react";
import { useLandingMotion } from "./use-landing-motion";

export default function LandingShell({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLElement>(null);
  useLandingMotion(rootRef);

  return (
    <main ref={rootRef} className="landing-root min-h-dvh overflow-x-clip bg-base text-white">
      <noscript>
        <style>{`[data-hero-word],[data-hero-fade],[data-finale-action]{opacity:1!important}`}</style>
      </noscript>
      {children}
    </main>
  );
}
