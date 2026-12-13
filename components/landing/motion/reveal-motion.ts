import { gsap } from "./register";

export function animateStatement(root: HTMLElement) {
  const section = root.querySelector<HTMLElement>("[data-statement]");
  if (!section) return;

  const words = gsap.utils.toArray<HTMLElement>("[data-word]", section);

  gsap.fromTo(
    words,
    { opacity: 0.12 },
    {
      opacity: 1,
      ease: "none",
      stagger: 0.12,
      scrollTrigger: {
        trigger: section,
        start: "top 90%",
        end: "top 40%",
        scrub: true,
      },
    },
  );
}

export function animateProof(root: HTMLElement) {
  const rows = gsap.utils.toArray<HTMLElement>("[data-proof-row]", root);

  rows.forEach((row) => {
    const content = row.querySelector("[data-proof-content]");
    const bar = row.querySelector("[data-proof-bar]");
    const scrollTrigger = {
      trigger: row,
      start: "top 88%",
      end: "top 45%",
      scrub: true,
    };

    if (content) {
      gsap.fromTo(
        content,
        { x: "28vw", opacity: 0 },
        { x: 0, opacity: 1, ease: "none", scrollTrigger },
      );
    }

    if (bar) {
      gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger });
    }
  });
}

export function animateFinale(root: HTMLElement) {
  const section = root.querySelector<HTMLElement>("[data-finale]");
  if (!section) return;

  const words = gsap.utils.toArray<HTMLElement>("[data-finale-word]", section);
  const actions = gsap.utils.toArray<HTMLElement>("[data-finale-action]", section);

  const timeline = gsap.timeline({
    defaults: { ease: "expo.out" },
    scrollTrigger: { trigger: section, start: "top 55%" },
  });

  timeline
    .fromTo(
      words,
      { x: "70vw", rotate: 8, opacity: 1 },
      { x: 0, rotate: 0, opacity: 1, duration: 1.3, stagger: 0.16 },
    )
    .fromTo(
      actions,
      { y: 40, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.8, stagger: 0.12 },
      "-=0.7",
    );
}
