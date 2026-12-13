import Link from "next/link";

const WORDS = ["Open", "it."];

export default function Finale() {
  return (
    <section
      data-finale
      className="flex min-h-[80dvh] flex-col justify-center gap-10 overflow-hidden bg-surface px-4 py-20 sm:px-8"
    >
      <h2 className="landing-display flex justify-end gap-[0.18em] text-[clamp(5rem,23vw,28rem)] leading-[1] text-white/80">
        {WORDS.map((word, index) => (
          <span
            key={word}
            data-finale-word
            className={`block ${index === WORDS.length - 1 ? "text-accent" : ""}`}
          >
            {word}
          </span>
        ))}
      </h2>
      <div className="flex flex-wrap justify-end gap-3">
        <Link
          href="/"
          data-finale-action
          className="landing-hidden rounded-sm bg-accent px-6 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-black transition-[filter] hover:brightness-110"
        >
          Launch Duhlupa
        </Link>
        <Link
          href="/kanban"
          data-finale-action
          className="landing-hidden rounded-sm border border-white/20 px-6 py-4 font-mono text-xs uppercase tracking-widest text-white/80 transition-colors hover:border-white/50 hover:text-white"
        >
          Start a board
        </Link>
      </div>
    </section>
  );
}
