export default function LandingFooter() {
  return (
    <footer className="flex items-center justify-between gap-6 border-t border-white/10 bg-base px-4 py-8 sm:px-8">
      <div className="flex items-center gap-2.5">
        <img src="/core/logo.png" alt="" className="h-6 w-6" />
        <span className="landing-display text-lg text-white/80">Duhlupa</span>
      </div>
      <span className="font-mono text-[11px] uppercase tracking-widest text-white/35">
        © {new Date().getFullYear()} Duhlupa
      </span>
    </footer>
  );
}
