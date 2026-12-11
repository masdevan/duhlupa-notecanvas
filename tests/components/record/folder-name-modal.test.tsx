import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import FolderNameModal from "../../../components/record/folder-name-modal";

describe("FolderNameModal", () => {
  it("submits the entered name without surrounding spaces", () => {
    const onSubmit = vi.fn();
    render(<FolderNameModal onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText("Folder name..."), {
      target: { value: "  Meetings  " },
    });
    fireEvent.click(screen.getByText("Create"));
    expect(onSubmit).toHaveBeenCalledWith("Meetings");
  });

  it("submits on Enter", () => {
    const onSubmit = vi.fn();
    render(<FolderNameModal onSubmit={onSubmit} onCancel={vi.fn()} />);
    const input = screen.getByPlaceholderText("Folder name...");
    fireEvent.change(input, { target: { value: "Ideas" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith("Ideas");
  });

  it("ignores other keys", () => {
    const onSubmit = vi.fn();
    render(<FolderNameModal onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.keyDown(screen.getByPlaceholderText("Folder name..."), {
      key: "a",
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits an empty name so the default can be used", () => {
    const onSubmit = vi.fn();
    render(<FolderNameModal onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText("Create"));
    expect(onSubmit).toHaveBeenCalledWith("");
  });

  it("cancels from the button and from the backdrop", () => {
    const onCancel = vi.fn();
    render(<FolderNameModal onSubmit={vi.fn()} onCancel={onCancel} />);
    fireEvent.click(screen.getByText("Cancel"));
    fireEvent.click(document.querySelector(".fixed.inset-0")!);
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("stays open when the panel itself is clicked", () => {
    const onCancel = vi.fn();
    render(<FolderNameModal onSubmit={vi.fn()} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("dialog", { name: "New folder" }));
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("keeps finger sized fields and buttons on touch screens of any width", () => {
    render(<FolderNameModal onSubmit={vi.fn()} onCancel={vi.fn()} />);
    const targets = [
      screen.getByPlaceholderText("Folder name..."),
      screen.getByText("Cancel"),
      screen.getByText("Create"),
    ];
    for (const target of targets) {
      expect(target).toHaveClass("h-10", "[@media(pointer:fine)]:h-8");
      expect(target.className).not.toMatch(/(^|\s)md:h-/);
    }
    expect(targets[0]).toHaveClass("text-base", "[@media(pointer:fine)]:text-xs");
  });

  it("focuses the input and uses a size that stops iOS zooming", () => {
    render(<FolderNameModal onSubmit={vi.fn()} onCancel={vi.fn()} />);
    const input = screen.getByPlaceholderText("Folder name...");
    expect(input).toHaveFocus();
    expect(input).toHaveClass("text-base");
  });
});
