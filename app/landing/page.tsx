import type { Metadata } from "next";
import FactsStrip from "../../components/landing/facts-strip";
import Finale from "../../components/landing/finale";
import Hero from "../../components/landing/hero";
import LandingFooter from "../../components/landing/landing-footer";
import LandingNav from "../../components/landing/landing-nav";
import LandingShell from "../../components/landing/landing-shell";
import MarqueeBand from "../../components/landing/marquee-band";
import Proof from "../../components/landing/proof";
import Statement from "../../components/landing/statement";
import ToolPanels from "../../components/landing/tool-panels";

export const metadata: Metadata = {
  title: "Duhlupa | Write, plan and record in one tab",
  description:
    "A private workspace in your browser: notes, tables, kanban boards, drawings, voice memos and screen recordings, with no account and no server.",
};

export default function LandingPage() {
  return (
    <LandingShell>
      <LandingNav />
      <Hero />
      <FactsStrip />
      <MarqueeBand />
      <ToolPanels />
      <Statement />
      <Proof />
      <Finale />
      <LandingFooter />
    </LandingShell>
  );
}
