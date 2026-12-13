import { gsap, ScrollTrigger } from "./register";

const BASE_DURATION = 28;
const MAX_BOOST = 9;
const VELOCITY_DIVIDER = 260;

export function animateMarquees(root: HTMLElement) {
  const rows = gsap.utils.toArray<HTMLElement>("[data-marquee]", root);

  const tweens = rows.map((row) => {
    const track = row.querySelector<HTMLElement>("[data-marquee-track]");
    if (!track) return null;
    const reverse = row.dataset.marquee === "right";
    return gsap.fromTo(
      track,
      { xPercent: reverse ? -50 : 0 },
      {
        xPercent: reverse ? 0 : -50,
        duration: BASE_DURATION,
        ease: "none",
        repeat: -1,
      },
    );
  });

  ScrollTrigger.create({
    onUpdate: (self) => {
      const boost = Math.min(Math.abs(self.getVelocity()) / VELOCITY_DIVIDER, MAX_BOOST);
      tweens.forEach((tween) => {
        if (!tween) return;
        tween.timeScale(1 + boost);
        gsap.to(tween, { timeScale: 1, duration: 1.2, ease: "power2.out", overwrite: true });
      });
    },
  });
}
