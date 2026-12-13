import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CardItem from "../../../components/kanban/card-item";
import CardModal from "../../../components/kanban/card-modal";
import type { KanbanCard, KanbanColumn } from "../../../lib/types";

function makeCard(patch: Partial<KanbanCard> = {}): KanbanCard {
  return {
    id: 1,
    title: "Write spec",
    description: "",
    color: null,
    dueDate: null,
    checklist: [],
    createdAt: 1,
    ...patch,
  };
}

describe("CardItem", () => {
  it("shows only the title for a plain card", () => {
    const { container } = render(<CardItem card={makeCard()} today="2026-03-10" />);
    expect(screen.getByText("Write spec")).toBeInTheDocument();
    expect(container.querySelector("[data-color]")).toBeNull();
    expect(container.querySelector("[data-due]")).toBeNull();
    expect(container.firstElementChild).not.toHaveAttribute("style");
  });

  it("shows color, description, due date and checklist progress", () => {
    const { container } = render(
      <CardItem
        card={makeCard({
          color: "#a4414b",
          description: "Details",
          dueDate: "2026-03-12",
          checklist: [
            { id: 1, text: "a", done: true },
            { id: 2, text: "b", done: false },
          ],
        })}
        today="2026-03-10"
      />,
    );
    expect(container.querySelector("[data-color]")).toHaveAttribute("data-color", "#a4414b");
    expect(screen.getByText("Details")).toBeInTheDocument();
    expect(screen.getByText("12 Mar")).toBeInTheDocument();
    expect(screen.getByText("1/2")).toBeInTheDocument();
    expect(container.querySelector("[data-checklist]")).toHaveAttribute("data-checklist", "open");
  });

  it("uses the card color as its background and keeps the text readable", () => {
    const { container, rerender } = render(
      <CardItem card={makeCard({ color: "#3a8a5f" })} today="2026-03-10" />,
    );
    expect(container.firstElementChild).toHaveStyle({ backgroundColor: "#3a8a5f" });
    expect(container.firstElementChild).toHaveClass("text-white");
    rerender(<CardItem card={makeCard({ color: "#facc15" })} today="2026-03-10" />);
    expect(container.firstElementChild).toHaveClass("text-black");
  });

  it("shows the description under the title", () => {
    render(<CardItem card={makeCard({ description: "First line\nSecond line" })} today="2026-03-10" />);
    expect(screen.getByText(/First line/)).toBeInTheDocument();
  });

  it.each([
    ["2026-03-09", "overdue"],
    ["2026-03-11", "soon"],
    ["2026-03-30", "later"],
  ])("marks a card due %s as %s", (dueDate, status) => {
    const { container } = render(<CardItem card={makeCard({ dueDate })} today="2026-03-10" />);
    expect(container.querySelector("[data-due]")).toHaveAttribute("data-due", status);
  });

  it("marks a finished checklist as done", () => {
    const { container } = render(
      <CardItem
        card={makeCard({ checklist: [{ id: 1, text: "a", done: true }] })}
        today="2026-03-10"
      />,
    );
    expect(container.querySelector("[data-checklist]")).toHaveAttribute("data-checklist", "done");
  });

  it("opens by click and by Enter or Space", () => {
    const onOpen = vi.fn();
    render(<CardItem card={makeCard()} today="2026-03-10" onOpen={onOpen} />);
    const card = screen.getByLabelText("Open card Write spec");
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: "Enter" });
    fireEvent.keyDown(card, { key: " " });
    fireEvent.keyDown(card, { key: "a" });
    expect(onOpen).toHaveBeenCalledTimes(3);
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it("reports the pointer for dragging", () => {
    const onPointerDown = vi.fn();
    render(<CardItem card={makeCard()} today="2026-03-10" onPointerDown={onPointerDown} />);
    fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"));
    expect(onPointerDown).toHaveBeenCalledWith(expect.anything(), 1);
  });

  it("is hidden while it is being dragged", () => {
    render(<CardItem card={makeCard()} today="2026-03-10" hidden />);
    expect(screen.getByLabelText("Open card Write spec")).toHaveClass("hidden");
  });

  it("has no button role as the floating copy", () => {
    const { container } = render(<CardItem card={makeCard()} today="2026-03-10" ghost />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(container.querySelector("[data-card-id]")).toBeNull();
  });
});

describe("CardModal", () => {
  const columns: KanbanColumn[] = [
    { id: 1, name: "To do", color: null, cards: [] },
    { id: 2, name: "Done", color: null, cards: [] },
  ];

  function renderModal(patch: Partial<KanbanCard> = {}, columnColor: string | null = null) {
    const handlers = {
      onChange: vi.fn(),
      onMove: vi.fn(),
      onDelete: vi.fn(),
      onDuplicate: vi.fn(),
      onClose: vi.fn(),
    };
    render(<CardModal card={makeCard(patch)} columnId={1} columns={columns} columnColor={columnColor} {...handlers} />);
    return handlers;
  }

  it("commits an edited title and description when leaving the field", () => {
    const { onChange } = renderModal();
    fireEvent.change(screen.getByLabelText("Card title"), { target: { value: "New name" } });
    fireEvent.blur(screen.getByLabelText("Card title"));
    expect(onChange).toHaveBeenLastCalledWith({ title: "New name" });
    fireEvent.change(screen.getByLabelText("Card description"), { target: { value: "Notes" } });
    fireEvent.blur(screen.getByLabelText("Card description"));
    expect(onChange).toHaveBeenLastCalledWith({ title: "New name", description: "Notes" });
  });

  it("saves pending text and closes with Done, the cross and the backdrop", () => {
    const { onChange, onClose } = renderModal();
    fireEvent.change(screen.getByLabelText("Card description"), { target: { value: "Notes" } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onChange).toHaveBeenCalledWith({ description: "Notes" });
    fireEvent.click(screen.getByLabelText("Close card"));
    fireEvent.click(screen.getByRole("dialog").parentElement as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("does not save when nothing changed", () => {
    const { onChange } = renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("hides the card color when the list sets the color", () => {
    renderModal({ color: "#a4414b" }, "#3b77a8");
    expect(screen.queryByLabelText("Custom color")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Color Green")).not.toBeInTheDocument();
  });

  it("duplicates the card with the text typed so far", () => {
    const { onDuplicate } = renderModal();
    fireEvent.click(screen.getByLabelText("Duplicate card"));
    expect(onDuplicate).toHaveBeenLastCalledWith({});
    fireEvent.change(screen.getByLabelText("Card title"), { target: { value: "Changed" } });
    fireEvent.change(screen.getByLabelText("Card description"), { target: { value: "Notes" } });
    fireEvent.click(screen.getByLabelText("Duplicate card"));
    expect(onDuplicate).toHaveBeenLastCalledWith({ title: "Changed", description: "Notes" });
  });

  it("stays open when clicking inside", () => {
    const { onClose } = renderModal();
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("moves to another list", () => {
    const { onMove } = renderModal();
    expect(screen.getByLabelText("Card list")).toHaveValue("1");
    fireEvent.change(screen.getByLabelText("Card list"), { target: { value: "2" } });
    expect(onMove).toHaveBeenCalledWith(2);
  });

  it("sets and clears the due date", () => {
    const { onChange } = renderModal({ dueDate: "2026-03-10" });
    expect(screen.getByLabelText("Due date")).toHaveValue("2026-03-10");
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "2026-04-01" } });
    expect(onChange).toHaveBeenLastCalledWith({ dueDate: "2026-04-01" });
    fireEvent.click(screen.getByLabelText("Clear due date"));
    expect(onChange).toHaveBeenLastCalledWith({ dueDate: null });
  });

  it("has no clear button without a due date", () => {
    renderModal();
    expect(screen.queryByLabelText("Clear due date")).not.toBeInTheDocument();
  });

  it("picks a preset, a custom color and no color", () => {
    const { onChange } = renderModal({ color: "#a4414b" });
    fireEvent.click(screen.getByLabelText("Color Green"));
    expect(onChange).toHaveBeenLastCalledWith({ color: "#3a8a5f" });
    fireEvent.change(screen.getByLabelText("Custom color"), { target: { value: "#123456" } });
    expect(onChange).toHaveBeenLastCalledWith({ color: "#123456" });
    fireEvent.click(screen.getByLabelText("No color"));
    expect(onChange).toHaveBeenLastCalledWith({ color: null });
  });

  it("edits the checklist", () => {
    const { onChange } = renderModal();
    fireEvent.change(screen.getByLabelText("New checklist item"), { target: { value: "Step" } });
    fireEvent.click(screen.getByText("Add"));
    expect(onChange).toHaveBeenLastCalledWith({
      checklist: [{ id: 1, text: "Step", done: false }],
    });
  });

  it("asks to delete", () => {
    const { onDelete } = renderModal();
    fireEvent.click(screen.getByLabelText("Delete card"));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
