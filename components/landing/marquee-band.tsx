import { TOOLS } from "./tools";

type MarqueeRowProps = {
  direction: "left" | "right";
  className: string;
  outlined?: boolean;
};

function MarqueeRow({ direction, className, outlined = false }: MarqueeRowProps) {
  const names = TOOLS.map((tool) => tool.name);

  return (
    <div data-marquee={direction} className={`overflow-hidden whitespace-nowrap py-1.5 ${className}`}>
      <div data-marquee-track className="flex w-max">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0" aria-hidden={copy === 1}>
            {names.map((name) => (
              <span
                key={name}
                className={`landing-display flex items-center gap-6 pr-6 text-[clamp(2rem,5vw,4.5rem)] leading-[1.2] ${
                  outlined ? "landing-outline" : ""
                }`}
              >
                {name}
                <span className="text-[0.45em] text-accent">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MarqueeBand() {
  return (
    <div className="border-b border-white/10">
      <MarqueeRow direction="left" className="bg-surface text-white/80" />
      <MarqueeRow
        direction="right"
        outlined
        className="border-t border-white/10 bg-base text-white"
      />
    </div>
  );
}
