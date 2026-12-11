import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ShortcutsModal from "../../../components/draw/shortcuts-modal";

describe("ShortcutsModal", () => {
  it("lists the tool and canvas shortcuts", () => {
    render(<ShortcutsModal onClose={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Shortcuts" })).toBeInTheDocument();
    expect(screen.getByText("Rectangle")).toBeInTheDocument();
    expect(screen.getByText("Space + drag")).toBeInTheDocument();
    expect(screen.getByText("Right click")).toBeInTheDocument();
    expect(screen.getByText("Ctrl + scroll / pinch")).toBeInTheDocument();
  });

  it("closes with the close button and the backdrop", () => {
    const onClose = vi.fn();
    render(<ShortcutsModal onClose={onClose} />);
    fireEvent.click(screen.getByLabelText("Close shortcuts"));
    fireEvent.click(document.querySelector(".fixed.inset-0")!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("uses the themed thin scrollbar instead of the browser default", () => {
    render(<ShortcutsModal onClose={vi.fn()} />);
    expect(screen.getByRole("dialog")).toHaveClass("editor-scroll", "overflow-y-auto");
  });

  it("reserves the scrollbar space on both edges so the padding stays balanced", () => {
    render(<ShortcutsModal onClose={vi.fn()} />);
    expect(screen.getByRole("dialog")).toHaveClass("[scrollbar-gutter:stable_both-edges]");
  });

  it("stays open when the panel itself is clicked", () => {
    const onClose = vi.fn();
    render(<ShortcutsModal onClose={onClose} />);
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });
});
