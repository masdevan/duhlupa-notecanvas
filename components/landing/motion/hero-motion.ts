import { gsap } from "./register";

export function animateHero(root: HTMLElement) {
  const hero = root.querySelector<HTMLElement>("[data-hero]");
  if (!hero) return;

  const lines = gsap.utils.toArray<HTMLElement>("[data-hero-line]", hero);
  const words = gsap.utils.toArray<HTMLElement>("[data-hero-word]", hero);
  const fades = gsap.utils.toArray<HTMLElement>("[data-hero-fade]", hero);
  const floats = gsap.utils.toArray<HTMLElement>("[data-hero-float]", hero);

  gsap
    .timeline({ defaults: { ease: "expo.out" } })
    .fromTo(
      words,
      { opacity: 1, yPercent: 120, x: "45vw", skewX: -26 },
      { opacity: 1, yPercent: 0, x: 0, skewX: 0, duration: 1.4, stagger: 0.13 },
    )
    .fromTo(
      fades,
      { opacity: 0, y: 36 },
      { opacity: 1, y: 0, duration: 0.9, stagger: 0.12 },
      "-=0.8",
    )
    .fromTo(
      floats,
      { opacity: 0, x: "30vw" },
      { opacity: 1, x: 0, duration: 1.2, stagger: 0.15 },
      "-=1.1",
    );

  gsap.to(lines, {
    x: (index: number) => (index % 2 === 0 ? -1 : 1) * window.innerWidth * 0.16,
    ease: "none",
    scrollTrigger: {
      trigger: hero,
      start: "top top",
      end: "bottom top",
      scrub: true,
    },
  });
}
