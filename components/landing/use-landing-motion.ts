"use client";

import { useEffect, type RefObject } from "react";
import { animateHero } from "./motion/hero-motion";
import { animateMarquees } from "./motion/marquee-motion";
import { gsap, ScrollTrigger } from "./motion/register";
import {
  animateFinale,
  animateProof,
  animateStatement,
} from "./motion/reveal-motion";
import { animateTools } from "./motion/tools-motion";

type MotionConditions = { motion: boolean; wide: boolean };

const QUERIES = {
  motion: "(prefers-reduced-motion: no-preference)",
  wide: "(min-width: 768px)",
};

export function useLandingMotion(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const media = gsap.matchMedia();

    media.add(QUERIES, (context) => {
      const { motion, wide } = context.conditions as MotionConditions;
      if (!motion) return;

      animateHero(root);
      animateMarquees(root);
      animateTools(root, wide);
      animateStatement(root);
      animateProof(root);
      animateFinale(root);
    });

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);

    return () => media.revert();
  }, [rootRef]);
}
