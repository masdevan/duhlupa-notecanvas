const FACTS = [
  { figure: "7", label: "Tools in one tab" },
  { figure: "0", label: "Accounts to make" },
  { figure: "100%", label: "Stored in your browser" },
  { figure: "1", label: "Click to back it all up" },
];

export default function FactsStrip() {
  return (
    <div className="grid grid-cols-2 border-b border-white/10 md:grid-cols-4">
      {FACTS.map((fact, index) => (
        <div
          key={fact.label}
          className={`flex flex-col items-end gap-1 px-4 py-6 text-right sm:px-8 ${
            index % 2 === 0 ? "border-r border-white/10" : ""
          } ${index < 2 ? "border-b border-white/10 md:border-b-0" : ""} ${
            index === 1 ? "md:border-r" : ""
          }`}
        >
          <span className="landing-display text-4xl text-accent sm:text-5xl">{fact.figure}</span>
          <span className="font-mono text-[11px] uppercase tracking-widest text-white/45">
            {fact.label}
          </span>
        </div>
      ))}
    </div>
  );
}
