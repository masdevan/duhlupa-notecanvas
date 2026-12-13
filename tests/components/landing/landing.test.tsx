import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import LandingPage, { metadata } from "../../../app/landing/page";
import FactsStrip from "../../../components/landing/facts-strip";
import Finale from "../../../components/landing/finale";
import Hero from "../../../components/landing/hero";
import LandingFooter from "../../../components/landing/landing-footer";
import LandingNav from "../../../components/landing/landing-nav";
import MarqueeBand from "../../../components/landing/marquee-band";
import Proof from "../../../components/landing/proof";
import Statement from "../../../components/landing/statement";
import ToolShot from "../../../components/landing/tool-shot";
import ToolPanels from "../../../components/landing/tool-panels";
import { TOOLS } from "../../../components/landing/tools";

vi.mock("../../../components/landing/use-landing-motion", () => ({
  useLandingMotion: vi.fn(),
}));

describe("landing page", () => {
  it("has a title and description for search", () => {
    expect(String(metadata.title)).toContain("Duhlupa");
    expect(metadata.description).toBeTruthy();
  });

  it("shows the headline one word per line", () => {
    const { container } = render(<LandingPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Write.Plan.Record.Repeat.");
    expect(container.querySelectorAll("[data-hero-line]")).toHaveLength(4);
  });

  it("has a section for every anchor in the menu", () => {
    const { container } = render(<LandingPage />);
    const anchors = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .filter((href): href is string => href?.startsWith("#") ?? false);
    expect(new Set(anchors)).toEqual(new Set(["#tools", "#proof"]));
    for (const anchor of new Set(anchors)) {
      expect(container.querySelector(anchor)).not.toBeNull();
    }
  });

  it("marks every section the animations look for", () => {
    const { container } = render(<LandingPage />);
    for (const hook of [
      "[data-hero]",
      "[data-hero-float]",
      "[data-panel-visual]",
      "[data-marquee]",
      "[data-tools]",
      "[data-tools-track]",
      "[data-statement]",
      "[data-proof-row]",
      "[data-finale]",
    ]) {
      expect(container.querySelector(hook), hook).not.toBeNull();
    }
  });
});

describe("hero", () => {
  it("opens the app and the kanban", () => {
    render(<Hero />);
    expect(screen.getByRole("link", { name: "Open Duhlupa" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Try the kanban" })).toHaveAttribute("href", "/kanban");
  });
});

describe("tools", () => {
  it("lists the kanban board first and every tool once", () => {
    expect(TOOLS[0].id).toBe("kanban");
    expect(new Set(TOOLS.map((tool) => tool.id)).size).toBe(TOOLS.length);
    expect(TOOLS.map((tool) => tool.href)).toEqual([
      "/kanban",
      "/",
      "/table",
      "/draw",
      "/record",
      "/screen",
      "/gallery",
    ]);
  });

  it("gives a numbered panel to each tool, linked to its page", () => {
    const { container } = render(<ToolPanels />);
    const panels = container.querySelectorAll("[data-tool-panel]");
    expect(panels).toHaveLength(TOOLS.length);
    TOOLS.forEach((tool, index) => {
      const panel = container.querySelector(`[data-tool="${tool.id}"]`) as HTMLElement;
      expect(within(panel).getByText(String(index + 1).padStart(2, "0"))).toBeInTheDocument();
      expect(within(panel).getByRole("link", { name: `Open ${tool.name} →` })).toHaveAttribute(
        "href",
        tool.href,
      );
    });
  });

  it("lists what each tool can do", () => {
    const { container } = render(<ToolPanels />);
    for (const tool of TOOLS) {
      expect(tool.highlights?.length).toBeGreaterThan(2);
      const panel = container.querySelector(`[data-tool="${tool.id}"]`) as HTMLElement;
      for (const highlight of tool.highlights ?? []) {
        expect(within(panel).getByText(highlight)).toBeInTheDocument();
      }
    }
  });

  it("opens with a numbered list of every tool", () => {
    const { container } = render(<ToolPanels />);
    const list = container.querySelector("ol") as HTMLElement;
    expect(within(list).getAllByRole("listitem")).toHaveLength(TOOLS.length);
  });

  it("shows a real screenshot of each tool with a description", () => {
    const { container } = render(<ToolPanels />);
    for (const tool of TOOLS) {
      const panel = container.querySelector(`[data-tool="${tool.id}"]`) as HTMLElement;
      const image = within(panel).getByRole("img");
      expect(image).toHaveAttribute("src", `/landing/${tool.id}.png`);
      expect(image.getAttribute("alt")).not.toBe("");
    }
  });

  it("hides decorative screenshots from screen readers", () => {
    const { container } = render(<ToolShot id="kanban" decorative />);
    const image = container.querySelector("img") as HTMLImageElement;
    expect(image).toHaveAttribute("alt", "");
    expect(image).toHaveAttribute("aria-hidden", "true");
  });
});

describe("marquee", () => {
  it("runs in both directions and hides the copy from screen readers", () => {
    const { container } = render(<MarqueeBand />);
    const rows = container.querySelectorAll("[data-marquee]");
    expect(Array.from(rows).map((row) => (row as HTMLElement).dataset.marquee)).toEqual([
      "left",
      "right",
    ]);
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });
});

describe("statement and proof", () => {
  it("shows the four facts", () => {
    render(<FactsStrip />);
    expect(screen.getByText("Tools in one tab")).toBeInTheDocument();
    expect(screen.getByText("Accounts to make")).toBeInTheDocument();
    expect(screen.getByText("Stored in your browser")).toBeInTheDocument();
    expect(screen.getByText("Click to back it all up")).toBeInTheDocument();
  });

  it("splits the statement into words and highlights the promise", () => {
    const { container } = render(<Statement />);
    const words = container.querySelectorAll("[data-word]");
    expect(words.length).toBeGreaterThan(10);
    const accents = Array.from(words)
      .filter((word) => word.className.includes("text-accent"))
      .map((word) => word.textContent);
    expect(accents).toEqual(["never", "leave", "this", "tab."]);
  });

  it("states the three privacy facts", () => {
    render(<Proof />);
    expect(screen.getByText("Accounts")).toBeInTheDocument();
    expect(screen.getByText("Servers")).toBeInTheDocument();
    expect(screen.getByText("Backup file")).toBeInTheDocument();
  });
});

describe("finale and navigation", () => {
  it("ends with two ways in", () => {
    render(<Finale />);
    expect(screen.getByRole("link", { name: "Launch Duhlupa" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Start a board" })).toHaveAttribute("href", "/kanban");
  });

  it("opens the app from the top bar", () => {
    render(<LandingNav />);
    expect(screen.getByRole("link", { name: "Open app ↗" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Tools" })).toHaveAttribute("href", "#tools");
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "#proof");
  });

  it("shows the brand and the year in the footer without tool links", () => {
    render(<LandingFooter />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByText(new RegExp(String(new Date().getFullYear())))).toBeInTheDocument();
  });
});
