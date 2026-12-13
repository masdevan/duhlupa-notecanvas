import { gsap } from "./register";

export function animateTools(root: HTMLElement, wide: boolean) {
  const section = root.querySelector<HTMLElement>("[data-tools]");
  const track = root.querySelector<HTMLElement>("[data-tools-track]");
  if (!section || !track) return;

  const panels = gsap.utils.toArray<HTMLElement>("[data-tool-panel]", track);

  if (!wide) {
    panels.forEach((panel) => {
      const title = panel.querySelector("[data-panel-title]");
      if (!title) return;
      gsap.from(title, {
        x: "45vw",
        opacity: 0,
        duration: 1.1,
        ease: "expo.out",
        scrollTrigger: { trigger: panel, start: "top 80%" },
      });
    });
    return;
  }

  const distance = () => track.scrollWidth - window.innerWidth;

  const slide = gsap.to(track, {
    x: () => -distance(),
    ease: "none",
    scrollTrigger: {
      trigger: section,
      pin: true,
      scrub: 0.8,
      start: "top top",
      end: () => `+=${distance()}`,
      invalidateOnRefresh: true,
      anticipatePin: 1,
    },
  });

  panels.forEach((panel) => {
    const title = panel.querySelector("[data-panel-title]");
    const visual = panel.querySelector("[data-panel-visual]");
    const index = panel.querySelector("[data-panel-index]");

    const reveal = (target: Element, from: string) =>
      gsap.fromTo(
        target,
        { x: from },
        {
          x: 0,
          ease: "none",
          scrollTrigger: {
            trigger: panel,
            containerAnimation: slide,
            start: "left 95%",
            end: "left 20%",
            scrub: true,
          },
        },
      );

    if (title) reveal(title, "26vw");
    if (visual) {
      gsap.fromTo(
        visual,
        { scale: 1.3 },
        {
          scale: 1,
          ease: "none",
          scrollTrigger: {
            trigger: panel,
            containerAnimation: slide,
            start: "left 95%",
            end: "left 20%",
            scrub: true,
          },
        },
      );
    }

    if (index) {
      gsap.fromTo(
        index,
        { x: "10vw" },
        {
          x: "-4vw",
          ease: "none",
          scrollTrigger: {
            trigger: panel,
            containerAnimation: slide,
            start: "left right",
            end: "right left",
            scrub: true,
          },
        },
      );
    }
  });
}
