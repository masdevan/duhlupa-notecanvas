import Link from "next/link";
import ToolShot from "./tool-shot";
import ToolSlant from "./tool-slant";
import { TOOLS, type Tool } from "./tools";

function padIndex(index: number) {
  return String(index + 1).padStart(2, "0");
}

function ToolPanel({ tool, index }: { tool: Tool; index: number }) {
  const Icon = tool.icon;
  const tint = index % 2 === 0 ? "bg-base" : "bg-white/[0.02]";

  return (
    <article
      data-tool-panel
      data-tool={tool.id}
      className={`relative overflow-hidden border-t border-white/10 md:h-full md:w-screen md:shrink-0 md:border-l md:border-t-0 ${tint}`}
    >
      <span
        data-panel-index
        className="landing-display landing-outline pointer-events-none absolute bottom-2 right-6 text-[clamp(8rem,min(20vw,34vh),18rem)] leading-none [--landing-stroke:rgba(255,255,255,0.07)]"
      >
        {padIndex(index)}
      </span>

      <ToolSlant id={tool.id} />

      <div className="relative grid min-h-[34rem] content-center items-center gap-8 p-5 sm:p-8 md:h-full md:gap-10 md:pt-24 lg:grid-cols-[1.25fr_1fr] lg:gap-12 lg:pl-0">
        <div className="mx-auto w-full max-w-xl lg:hidden">
          <ToolShot id={tool.id} aspectRatio="900 / 470" />
        </div>

        <div className="flex flex-col items-end gap-4 text-right lg:col-start-2">
          <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-widest text-white/45">
            <span>{tool.headline}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded border border-white/15 text-accent">
              <Icon size={16} />
            </span>
          </div>
          <h3
            data-panel-title
            className="landing-display text-[clamp(3.75rem,min(9vw,20vh),9rem)] leading-[0.92] text-white/80"
          >
            {tool.name}
          </h3>
          <p className="max-w-md text-sm leading-relaxed text-white/60 md:text-[1rem]">
            {tool.text}
          </p>
          {tool.highlights && (
            <ul className="flex flex-wrap justify-end gap-2">
              {tool.highlights.map((highlight) => (
                <li
                  key={highlight}
                  className="rounded-sm border border-white/12 bg-white/[0.03] px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-white/60"
                >
                  {highlight}
                </li>
              ))}
            </ul>
          )}
          <Link
            href={tool.href}
            className="mt-2 rounded-sm bg-accent px-5 py-3 font-mono text-xs font-semibold uppercase tracking-widest text-black transition-[filter] hover:brightness-110"
          >
            Open {tool.name} →
          </Link>
        </div>
      </div>
    </article>
  );
}

function Intro() {
  return (
    <div className="grid min-h-[30rem] items-center gap-8 border-t border-white/10 p-5 sm:p-8 md:h-full md:w-screen md:shrink-0 md:content-center md:gap-10 md:border-t-0 md:pt-24 lg:grid-cols-2 lg:gap-16">
      <ol className="order-2 divide-y divide-white/10 border-y border-white/10 lg:order-1">
        {TOOLS.map((tool, index) => (
          <li
            key={tool.id}
            className="flex items-baseline gap-4 py-3 font-mono text-xs text-white/55"
          >
            <span className="text-accent">{padIndex(index)}</span>
            <span className="landing-display text-2xl text-white/85 sm:text-3xl">{tool.name}</span>
            <span className="ml-auto hidden text-right sm:block">{tool.headline}</span>
          </li>
        ))}
      </ol>
      <div className="order-1 flex flex-col items-end gap-4 text-right lg:order-2">
        <span className="font-mono text-[11px] uppercase tracking-widest text-white/40">
          [ The toolbox ]
        </span>
        <h2 className="landing-display text-[clamp(3.75rem,min(11vw,22vh),10rem)] leading-[0.92] text-white/80">
          Seven tools<span className="text-accent">.</span>
          <br />
          <span className="landing-outline [--landing-stroke:var(--color-accent)]">One tab.</span>
        </h2>
        <span className="hidden font-mono text-[11px] uppercase tracking-widest text-white/40 md:block">
          Keep scrolling →
        </span>
      </div>
    </div>
  );
}

export default function ToolPanels() {
  return (
    <section
      id="tools"
      data-tools
      className="relative overflow-hidden border-b border-white/10 md:h-dvh"
    >
      <div data-tools-track className="flex flex-col md:h-full md:w-max md:flex-row">
        <Intro />
        {TOOLS.map((tool, index) => (
          <ToolPanel key={tool.id} tool={tool} index={index} />
        ))}
      </div>
    </section>
  );
}
