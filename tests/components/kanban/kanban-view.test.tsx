import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import KanbanView from "../../../components/kanban/kanban-view";
import { addBoard, addCard, createKanbanState } from "../../../lib/kanban";
import {
  clearAllData,
  initStorage,
  initialKanbanState,
  saveKanbanState,
} from "../../../lib/storage";

async function seed() {
  let state = addBoard(createKanbanState(), "Work", 1);
  state = addCard(state, 1, 1, "Write spec", 1);
  state = addCard(state, 1, 1, "Review code", 2);
  state = addCard(state, 1, 2, "Ship it", 3);
  await saveKanbanState(state);
  return state;
}

async function renderView() {
  await initStorage();
  render(<KanbanView />);
}

async function openSeededBoard() {
  await seed();
  await renderView();
  fireEvent.click(await screen.findByLabelText("Open board Work"));
}

function createBoard(name: string) {
  fireEvent.click(screen.getAllByText("New board")[0]);
  fireEvent.change(screen.getByPlaceholderText("Board name..."), { target: { value: name } });
  fireEvent.click(screen.getByText("Create"));
}

async function stored() {
  await initStorage();
  return initialKanbanState();
}

describe("KanbanView", () => {
  beforeEach(async () => {
    await clearAllData();
    await initStorage();
  });

  it("starts with no boards", async () => {
    await renderView();
    expect(await screen.findByText("No boards yet")).toBeInTheDocument();
  });

  it("creates a board, opens it and keeps it", async () => {
    await renderView();
    await screen.findByText("No boards yet");
    createBoard("Roadmap");
    expect(await screen.findByLabelText("List To do")).toBeInTheDocument();
    expect(screen.getByLabelText("Rename board")).toHaveTextContent("Roadmap");
    await waitFor(async () => expect((await stored()).boards[0].name).toBe("Roadmap"));
  });

  it("lists saved boards and opens one", async () => {
    await seed();
    await renderView();
    expect(await screen.findByText("3 lists · 3 cards")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Open board Work"));
    expect(screen.getByText("Write spec")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Back to boards"));
    expect(screen.getByLabelText("Open board Work")).toBeInTheDocument();
  });

  it("renames the board", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Rename board"));
    const input = screen.getByDisplayValue("Work");
    fireEvent.change(input, { target: { value: "Team" } });
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByLabelText("Rename board")).toHaveTextContent("Team");
    await waitFor(async () => expect((await stored()).boards[0].name).toBe("Team"));
  });

  it("deletes the board after confirming", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Delete board"));
    expect(screen.getByText(/Delete board "Work"/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.getByLabelText("List To do")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Delete board"));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("No boards yet")).toBeInTheDocument();
    await waitFor(async () => expect((await stored()).boards).toEqual([]));
  });

  it("deletes a board straight from the boards page after confirming", async () => {
    await seed();
    await renderView();
    fireEvent.click(await screen.findByLabelText("Delete board Work"));
    expect(screen.getByText(/Delete board "Work"/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.getByLabelText("Open board Work")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Delete board Work"));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("No boards yet")).toBeInTheDocument();
    await waitFor(async () => expect((await stored()).boards).toEqual([]));
  });

  it("adds a list and a card", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByText("Add list"));
    const listField = screen.getByPlaceholderText("List name...");
    fireEvent.change(listField, { target: { value: "QA" } });
    fireEvent.keyDown(listField, { key: "Enter" });
    expect(screen.getByLabelText("List QA")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Add card to QA"));
    const cardField = screen.getByPlaceholderText("Card title...");
    fireEvent.change(cardField, { target: { value: "Test it" } });
    fireEvent.keyDown(cardField, { key: "Enter" });
    expect(within(screen.getByLabelText("List QA")).getByText("Test it")).toBeInTheDocument();
    await waitFor(async () => {
      const board = (await stored()).boards[0];
      expect(board.columns.at(-1)?.cards[0].title).toBe("Test it");
    });
  });

  it("renames and moves a list", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Rename list Doing"));
    fireEvent.change(screen.getByLabelText("Rename list Doing"), { target: { value: "Active" } });
    fireEvent.keyDown(screen.getByLabelText("Rename list Doing"), { key: "Enter" });
    fireEvent.click(screen.getByLabelText("List actions Active"));
    fireEvent.click(screen.getByText("Move left"));
    const names = screen.getAllByRole("region").map((entry) => entry.getAttribute("aria-label"));
    expect(names).toEqual(["List Active", "List To do", "List Done"]);
  });

  it("clears a list after confirming", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("List actions To do"));
    fireEvent.click(screen.getByText("Clear cards"));
    expect(screen.getByText(/Delete every card in "To do"/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.queryByText("Write spec")).not.toBeInTheDocument();
    expect(screen.getByText("Ship it")).toBeInTheDocument();
  });

  it("deletes a list after confirming", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    fireEvent.click(screen.getByText("Delete list"));
    expect(screen.getByText(/Delete list "Doing"/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.queryByLabelText("List Doing")).not.toBeInTheDocument();
  });

  it("edits a card in its details and keeps the changes", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Open card Write spec"));
    const dialog = screen.getByRole("dialog", { name: "Card details" });
    fireEvent.click(within(dialog).getByLabelText("Color Red"));
    fireEvent.change(within(dialog).getByLabelText("Due date"), { target: { value: "2030-01-05" } });
    fireEvent.change(within(dialog).getByLabelText("Card title"), { target: { value: "Write the spec" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog", { name: "Card details" })).not.toBeInTheDocument();
    expect(screen.getByText("Write the spec")).toBeInTheDocument();
    expect(screen.getByText("5 Jan")).toBeInTheDocument();
    await waitFor(async () => {
      const card = (await stored()).boards[0].columns[0].cards[0];
      expect(card).toMatchObject({ title: "Write the spec", color: "#a4414b", dueDate: "2030-01-05" });
    });
  });

  it("stays on the open board after a refresh and forgets a board that is gone", async () => {
    await openSeededBoard();
    expect(screen.getByLabelText("List To do")).toBeInTheDocument();
    cleanup();
    render(<KanbanView />);
    expect(await screen.findByLabelText("List To do")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Back to boards"));
    cleanup();
    render(<KanbanView />);
    expect(await screen.findByLabelText("Open board Work")).toBeInTheDocument();
    expect(sessionStorage.getItem("duhlupa-view:kanban-board")).toBeNull();
  });

  it("colors a whole list from its menu, hides the card color there and keeps it after a reload", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("List actions To do"));
    fireEvent.click(screen.getByLabelText("Color Blue"));
    expect(screen.getByLabelText("Open card Write spec")).toHaveAttribute("data-color", "#3b77a8");
    expect(screen.getByLabelText("Open card Review code")).toHaveAttribute("data-color", "#3b77a8");
    fireEvent.click(screen.getByLabelText("Open card Write spec"));
    expect(within(screen.getByRole("dialog")).queryByLabelText("Color Red")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(async () => {
      expect((await stored()).boards[0].columns.map((column) => column.color)).toEqual([
        "#3b77a8",
        null,
        null,
      ]);
    });
    fireEvent.click(screen.getByLabelText("No color"));
    fireEvent.click(screen.getByLabelText("Open card Write spec"));
    expect(within(screen.getByRole("dialog")).getByLabelText("Color Red")).toBeInTheDocument();
  });

  it("duplicates a card right below the original and keeps it", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Open card Write spec"));
    fireEvent.change(screen.getByLabelText("Card description"), { target: { value: "Draft" } });
    fireEvent.click(screen.getByLabelText("Duplicate card"));
    expect(screen.queryByRole("dialog", { name: "Card details" })).not.toBeInTheDocument();
    const list = screen.getByLabelText("List To do");
    expect(within(list).getAllByText("Write spec")).toHaveLength(2);
    await waitFor(async () => {
      const cards = (await stored()).boards[0].columns[0].cards;
      expect(cards.map((entry) => [entry.id, entry.title, entry.description])).toEqual([
        [1, "Write spec", "Draft"],
        [4, "Write spec", "Draft"],
        [2, "Review code", ""],
      ]);
    });
  });

  it("moves a card to another list from its details", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Open card Write spec"));
    fireEvent.change(screen.getByLabelText("Card list"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(within(screen.getByLabelText("List Done")).getByText("Write spec")).toBeInTheDocument();
    expect(within(screen.getByLabelText("List To do")).queryByText("Write spec")).not.toBeInTheDocument();
  });

  it("deletes a card after confirming", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Open card Write spec"));
    fireEvent.click(screen.getByLabelText("Delete card"));
    expect(screen.getByText("Delete this card?")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Delete" }).at(-1) as HTMLElement);
    expect(screen.queryByText("Write spec")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Card details" })).not.toBeInTheDocument();
  });

  it("filters cards by search and clears the filter", async () => {
    await openSeededBoard();
    fireEvent.change(screen.getByLabelText("Search cards"), { target: { value: "review" } });
    expect(screen.getByText("Review code")).toBeInTheDocument();
    expect(screen.queryByText("Write spec")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Clear filters"));
    expect(screen.getByText("Write spec")).toBeInTheDocument();
    expect(screen.getByText("Review code")).toBeInTheDocument();
  });

  it("reorders a list by dragging its header and keeps the order", async () => {
    await openSeededBoard();
    const header = screen.getByLabelText("List To do").querySelector("[data-column-header]") as HTMLElement;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const left = ({ "1": 0, "2": 300, "3": 600 } as Record<string, number>)[this.dataset.columnId ?? ""] ?? 0;
      return { left, right: left + 280, top: 0, bottom: 400, width: 280, height: 400 } as DOMRect;
    });
    const pointer = (x: number) => ({ pointerId: 1, pointerType: "mouse", button: 0, clientX: x, clientY: 10 });
    fireEvent.pointerDown(header, pointer(10));
    fireEvent.pointerMove(window, pointer(900));
    fireEvent.pointerUp(window, pointer(900));
    await waitFor(async () => {
      expect((await stored()).boards[0].columns.map((column) => column.name)).toEqual([
        "Doing",
        "Done",
        "To do",
      ]);
    });
    vi.restoreAllMocks();
  });

  it("forgets the filter when another board is opened", async () => {
    await openSeededBoard();
    fireEvent.change(screen.getByLabelText("Search cards"), { target: { value: "zzz" } });
    fireEvent.click(screen.getByLabelText("Back to boards"));
    fireEvent.click(screen.getByLabelText("Open board Work"));
    expect(screen.getByLabelText("Search cards")).toHaveValue("");
  });

  it("closes dialogs with Escape", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Delete board"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText(/Delete board "Work"/)).not.toBeInTheDocument();
  });

  it("reloads when the data changes elsewhere", async () => {
    await openSeededBoard();
    fireEvent.click(screen.getByLabelText("Open card Write spec"));
    await clearAllData();
    await act(async () => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    expect(await screen.findByText("No boards yet")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Card details" })).not.toBeInTheDocument();
  });

  it("stays on the board after a reload when it still exists", async () => {
    await openSeededBoard();
    await act(async () => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    await waitFor(() => expect(screen.getByLabelText("List To do")).toBeInTheDocument());
  });
});
