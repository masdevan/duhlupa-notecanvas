import { describe, expect, it } from "vitest";
import {
  addBoard,
  addCard,
  addChecklistItem,
  addColumn,
  clearColumn,
  countBoardCards,
  countChecklist,
  createKanbanState,
  findBoard,
  findCard,
  findCardColumn,
  formatDueDate,
  formatLocalDate,
  getDueStatus,
  isFilterActive,
  isValidDueDate,
  isValidKanbanState,
  matchesFilter,
  duplicateCard,
  resolveCardColor,
  setColumnColor,
  moveCard,
  moveColumn,
  normalizeBoardName,
  normalizeCardTitle,
  normalizeColumnName,
  normalizeKanbanState,
  removeBoard,
  removeCard,
  removeChecklistItem,
  removeColumn,
  renameBoard,
  renameColumn,
  toggleChecklistItem,
  isHexColor,
  isLightColor,
  reorderColumn,
  KANBAN_COLOR_PRESETS,
  updateCard,
} from "../../lib/kanban";
import type { KanbanState } from "../../lib/types";

function sample(): KanbanState {
  let state = addBoard(createKanbanState(), "Work", 1000);
  const [todo, doing] = state.boards[0].columns;
  state = addCard(state, 1, todo.id, "Write spec", 1);
  state = addCard(state, 1, todo.id, "Review code", 2);
  state = addCard(state, 1, doing.id, "Ship it", 3);
  return state;
}

function titles(state: KanbanState, columnIndex: number) {
  return state.boards[0].columns[columnIndex].cards.map((card) => card.title);
}

describe("names", () => {
  it("trims and falls back to a default", () => {
    expect(normalizeBoardName("  Roadmap  ")).toBe("Roadmap");
    expect(normalizeBoardName("   ")).toBe("Untitled board");
    expect(normalizeColumnName("")).toBe("Untitled list");
    expect(normalizeCardTitle("")).toBe("Untitled card");
  });

  it("limits the length", () => {
    expect(normalizeBoardName("a".repeat(100))).toHaveLength(60);
    expect(normalizeCardTitle("a".repeat(500))).toHaveLength(200);
  });
});

describe("boards", () => {
  it("starts empty", () => {
    expect(createKanbanState()).toEqual({
      boards: [],
      boardCounter: 0,
      columnCounter: 0,
      cardCounter: 0,
    });
  });

  it("adds a board with three starter lists", () => {
    const state = addBoard(createKanbanState(), " Plan ", 5);
    expect(state.boards).toHaveLength(1);
    expect(state.boards[0]).toMatchObject({ id: 1, name: "Plan", createdAt: 5 });
    expect(state.boards[0].columns.map((column) => column.name)).toEqual([
      "To do",
      "Doing",
      "Done",
    ]);
    expect(state.boardCounter).toBe(1);
    expect(state.columnCounter).toBe(3);
  });

  it("never reuses ids after deleting", () => {
    let state = addBoard(createKanbanState(), "A", 1);
    state = removeBoard(state, 1);
    state = addBoard(state, "B", 2);
    expect(state.boards[0].id).toBe(2);
    expect(state.boards[0].columns.map((column) => column.id)).toEqual([4, 5, 6]);
  });

  it("renames and removes a board", () => {
    let state = addBoard(createKanbanState(), "A", 1);
    state = addBoard(state, "B", 2);
    state = renameBoard(state, 1, "  Alpha ");
    expect(state.boards.map((board) => board.name)).toEqual(["Alpha", "B"]);
    state = removeBoard(state, 1);
    expect(state.boards.map((board) => board.id)).toEqual([2]);
  });

  it("finds a board and counts its cards", () => {
    const state = sample();
    expect(findBoard(state, 1)?.name).toBe("Work");
    expect(findBoard(state, 9)).toBeNull();
    expect(countBoardCards(state.boards[0])).toBe(3);
  });
});

describe("timestamps", () => {
  it("stamps a new board and card with the current time by default", () => {
    const before = Date.now();
    let state = addBoard(createKanbanState(), "Now");
    state = addCard(state, 1, 1, "Task");
    expect(state.boards[0].createdAt).toBeGreaterThanOrEqual(before);
    expect(state.boards[0].columns[0].cards[0].createdAt).toBeGreaterThanOrEqual(before);
  });
});

describe("columns", () => {
  it("adds, renames and removes a list", () => {
    let state = sample();
    state = addColumn(state, 1, "  Review ");
    const added = state.boards[0].columns.at(-1)!;
    expect(added).toMatchObject({ name: "Review", cards: [] });
    expect(state.columnCounter).toBe(4);
    state = renameColumn(state, 1, added.id, "QA");
    expect(state.boards[0].columns.at(-1)?.name).toBe("QA");
    state = removeColumn(state, 1, added.id);
    expect(state.boards[0].columns).toHaveLength(3);
  });

  it("ignores a list for a missing board", () => {
    const state = sample();
    expect(addColumn(state, 9, "X")).toBe(state);
  });

  it("moves a list left and right but not past the ends", () => {
    let state = sample();
    const names = () => state.boards[0].columns.map((column) => column.name);
    state = moveColumn(state, 1, 1, 1);
    expect(names()).toEqual(["Doing", "To do", "Done"]);
    state = moveColumn(state, 1, 1, -1);
    expect(names()).toEqual(["To do", "Doing", "Done"]);
    state = moveColumn(state, 1, 1, -1);
    expect(names()).toEqual(["To do", "Doing", "Done"]);
    state = moveColumn(state, 1, 3, 1);
    expect(names()).toEqual(["To do", "Doing", "Done"]);
  });

  it("reorders a list to any position and clamps the target", () => {
    let state = sample();
    const names = () => state.boards[0].columns.map((column) => column.name);
    state = reorderColumn(state, 1, 1, 2);
    expect(names()).toEqual(["Doing", "Done", "To do"]);
    state = reorderColumn(state, 1, 1, 0);
    expect(names()).toEqual(["To do", "Doing", "Done"]);
    state = reorderColumn(state, 1, 3, -5);
    expect(names()).toEqual(["Done", "To do", "Doing"]);
    state = reorderColumn(state, 1, 3, 99);
    expect(names()).toEqual(["To do", "Doing", "Done"]);
  });

  it("leaves the state alone when a list stays where it is or does not exist", () => {
    const state = sample();
    expect(reorderColumn(state, 1, 1, 0).boards[0].columns).toBe(state.boards[0].columns);
    expect(reorderColumn(state, 1, 99, 0).boards[0].columns).toBe(state.boards[0].columns);
    expect(reorderColumn(state, 9, 1, 1)).toEqual(state);
  });

  it("sets, lowercases and clears the card color of a list", () => {
    let state = setColumnColor(sample(), 1, 2, "#3B77A8");
    expect(state.boards[0].columns.map((column) => column.color)).toEqual([null, "#3b77a8", null]);
    state = setColumnColor(state, 1, 2, "blue");
    expect(state.boards[0].columns[1].color).toBeNull();
    state = setColumnColor(state, 1, 3, "#123456");
    state = setColumnColor(state, 1, 3, null);
    expect(state.boards[0].columns[2].color).toBeNull();
    expect(setColumnColor(sample(), 9, 1, "#123456").boards).toHaveLength(1);
  });

  it("lets a list color win over the card color", () => {
    expect(resolveCardColor({ color: "#111111" }, { color: "#222222" })).toBe("#111111");
    expect(resolveCardColor({ color: null }, { color: "#222222" })).toBe("#222222");
    expect(resolveCardColor({ color: null }, { color: null })).toBeNull();
  });

  it("clears every card of one list only", () => {
    const state = clearColumn(sample(), 1, 1);
    expect(titles(state, 0)).toEqual([]);
    expect(titles(state, 1)).toEqual(["Ship it"]);
  });
});

describe("cards", () => {
  it("adds a card at the end of a list", () => {
    const state = sample();
    expect(titles(state, 0)).toEqual(["Write spec", "Review code"]);
    expect(state.cardCounter).toBe(3);
    expect(state.boards[0].columns[0].cards[0]).toEqual({
      id: 1,
      title: "Write spec",
      description: "",
      color: null,
      dueDate: null,
      checklist: [],
      createdAt: 1,
    });
  });

  it("duplicates a card right below the original with a new id", () => {
    let state = updateCard(sample(), 1, 1, { color: "#3a8a5f", description: "Notes" });
    state = updateCard(state, 1, 1, { checklist: addChecklistItem([], "Step") });
    const next = duplicateCard(state, 1, 1, 99);
    const [original, copy, other] = next.boards[0].columns[0].cards;
    expect(original.id).toBe(1);
    expect(copy).toMatchObject({
      id: 4,
      title: "Write spec",
      description: "Notes",
      color: "#3a8a5f",
      createdAt: 99,
    });
    expect(copy.checklist).toEqual(original.checklist);
    expect(copy.checklist).not.toBe(original.checklist);
    expect(other.id).toBe(2);
    expect(next.cardCounter).toBe(4);
  });

  it("does not duplicate a card that is not there", () => {
    const state = sample();
    expect(duplicateCard(state, 1, 99)).toBe(state);
    expect(duplicateCard(state, 9, 1)).toBe(state);
  });

  it("ignores a card for a missing board or list", () => {
    const state = sample();
    expect(addCard(state, 9, 1, "X", 1)).toBe(state);
    expect(addCard(state, 1, 99, "X", 1)).toBe(state);
  });

  it("finds a card and the list it is in", () => {
    const board = sample().boards[0];
    expect(findCard(board, 3)?.title).toBe("Ship it");
    expect(findCard(board, 99)).toBeNull();
    expect(findCardColumn(board, 3)?.name).toBe("Doing");
    expect(findCardColumn(board, 99)).toBeNull();
  });

  it("updates the given fields only", () => {
    let state = sample();
    state = updateCard(state, 1, 1, {
      title: "  New title ",
      description: "Details",
      dueDate: "2026-03-01",
      color: "#A4414B",
    });
    expect(state.boards[0].columns[0].cards[0]).toMatchObject({
      title: "New title",
      description: "Details",
      dueDate: "2026-03-01",
      color: "#a4414b",
    });
    expect(state.boards[0].columns[0].cards[1].title).toBe("Review code");
  });

  it("drops an invalid due date and keeps an empty title usable", () => {
    let state = updateCard(sample(), 1, 1, { dueDate: "2026-13-45", title: " " });
    const card = state.boards[0].columns[0].cards[0];
    expect(card.dueDate).toBeNull();
    expect(card.title).toBe("Untitled card");
    state = updateCard(state, 1, 1, { dueDate: "2026-03-01" });
    state = updateCard(state, 1, 1, { dueDate: null });
    expect(state.boards[0].columns[0].cards[0].dueDate).toBeNull();
  });

  it("limits a long description", () => {
    const state = updateCard(sample(), 1, 1, { description: "a".repeat(9000) });
    expect(state.boards[0].columns[0].cards[0].description).toHaveLength(5000);
  });

  it("removes a card", () => {
    const state = removeCard(sample(), 1, 2);
    expect(titles(state, 0)).toEqual(["Write spec"]);
  });
});

describe("moving cards", () => {
  it("moves a card to another list at an index", () => {
    const state = moveCard(sample(), 1, 1, 2, 0);
    expect(titles(state, 0)).toEqual(["Review code"]);
    expect(titles(state, 1)).toEqual(["Write spec", "Ship it"]);
  });

  it("moves a card to the end of another list", () => {
    const state = moveCard(sample(), 1, 1, 2, 5);
    expect(titles(state, 1)).toEqual(["Ship it", "Write spec"]);
  });

  it("moves a card into an empty list", () => {
    const state = moveCard(sample(), 1, 3, 3, 0);
    expect(titles(state, 1)).toEqual([]);
    expect(titles(state, 2)).toEqual(["Ship it"]);
  });

  it("reorders inside the same list", () => {
    let state = moveCard(sample(), 1, 1, 1, 1);
    expect(titles(state, 0)).toEqual(["Review code", "Write spec"]);
    state = moveCard(state, 1, 1, 1, 0);
    expect(titles(state, 0)).toEqual(["Write spec", "Review code"]);
  });

  it("clamps a negative index", () => {
    const state = moveCard(sample(), 1, 2, 1, -4);
    expect(titles(state, 0)).toEqual(["Review code", "Write spec"]);
  });

  it("keeps the card content while moving", () => {
    let state = updateCard(sample(), 1, 1, { description: "Keep me" });
    state = moveCard(state, 1, 1, 3, 0);
    expect(findCard(state.boards[0], 1)?.description).toBe("Keep me");
  });

  it("does nothing for a missing board, card or list", () => {
    const state = sample();
    expect(moveCard(state, 9, 1, 1, 0)).toBe(state);
    expect(moveCard(state, 1, 99, 1, 0)).toBe(state);
    expect(moveCard(state, 1, 1, 99, 0)).toBe(state);
  });
});

describe("color", () => {
  it("keeps a valid hex color in lowercase and drops anything else", () => {
    let state = updateCard(sample(), 1, 1, { color: "#3B77A8" });
    expect(state.boards[0].columns[0].cards[0].color).toBe("#3b77a8");
    state = updateCard(state, 1, 1, { color: "blue" });
    expect(state.boards[0].columns[0].cards[0].color).toBeNull();
    state = updateCard(state, 1, 1, { color: "#123456" });
    state = updateCard(state, 1, 1, { color: null });
    expect(state.boards[0].columns[0].cards[0].color).toBeNull();
  });

  it("recognizes hex colors", () => {
    expect(isHexColor("#a4414b")).toBe(true);
    expect(isHexColor("#FFF")).toBe(false);
    expect(isHexColor(5)).toBe(false);
    expect(KANBAN_COLOR_PRESETS.every((preset) => isHexColor(preset.value))).toBe(true);
  });

  it("tells light colors from dark ones", () => {
    expect(isLightColor("#ffffff")).toBe(true);
    expect(isLightColor("#facc15")).toBe(true);
    expect(isLightColor("#a4414b")).toBe(false);
    expect(isLightColor("junk")).toBe(false);
  });
});

describe("checklist", () => {
  it("adds items with growing ids and ignores blank text", () => {
    let list = addChecklistItem([], "  First ");
    list = addChecklistItem(list, "Second");
    list = addChecklistItem(list, "   ");
    expect(list).toEqual([
      { id: 1, text: "First", done: false },
      { id: 2, text: "Second", done: false },
    ]);
  });

  it("keeps ids unique after removing an item", () => {
    let list = addChecklistItem(addChecklistItem([], "a"), "b");
    list = removeChecklistItem(list, 2);
    list = addChecklistItem(list, "c");
    expect(list.map((item) => item.id)).toEqual([1, 2]);
  });

  it("toggles an item and counts progress", () => {
    let list = addChecklistItem(addChecklistItem([], "a"), "b");
    list = toggleChecklistItem(list, 1);
    expect(countChecklist(list)).toEqual({ done: 1, total: 2 });
    list = toggleChecklistItem(list, 1);
    expect(countChecklist(list)).toEqual({ done: 0, total: 2 });
  });

  it("removes an item", () => {
    const list = removeChecklistItem(addChecklistItem(addChecklistItem([], "a"), "b"), 1);
    expect(list.map((item) => item.text)).toEqual(["b"]);
  });
});

describe("due dates", () => {
  it("validates real calendar dates only", () => {
    expect(isValidDueDate("2026-02-28")).toBe(true);
    expect(isValidDueDate("2026-02-30")).toBe(false);
    expect(isValidDueDate("2026-2-3")).toBe(false);
    expect(isValidDueDate("soon")).toBe(false);
  });

  it("formats a local date as year-month-day", () => {
    expect(formatLocalDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("tells overdue, soon and later apart", () => {
    expect(getDueStatus("2026-03-09", "2026-03-10")).toBe("overdue");
    expect(getDueStatus("2026-03-10", "2026-03-10")).toBe("soon");
    expect(getDueStatus("2026-03-12", "2026-03-10")).toBe("soon");
    expect(getDueStatus("2026-03-13", "2026-03-10")).toBe("later");
  });

  it("has no status without a valid date", () => {
    expect(getDueStatus(null, "2026-03-10")).toBeNull();
    expect(getDueStatus("nope", "2026-03-10")).toBeNull();
    expect(getDueStatus("2026-03-10", "nope")).toBeNull();
  });

  it("formats a date short and keeps junk as is", () => {
    expect(formatDueDate("2026-03-01")).toBe("1 Mar");
    expect(formatDueDate("junk")).toBe("junk");
  });
});

describe("filter", () => {
  const card = {
    id: 1,
    title: "Fix Login",
    description: "Token expires",
    color: "#a4414b",
    dueDate: null,
    checklist: [{ id: 1, text: "Write test", done: false }],
    createdAt: 1,
  };

  it("is inactive without text", () => {
    expect(isFilterActive({ query: "  " })).toBe(false);
    expect(isFilterActive({ query: "a" })).toBe(true);
  });

  it("matches everything when inactive", () => {
    expect(matchesFilter(card, { query: "" })).toBe(true);
  });

  it("searches title, description and checklist ignoring case", () => {
    expect(matchesFilter(card, { query: "login" })).toBe(true);
    expect(matchesFilter(card, { query: "TOKEN" })).toBe(true);
    expect(matchesFilter(card, { query: "write" })).toBe(true);
    expect(matchesFilter(card, { query: "zzz" })).toBe(false);
  });

});

describe("validation", () => {
  it("accepts a real state and a fresh one", () => {
    expect(isValidKanbanState(sample())).toBe(true);
    expect(isValidKanbanState(createKanbanState())).toBe(true);
    expect(normalizeKanbanState(sample())).toEqual(sample());
  });

  it("gives older lists without a color no color", () => {
    const state = sample();
    const legacy = {
      ...state,
      boards: state.boards.map((board) => ({
        ...board,
        columns: board.columns.map((column) => {
          const legacyColumn: Record<string, unknown> = { ...column };
          delete legacyColumn.color;
          return legacyColumn;
        }),
      })),
    };
    const migrated = normalizeKanbanState(legacy);
    expect(migrated?.boards[0].columns.map((column) => column.color)).toEqual([null, null, null]);
  });

  it("turns the first label of an older card into its color", () => {
    const state = sample();
    const legacyCard = (labels: string[]) => {
      const legacy: Record<string, unknown> = { ...state.boards[0].columns[0].cards[0], labels };
      delete legacy.color;
      return legacy;
    };
    const withCards = (cards: unknown[]) => ({
      ...state,
      boards: [{ ...state.boards[0], columns: [{ ...state.boards[0].columns[0], cards }] }],
    });
    const migrated = normalizeKanbanState(withCards([legacyCard(["green", "red"]), legacyCard([])]));
    expect(migrated?.boards[0].columns[0].cards.map((card) => card.color)).toEqual(["#3a8a5f", null]);
    expect(migrated?.boards[0].columns[0].cards[0]).not.toHaveProperty("labels");
    const keeps = normalizeKanbanState(
      withCards([{ ...legacyCard(["red"]), color: "#123456" }]),
    );
    expect(keeps?.boards[0].columns[0].cards[0].color).toBe("#123456");
    expect(normalizeKanbanState(withCards([5]))).toBeNull();
  });

  it("rejects broken shapes", () => {
    expect(isValidKanbanState(null)).toBe(false);
    expect(isValidKanbanState({})).toBe(false);
    expect(isValidKanbanState({ ...sample(), boardCounter: "1" })).toBe(false);
    expect(normalizeKanbanState({ boards: [{ id: 1 }] })).toBeNull();
  });

  it("rejects a card with a bad color, date or checklist", () => {
    const withCard = (patch: object) => {
      const state = sample();
      state.boards[0].columns[0].cards[0] = {
        ...state.boards[0].columns[0].cards[0],
        ...patch,
      };
      return state;
    };
    expect(isValidKanbanState(withCard({ color: "teal" }))).toBe(false);
    expect(isValidKanbanState(withCard({ dueDate: "2026-99-99" }))).toBe(false);
    expect(isValidKanbanState(withCard({ checklist: [{ id: 1 }] }))).toBe(false);
    expect(isValidKanbanState(withCard({ title: 5 }))).toBe(false);
  });
});
