import Link from "next/link";

const LINKS = [
  { href: "#tools", label: "Tools" },
  { href: "#proof", label: "Privacy" },
];

export default function LandingNav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-base/80 backdrop-blur-md">
      <div className="flex h-14 items-center justify-between px-4 sm:px-8">
        <Link href="/landing" className="flex items-center gap-2.5">
          <img src="/core/logo.png" alt="" className="h-6 w-6" />
          <span className="landing-display text-xl tracking-wide text-white/80">Duhlupa</span>
        </Link>
        <nav className="flex items-center gap-5 sm:gap-8">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hidden font-mono text-xs uppercase tracking-widest text-white/55 transition-colors hover:text-white sm:block"
            >
              {link.label}
            </a>
          ))}
          <Link
            href="/"
            className="rounded-sm bg-accent px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-widest text-black transition-[filter] hover:brightness-110"
          >
            Open app ↗
          </Link>
        </nav>
      </div>
    </header>
  );
}
