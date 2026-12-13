import Link from "next/link";
import ToolShot from "./tool-shot";

const WORDS = ["Write.", "Plan.", "Record.", "Repeat."];

function Cluster() {
  return (
    <div className="hidden grid-cols-2 gap-4 lg:grid xl:gap-5">
      <div data-hero-float className="landing-hidden col-span-2">
        <ToolShot id="kanban" decorative eager />
      </div>
      <div data-hero-float className="landing-hidden">
        <ToolShot id="write" decorative eager aspectRatio="900 / 430" />
      </div>
      <div data-hero-float className="landing-hidden">
        <ToolShot id="record" decorative eager aspectRatio="900 / 430" />
      </div>
    </div>
  );
}

export default function Hero() {
  return (
    <section
      data-hero
      className="relative flex min-h-dvh flex-col overflow-hidden border-b border-white/10 px-4 pb-8 pt-20 sm:px-8"
    >
      <div
        data-hero-fade
        className="landing-hidden flex justify-between pt-3 font-mono text-[11px] uppercase tracking-widest text-white/40"
      >
        <span>[ Pocket workspace ]</span>
        <span>7 tools / 0 accounts</span>
      </div>

      <div className="grid flex-1 items-end gap-8 pt-6 lg:grid-cols-12 lg:gap-6">
        <div className="order-2 flex flex-col gap-8 lg:order-1 lg:col-span-5">
          <Cluster />
          <div data-hero-fade className="landing-hidden max-w-sm">
            <p className="text-sm leading-relaxed text-white/60">
              Notes, tables, boards, sketches, voice memos and screen recordings. All of it
              lives in your browser. Nobody watching, nothing to sign up for.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/"
                className="rounded-sm bg-accent px-5 py-3 font-mono text-xs font-semibold uppercase tracking-widest text-black transition-[filter] hover:brightness-110"
              >
                Open Duhlupa
              </Link>
              <Link
                href="/kanban"
                className="rounded-sm border border-white/20 px-5 py-3 font-mono text-xs uppercase tracking-widest text-white/80 transition-colors hover:border-white/50 hover:text-white"
              >
                Try the kanban
              </Link>
            </div>
          </div>
        </div>

        <h1 className="landing-display order-1 text-right text-[clamp(4rem,min(27vw,21vh),17rem)] leading-[0.92] text-white/80 lg:order-2 lg:col-span-7">
          {WORDS.map((word, index) => (
            <span key={word} data-hero-line className="block overflow-hidden">
              <span
                data-hero-word
                className={`landing-hidden block ${
                  index === WORDS.length - 1
                    ? "landing-outline [--landing-stroke:var(--color-accent)]"
                    : ""
                }`}
              >
                {word}
              </span>
            </span>
          ))}
        </h1>
      </div>
    </section>
  );
}
