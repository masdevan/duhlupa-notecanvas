const PROOFS = [
  {
    figure: "0",
    label: "Accounts",
    text: "Open the page and start. No email, no password, no onboarding.",
  },
  {
    figure: "0",
    label: "Servers",
    text: "Everything sits in your browser's own storage, not on someone else's machine.",
  },
  {
    figure: "1",
    label: "Backup file",
    text: "Export it all in one click and import it anywhere. Videos and boards included.",
  },
];

export default function Proof() {
  return (
    <section id="proof" className="border-b border-white/10">
      <div className="flex justify-between px-4 py-4 font-mono text-[11px] uppercase tracking-widest text-white/40 sm:px-8">
        <span>[ Privacy ]</span>
        <span>Your data, your browser</span>
      </div>
      {PROOFS.map((proof) => (
        <div
          key={proof.label}
          data-proof-row
          className="group relative overflow-hidden border-t border-white/10 transition-colors duration-300 hover:bg-white/[0.025]"
        >
          <div
            data-proof-content
            className="flex flex-col items-end gap-2 px-4 py-6 sm:px-8 md:flex-row-reverse md:items-center md:justify-between md:gap-10 md:py-8"
          >
            <div className="flex items-baseline gap-4">
              <span className="landing-display text-[clamp(4.5rem,13vw,12rem)] text-white/80 transition-colors duration-300 group-hover:text-accent">
                {proof.figure}
              </span>
              <span className="landing-display text-[clamp(1.75rem,4.5vw,4rem)] text-white/70">
                {proof.label}
              </span>
            </div>
            <p className="max-w-xs text-right text-sm leading-relaxed text-white/55 md:text-left">
              {proof.text}
            </p>
          </div>
          <div
            data-proof-bar
            className="absolute inset-x-0 bottom-0 h-px origin-right bg-white/35"
          />
        </div>
      ))}
    </section>
  );
}
