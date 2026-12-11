import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import Waveform from "../../../components/record/waveform";

function barsOf(element: HTMLElement) {
  return Array.from(element.children) as HTMLElement[];
}

describe("Waveform", () => {
  it("draws one bar for every value", () => {
    render(<Waveform bars={[0.2, 0.5, 1]} label="Wave" />);
    expect(barsOf(screen.getByLabelText("Wave"))).toHaveLength(3);
  });

  it("sets the height of every bar from its value", () => {
    render(<Waveform bars={[0.2, 0.5, 1]} label="Wave" />);
    expect(barsOf(screen.getByLabelText("Wave")).map((bar) => bar.style.height)).toEqual([
      "20%",
      "50%",
      "100%",
    ]);
  });

  it("is a labelled image", () => {
    render(<Waveform bars={[0.5]} label="Wave" />);
    expect(screen.getByRole("img", { name: "Wave" })).toBeInTheDocument();
  });

  it("uses red bars", () => {
    render(<Waveform bars={[0.5, 0.5]} label="Live" />);
    expect(
      barsOf(screen.getByLabelText("Live")).every((bar) =>
        bar.classList.contains("bg-red-400"),
      ),
    ).toBe(true);
  });

  it("uses thin bars spread across the width", () => {
    render(<Waveform bars={[0.5]} label="Wave" />);
    const wave = screen.getByLabelText("Wave");
    expect(wave).toHaveClass("justify-between");
    expect(barsOf(wave)[0]).toHaveClass("w-[2px]", "shrink-0");
  });

  it("accepts a custom height", () => {
    render(<Waveform bars={[0.5]} label="Wave" heightClass="h-6" />);
    expect(screen.getByLabelText("Wave")).toHaveClass("h-6");
  });

  it("has a default height", () => {
    render(<Waveform bars={[0.5]} label="Wave" />);
    expect(screen.getByLabelText("Wave")).toHaveClass("h-10");
  });

  it("draws nothing for no bars", () => {
    render(<Waveform bars={[]} label="Wave" />);
    expect(barsOf(screen.getByLabelText("Wave"))).toHaveLength(0);
  });
});
