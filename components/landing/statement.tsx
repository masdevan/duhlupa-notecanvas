type Word = { text: string; accent?: boolean };

const WORDS: readonly Word[] = [
  { text: "Your" },
  { text: "notes," },
  { text: "boards," },
  { text: "sketches," },
  { text: "voices" },
  { text: "and" },
  { text: "screens" },
  { text: "never", accent: true },
  { text: "leave", accent: true },
  { text: "this", accent: true },
  { text: "tab.", accent: true },
  { text: "No" },
  { text: "cloud." },
  { text: "No" },
  { text: "login." },
  { text: "Just" },
  { text: "you" },
  { text: "and" },
  { text: "a" },
  { text: "browser." },
];

export default function Statement() {
  return (
    <section data-statement className="border-b border-white/10 px-4 py-20 sm:px-8 md:py-28">
      <p className="landing-display text-balance text-right text-[clamp(2.5rem,7.5vw,8rem)] leading-[1.22]! text-white/80">
        {WORDS.map((word, index) => (
          <span
            key={index}
            data-word
            className={`inline-block pl-[0.25em] ${word.accent ? "text-accent" : ""}`}
          >
            {word.text}
          </span>
        ))}
      </p>
    </section>
  );
}
