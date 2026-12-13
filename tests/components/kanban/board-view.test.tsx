import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import BoardView from "../../../components/kanban/board-view";
import { addBoard, addCard, createKanbanState, updateCard } from "../../../lib/kanban";
import { TOUCH_HOLD_MS } from "../../../lib/kanban-drag";
import type { KanbanBoard } from "../../../lib/types";

function makeBoard(): KanbanBoard {
  let state = addBoard(createKanbanState(), "Work", 1);
  state = addCard(state, 1, 1, "Write spec", 1);
  state = addCard(state, 1, 1, "Review code", 1);
  state = addCard(state, 1, 2, "Ship it", 1);
  state = updateCard(state, 1, 3, { color: "#a4414b", description: "go live" });
  return state.boards[0];
}

function handlers() {
  return {
    onFilterChange: vi.fn(),
    onAddColumn: vi.fn(),
    onRenameColumn: vi.fn(),
    onMoveColumn: vi.fn(),
    onColorColumn: vi.fn(),
    onClearColumn: vi.fn(),
    onDeleteColumn: vi.fn(),
    onAddCard: vi.fn(),
    onOpenCard: vi.fn(),
    onMoveCard: vi.fn(),
    onReorderColumn: vi.fn(),
  };
}

const NO_FILTER = { query: "" };

function renderBoard(patch: { filter?: typeof NO_FILTER } = {}) {
  const props = handlers();
  render(<BoardView board={makeBoard()} filter={patch.filter ?? NO_FILTER} {...props} />);
  return props;
}

const COLUMN_LEFT: Record<string, number> = { "1": 0, "2": 300, "3": 600 };
const CARD_TOP: Record<string, number> = { "1": 0, "2": 50, "3": 0 };

function mockLayout() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.dataset.columnId) {
      const left = COLUMN_LEFT[this.dataset.columnId];
      return { left, right: left + 280, top: 0, bottom: 400, width: 280, height: 400 } as DOMRect;
    }
    if (this.dataset.cardId) {
      const top = CARD_TOP[this.dataset.cardId];
      return { left: 0, right: 280, top, bottom: top + 40, width: 280, height: 40 } as DOMRect;
    }
    return { left: 0, right: 1000, top: 0, bottom: 500, width: 1000, height: 500 } as DOMRect;
  });
}

function pointer(type: "mouse" | "touch", clientX: number, clientY: number) {
  return { pointerId: 1, pointerType: type, button: 0, clientX, clientY };
}

describe("BoardView", () => {
  beforeEach(() => {
    mockLayout();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("paints every card of a colored list in the list color", () => {
    const board = makeBoard();
    board.columns[0] = { ...board.columns[0], color: "#3b77a8" };
    render(<BoardView board={board} filter={NO_FILTER} {...handlers()} />);
    expect(screen.getByLabelText("Open card Write spec")).toHaveAttribute("data-color", "#3b77a8");
    expect(screen.getByLabelText("Open card Review code")).toHaveAttribute("data-color", "#3b77a8");
    expect(screen.getByLabelText("Open card Ship it")).toHaveAttribute("data-color", "#a4414b");
  });

  it("reports a color picked in the list menu", () => {
    const props = renderBoard();
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    fireEvent.click(screen.getByLabelText("Color Purple"));
    expect(props.onColorColumn).toHaveBeenCalledWith(2, "#7552a8");
  });

  it("shows every list with its cards and counts", () => {
    renderBoard();
    expect(screen.getByLabelText("List To do")).toBeInTheDocument();
    expect(screen.getByLabelText("List Doing")).toBeInTheDocument();
    expect(screen.getByLabelText("List Done")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Card count").map((entry) => entry.textContent)).toEqual([
      "2",
      "1",
      "0",
    ]);
    expect(screen.getByText("Review code")).toBeInTheDocument();
  });

  it("adds a card to the list it was started in", () => {
    const props = renderBoard();
    fireEvent.click(screen.getByLabelText("Add card to Doing"));
    const field = screen.getByPlaceholderText("Card title...");
    fireEvent.change(field, { target: { value: "New one" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(props.onAddCard).toHaveBeenCalledWith(2, "New one");
    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.queryByPlaceholderText("Card title...")).not.toBeInTheDocument();
  });

  it("adds a list", () => {
    const props = renderBoard();
    fireEvent.click(screen.getByText("Add list"));
    const field = screen.getByPlaceholderText("List name...");
    fireEvent.change(field, { target: { value: "Review" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(props.onAddColumn).toHaveBeenCalledWith("Review");
    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.getByText("Add list")).toBeInTheDocument();
  });

  it("renames, moves, clears and deletes a list from its menu", () => {
    const props = renderBoard();
    fireEvent.click(screen.getByLabelText("Rename list Doing"));
    fireEvent.change(screen.getByLabelText("Rename list Doing"), { target: { value: "Active" } });
    fireEvent.keyDown(screen.getByLabelText("Rename list Doing"), { key: "Enter" });
    expect(props.onRenameColumn).toHaveBeenCalledWith(2, "Active");
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    fireEvent.click(screen.getByText("Move right"));
    expect(props.onMoveColumn).toHaveBeenCalledWith(2, 1);
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    fireEvent.click(screen.getByText("Clear cards"));
    expect(props.onClearColumn).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    fireEvent.click(screen.getByText("Delete list"));
    expect(props.onDeleteColumn).toHaveBeenCalledWith(2);
  });

  it("opens a card when it is clicked", () => {
    const props = renderBoard();
    fireEvent.click(screen.getByLabelText("Open card Ship it"));
    expect(props.onOpenCard).toHaveBeenCalledWith(3);
  });

  it("hides cards that do not match the filter and counts the rest", () => {
    renderBoard({ filter: { query: "ship" } });
    expect(screen.queryByText("Write spec")).not.toBeInTheDocument();
    expect(screen.getByText("Ship it")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Card count").map((entry) => entry.textContent)).toEqual([
      "0",
      "1",
      "0",
    ]);
  });

  describe("dragging with the mouse", () => {
    it("moves a card to another list at the pointer", () => {
      const props = renderBoard();
      const card = screen.getByLabelText("Open card Write spec");
      fireEvent.pointerDown(card, pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 12, 10));
      expect(props.onMoveCard).not.toHaveBeenCalled();
      fireEvent.pointerMove(window, pointer("mouse", 350, 100));
      expect(document.querySelector("[data-drop-placeholder]")).not.toBeNull();
      fireEvent.pointerUp(window, pointer("mouse", 350, 100));
      expect(props.onMoveCard).toHaveBeenCalledWith(1, 2, 1);
    });

    it("drops above the first card of a list", () => {
      const props = renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 350, 5));
      fireEvent.pointerUp(window, pointer("mouse", 350, 5));
      expect(props.onMoveCard).toHaveBeenCalledWith(1, 2, 0);
    });

    it("drops into an empty list", () => {
      const props = renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 700, 80));
      fireEvent.pointerUp(window, pointer("mouse", 700, 80));
      expect(props.onMoveCard).toHaveBeenCalledWith(1, 3, 0);
    });

    it("reorders inside the same list", () => {
      const props = renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 20, 200));
      fireEvent.pointerUp(window, pointer("mouse", 20, 200));
      expect(props.onMoveCard).toHaveBeenCalledWith(1, 1, 1);
    });

    it("hides the dragged card and shows a floating copy that follows the pointer", () => {
      renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 350, 100));
      expect(screen.getByLabelText("Open card Write spec")).toHaveClass("hidden");
      const floating = screen.getAllByText("Write spec").find((node) => !node.closest("[data-card-id]"));
      expect(floating).toBeDefined();
      expect(floating?.closest("[style]")).toHaveStyle({ position: "fixed", left: "340px", top: "90px" });
    });

    it("does not open the card after a drop", () => {
      vi.useFakeTimers();
      const props = renderBoard();
      const card = screen.getByLabelText("Open card Write spec");
      fireEvent.pointerDown(card, pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 350, 100));
      fireEvent.pointerUp(window, pointer("mouse", 350, 100));
      fireEvent.click(screen.getByLabelText("Open card Ship it"));
      expect(props.onOpenCard).not.toHaveBeenCalled();
      act(() => {
        vi.runAllTimers();
      });
      fireEvent.click(screen.getByLabelText("Open card Ship it"));
      expect(props.onOpenCard).toHaveBeenCalledWith(3);
    });

    it("keeps a plain click as a click", () => {
      const props = renderBoard();
      const card = screen.getByLabelText("Open card Write spec");
      fireEvent.pointerDown(card, pointer("mouse", 10, 10));
      fireEvent.pointerUp(window, pointer("mouse", 10, 10));
      fireEvent.click(card);
      expect(props.onMoveCard).not.toHaveBeenCalled();
      expect(props.onOpenCard).toHaveBeenCalledWith(1);
    });

    it("cancels with Escape", () => {
      const props = renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 350, 100));
      fireEvent.keyDown(window, { key: "Escape" });
      expect(document.querySelector("[data-drop-placeholder]")).toBeNull();
      fireEvent.pointerUp(window, pointer("mouse", 350, 100));
      expect(props.onMoveCard).not.toHaveBeenCalled();
      expect(screen.getByLabelText("Open card Write spec")).not.toHaveClass("hidden");
    });

    it("cancels when the pointer is cancelled", () => {
      const props = renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 350, 100));
      fireEvent.pointerCancel(window, pointer("mouse", 350, 100));
      expect(props.onMoveCard).not.toHaveBeenCalled();
      expect(document.querySelector("[data-drop-placeholder]")).toBeNull();
    });

    it("ignores other mouse buttons and other pointers", () => {
      const props = renderBoard();
      const card = screen.getByLabelText("Open card Write spec");
      fireEvent.pointerDown(card, { ...pointer("mouse", 10, 10), button: 2 });
      fireEvent.pointerMove(window, pointer("mouse", 350, 100));
      expect(document.querySelector("[data-drop-placeholder]")).toBeNull();
      fireEvent.pointerDown(card, pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, { ...pointer("mouse", 350, 100), pointerId: 9 });
      expect(document.querySelector("[data-drop-placeholder]")).toBeNull();
      fireEvent.pointerUp(window, { ...pointer("mouse", 350, 100), pointerId: 9 });
      fireEvent.pointerUp(window, pointer("mouse", 10, 10));
      expect(props.onMoveCard).not.toHaveBeenCalled();
    });

    it("does not drag while a filter is on", () => {
      const props = renderBoard({ filter: { query: "write" } });
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 350, 100));
      fireEvent.pointerUp(window, pointer("mouse", 350, 100));
      expect(props.onMoveCard).not.toHaveBeenCalled();
    });
  });

  describe("dragging by touch", () => {
    it("starts after holding still", () => {
      vi.useFakeTimers();
      const props = renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("touch", 10, 10));
      act(() => {
        vi.advanceTimersByTime(TOUCH_HOLD_MS + 10);
      });
      fireEvent.pointerMove(window, pointer("touch", 350, 100));
      fireEvent.pointerUp(window, pointer("touch", 350, 100));
      expect(props.onMoveCard).toHaveBeenCalledWith(1, 2, 1);
    });

    it("lets the page scroll when the finger moves before the hold", () => {
      vi.useFakeTimers();
      const props = renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("touch", 10, 10));
      fireEvent.pointerMove(window, pointer("touch", 10, 60));
      act(() => {
        vi.advanceTimersByTime(TOUCH_HOLD_MS + 10);
      });
      fireEvent.pointerMove(window, pointer("touch", 350, 100));
      fireEvent.pointerUp(window, pointer("touch", 350, 100));
      expect(props.onMoveCard).not.toHaveBeenCalled();
    });

    it("blocks scrolling while dragging", () => {
      vi.useFakeTimers();
      renderBoard();
      fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("touch", 10, 10));
      act(() => {
        vi.advanceTimersByTime(TOUCH_HOLD_MS + 10);
      });
      const touchMove = new Event("touchmove", { cancelable: true });
      window.dispatchEvent(touchMove);
      expect(touchMove.defaultPrevented).toBe(true);
      fireEvent.pointerUp(window, pointer("touch", 10, 10));
      const afterDrop = new Event("touchmove", { cancelable: true });
      window.dispatchEvent(afterDrop);
      expect(afterDrop.defaultPrevented).toBe(false);
    });
  });

  describe("dragging a list", () => {
    function header(name: string) {
      return screen.getByLabelText(`List ${name}`).querySelector("[data-column-header]") as HTMLElement;
    }

    it("moves a list to the slot under the pointer", () => {
      const props = renderBoard();
      fireEvent.pointerDown(header("To do"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 12, 10));
      expect(props.onReorderColumn).not.toHaveBeenCalled();
      fireEvent.pointerMove(window, pointer("mouse", 700, 10));
      expect(document.querySelector("[data-column-placeholder]")).not.toBeNull();
      fireEvent.pointerUp(window, pointer("mouse", 700, 10));
      expect(props.onReorderColumn).toHaveBeenCalledWith(1, 1);
    });

    it("drops a list at the far end", () => {
      const props = renderBoard();
      fireEvent.pointerDown(header("To do"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 950, 10));
      fireEvent.pointerUp(window, pointer("mouse", 950, 10));
      expect(props.onReorderColumn).toHaveBeenCalledWith(1, 2);
    });

    it("hides the dragged list and floats a copy under the pointer", () => {
      renderBoard();
      fireEvent.pointerDown(header("Doing"), pointer("mouse", 310, 10));
      fireEvent.pointerMove(window, pointer("mouse", 700, 30));
      expect(screen.getByLabelText("List Doing")).toHaveClass("hidden");
      const floating = document.querySelector("[aria-hidden][style*='fixed']") as HTMLElement;
      expect(floating).toHaveStyle({ position: "fixed", left: "690px", top: "20px" });
      expect(floating).toHaveTextContent("Doing");
    });

    it("does not rename the list after a drop", () => {
      vi.useFakeTimers();
      renderBoard();
      fireEvent.pointerDown(header("To do"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 700, 10));
      fireEvent.pointerUp(window, pointer("mouse", 700, 10));
      fireEvent.click(screen.getByLabelText("Rename list Doing"));
      expect(screen.queryByLabelText("Rename list Doing")).toBeInTheDocument();
      act(() => {
        vi.runAllTimers();
      });
      fireEvent.click(screen.getByLabelText("Rename list Doing"));
      expect(screen.getByDisplayValue("Doing")).toBeInTheDocument();
    });

    it("cancels with Escape and ignores other buttons", () => {
      const props = renderBoard();
      fireEvent.pointerDown(header("To do"), { ...pointer("mouse", 10, 10), button: 2 });
      fireEvent.pointerMove(window, pointer("mouse", 700, 10));
      expect(document.querySelector("[data-column-placeholder]")).toBeNull();
      fireEvent.pointerUp(window, pointer("mouse", 700, 10));
      fireEvent.pointerDown(header("To do"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 700, 10));
      fireEvent.keyDown(window, { key: "Escape" });
      fireEvent.pointerUp(window, pointer("mouse", 700, 10));
      expect(props.onReorderColumn).not.toHaveBeenCalled();
      expect(screen.getByLabelText("List To do")).not.toHaveClass("hidden");
    });

    it("starts by touch after holding still", () => {
      vi.useFakeTimers();
      const props = renderBoard();
      fireEvent.pointerDown(header("To do"), pointer("touch", 10, 10));
      act(() => {
        vi.advanceTimersByTime(TOUCH_HOLD_MS + 10);
      });
      fireEvent.pointerMove(window, pointer("touch", 700, 10));
      fireEvent.pointerUp(window, pointer("touch", 700, 10));
      expect(props.onReorderColumn).toHaveBeenCalledWith(1, 1);
    });

    it("lets the page scroll when the finger moves before the hold", () => {
      vi.useFakeTimers();
      const props = renderBoard();
      fireEvent.pointerDown(header("To do"), pointer("touch", 10, 10));
      fireEvent.pointerMove(window, pointer("touch", 10, 60));
      act(() => {
        vi.advanceTimersByTime(TOUCH_HOLD_MS + 10);
      });
      fireEvent.pointerUp(window, pointer("touch", 700, 10));
      expect(props.onReorderColumn).not.toHaveBeenCalled();
    });

    it("ignores a press on the list name while it is being edited", () => {
      const props = renderBoard();
      fireEvent.click(screen.getByLabelText("Rename list To do"));
      fireEvent.pointerDown(screen.getByDisplayValue("To do"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 700, 10));
      fireEvent.pointerUp(window, pointer("mouse", 700, 10));
      expect(props.onReorderColumn).not.toHaveBeenCalled();
    });

    it("scrolls the board while dragging a list near its edge", () => {
      vi.useFakeTimers();
      const frames: FrameRequestCallback[] = [];
      vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
        frames.push(callback);
        return frames.length;
      });
      vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
      renderBoard();
      const scroller = screen.getByLabelText("List To do").parentElement as HTMLElement;
      fireEvent.pointerDown(header("To do"), pointer("mouse", 10, 10));
      fireEvent.pointerMove(window, pointer("mouse", 990, 10));
      act(() => {
        frames.shift()?.(0);
      });
      expect(scroller.scrollLeft).toBeGreaterThan(0);
      fireEvent.pointerUp(window, pointer("mouse", 990, 10));
    });
  });

  it("scrolls the board while dragging near its edge", () => {
    vi.useFakeTimers();
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    renderBoard();
    const scroller = screen.getByLabelText("List To do").parentElement as HTMLElement;
    fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
    fireEvent.pointerMove(window, pointer("mouse", 990, 100));
    act(() => {
      frames.shift()?.(0);
    });
    expect(scroller.scrollLeft).toBeGreaterThan(0);
    fireEvent.pointerUp(window, pointer("mouse", 990, 100));
  });

  it("stops listening when it unmounts in the middle of a drag", () => {
    const props = handlers();
    const { unmount } = render(<BoardView board={makeBoard()} filter={NO_FILTER} {...props} />);
    fireEvent.pointerDown(screen.getByLabelText("Open card Write spec"), pointer("mouse", 10, 10));
    fireEvent.pointerMove(window, pointer("mouse", 350, 100));
    unmount();
    fireEvent.pointerUp(window, pointer("mouse", 350, 100));
    expect(props.onMoveCard).not.toHaveBeenCalled();
  });
});
