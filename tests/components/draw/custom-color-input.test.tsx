import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CustomColorInput from "../../../components/draw/custom-color-input";

function getInput() {
  return screen.getByLabelText("Custom color", {
    selector: "input",
  }) as HTMLInputElement;
}

describe("CustomColorInput", () => {
  it("starts from the current color", () => {
    render(<CustomColorInput value="#336699" onCommit={vi.fn()} />);
    expect(getInput().value).toBe("#336699");
  });

  it("falls back to white for a value that is not a hex color", () => {
    render(<CustomColorInput value="red" onCommit={vi.fn()} />);
    expect(getInput().value).toBe("#ffffff");
  });

  it("commits the picked color once the change is final", () => {
    const onCommit = vi.fn();
    render(<CustomColorInput value="#336699" onCommit={onCommit} />);
    fireEvent.change(getInput(), { target: { value: "#ff8800" } });
    expect(onCommit).toHaveBeenCalledWith("#ff8800");
  });

  it("does not commit while the color is still being dragged", () => {
    const onCommit = vi.fn();
    render(<CustomColorInput value="#336699" onCommit={onCommit} />);
    fireEvent.input(getInput(), { target: { value: "#ff8800" } });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("uses the latest callback after a rerender", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<CustomColorInput value="#336699" onCommit={first} />);
    rerender(<CustomColorInput value="#336699" onCommit={second} />);
    fireEvent.change(getInput(), { target: { value: "#ff8800" } });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith("#ff8800");
  });
});
