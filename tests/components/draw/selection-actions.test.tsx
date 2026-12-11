import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import SelectionActions from "../../../components/draw/selection-actions";

describe("SelectionActions", () => {
  it("offers duplicate and delete", () => {
    const onDuplicate = vi.fn();
    const onDelete = vi.fn();
    render(<SelectionActions onDuplicate={onDuplicate} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText("Duplicate selection"));
    fireEvent.click(screen.getByLabelText("Delete selection"));
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("is only shown on touch screens", () => {
    render(<SelectionActions onDuplicate={vi.fn()} onDelete={vi.fn()} />);
    const bar = screen.getByRole("toolbar", { name: "Selection actions" });
    expect(bar).toHaveClass("hidden");
    expect(bar).toHaveClass("[@media(pointer:coarse)]:flex");
  });

  it("uses finger sized buttons", () => {
    render(<SelectionActions onDuplicate={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByLabelText("Duplicate selection")).toHaveClass(
      "h-10",
      "w-10",
    );
    expect(screen.getByLabelText("Delete selection")).toHaveClass("h-10", "w-10");
  });
});
