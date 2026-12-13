import type {
  KanbanBoard,
  KanbanCard,
  KanbanChecklistItem,
  KanbanColumn,
  KanbanState,
} from "./types";

export const KANBAN_COLOR_PRESETS = [
  { name: "Red", value: "#a4414b" },
  { name: "Orange", value: "#b0693a" },
  { name: "Yellow", value: "#9a8230" },
  { name: "Green", value: "#3a8a5f" },
  { name: "Blue", value: "#3b77a8" },
  { name: "Purple", value: "#7552a8" },
  { name: "Pink", value: "#a8497f" },
] as const;

export const DEFAULT_COLUMN_NAMES = ["To do", "Doing", "Done"] as const;

export const DEFAULT_BOARD_NAME = "Untitled board";
export const DEFAULT_COLUMN_NAME = "Untitled list";
export const DEFAULT_CARD_TITLE = "Untitled card";

const MAX_NAME_LENGTH = 60;
const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 5000;
const MAX_CHECKLIST_TEXT_LENGTH = 200;
const DUE_SOON_DAYS = 2;
const DAY_MS = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type DueStatus = "overdue" | "soon" | "later";

export type CardPatch = Partial<
  Pick<KanbanCard, "title" | "description" | "color" | "dueDate" | "checklist">
>;

export type CardFilter = {
  query: string;
};

export type ColumnDirection = -1 | 1;

function normalizeText(value: string, maxLength: number, fallback: string) {
  const trimmed = value.trim().slice(0, maxLength).trim();
  return trimmed || fallback;
}

export function normalizeBoardName(name: string): string {
  return normalizeText(name, MAX_NAME_LENGTH, DEFAULT_BOARD_NAME);
}

export function normalizeColumnName(name: string): string {
  return normalizeText(name, MAX_NAME_LENGTH, DEFAULT_COLUMN_NAME);
}

export function normalizeCardTitle(title: string): string {
  return normalizeText(title, MAX_TITLE_LENGTH, DEFAULT_CARD_TITLE);
}

export function createKanbanState(): KanbanState {
  return { boards: [], boardCounter: 0, columnCounter: 0, cardCounter: 0 };
}

export function findBoard(
  state: KanbanState,
  boardId: number,
): KanbanBoard | null {
  return state.boards.find((board) => board.id === boardId) ?? null;
}

export function findCard(board: KanbanBoard, cardId: number): KanbanCard | null {
  for (const column of board.columns) {
    const card = column.cards.find((entry) => entry.id === cardId);
    if (card) {
      return card;
    }
  }
  return null;
}

export function findCardColumn(
  board: KanbanBoard,
  cardId: number,
): KanbanColumn | null {
  return (
    board.columns.find((column) =>
      column.cards.some((card) => card.id === cardId),
    ) ?? null
  );
}

function updateBoard(
  state: KanbanState,
  boardId: number,
  change: (board: KanbanBoard) => KanbanBoard,
): KanbanState {
  return {
    ...state,
    boards: state.boards.map((board) =>
      board.id === boardId ? change(board) : board,
    ),
  };
}

function updateColumns(
  state: KanbanState,
  boardId: number,
  change: (columns: KanbanColumn[]) => KanbanColumn[],
): KanbanState {
  return updateBoard(state, boardId, (board) => ({
    ...board,
    columns: change(board.columns),
  }));
}

export function addBoard(
  state: KanbanState,
  name: string,
  createdAt: number = Date.now(),
): KanbanState {
  const boardId = state.boardCounter + 1;
  const columns = DEFAULT_COLUMN_NAMES.map((columnName, index) => ({
    id: state.columnCounter + index + 1,
    name: columnName,
    color: null,
    cards: [],
  }));
  const board: KanbanBoard = {
    id: boardId,
    name: normalizeBoardName(name),
    createdAt,
    columns,
  };
  return {
    ...state,
    boards: [...state.boards, board],
    boardCounter: boardId,
    columnCounter: state.columnCounter + columns.length,
  };
}

export function renameBoard(
  state: KanbanState,
  boardId: number,
  name: string,
): KanbanState {
  return updateBoard(state, boardId, (board) => ({
    ...board,
    name: normalizeBoardName(name),
  }));
}

export function removeBoard(state: KanbanState, boardId: number): KanbanState {
  return {
    ...state,
    boards: state.boards.filter((board) => board.id !== boardId),
  };
}

export function addColumn(
  state: KanbanState,
  boardId: number,
  name: string,
): KanbanState {
  if (!findBoard(state, boardId)) {
    return state;
  }
  const column: KanbanColumn = {
    id: state.columnCounter + 1,
    name: normalizeColumnName(name),
    color: null,
    cards: [],
  };
  return {
    ...updateColumns(state, boardId, (columns) => [...columns, column]),
    columnCounter: column.id,
  };
}

export function renameColumn(
  state: KanbanState,
  boardId: number,
  columnId: number,
  name: string,
): KanbanState {
  return updateColumns(state, boardId, (columns) =>
    columns.map((column) =>
      column.id === columnId
        ? { ...column, name: normalizeColumnName(name) }
        : column,
    ),
  );
}

export function setColumnColor(
  state: KanbanState,
  boardId: number,
  columnId: number,
  color: string | null,
): KanbanState {
  const normalized = normalizeColor(color);
  return updateColumns(state, boardId, (columns) =>
    columns.map((column) =>
      column.id === columnId ? { ...column, color: normalized } : column,
    ),
  );
}

export function resolveCardColor(
  column: Pick<KanbanColumn, "color">,
  card: Pick<KanbanCard, "color">,
): string | null {
  return column.color ?? card.color;
}

export function removeColumn(
  state: KanbanState,
  boardId: number,
  columnId: number,
): KanbanState {
  return updateColumns(state, boardId, (columns) =>
    columns.filter((column) => column.id !== columnId),
  );
}

export function moveColumn(
  state: KanbanState,
  boardId: number,
  columnId: number,
  direction: ColumnDirection,
): KanbanState {
  return updateColumns(state, boardId, (columns) => {
    const from = columns.findIndex((column) => column.id === columnId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= columns.length) {
      return columns;
    }
    const next = [...columns];
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  });
}

export function reorderColumn(
  state: KanbanState,
  boardId: number,
  columnId: number,
  toIndex: number,
): KanbanState {
  return updateColumns(state, boardId, (columns) => {
    const from = columns.findIndex((column) => column.id === columnId);
    if (from < 0) {
      return columns;
    }
    const target = Math.max(0, Math.min(toIndex, columns.length - 1));
    if (target === from) {
      return columns;
    }
    const next = [...columns];
    const [moved] = next.splice(from, 1);
    next.splice(target, 0, moved);
    return next;
  });
}

export function clearColumn(
  state: KanbanState,
  boardId: number,
  columnId: number,
): KanbanState {
  return updateColumns(state, boardId, (columns) =>
    columns.map((column) =>
      column.id === columnId ? { ...column, cards: [] } : column,
    ),
  );
}

export function addCard(
  state: KanbanState,
  boardId: number,
  columnId: number,
  title: string,
  createdAt: number = Date.now(),
): KanbanState {
  const board = findBoard(state, boardId);
  if (!board || !board.columns.some((column) => column.id === columnId)) {
    return state;
  }
  const card: KanbanCard = {
    id: state.cardCounter + 1,
    title: normalizeCardTitle(title),
    description: "",
    color: null,
    dueDate: null,
    checklist: [],
    createdAt,
  };
  return {
    ...updateColumns(state, boardId, (columns) =>
      columns.map((column) =>
        column.id === columnId
          ? { ...column, cards: [...column.cards, card] }
          : column,
      ),
    ),
    cardCounter: card.id,
  };
}

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const LIGHT_COLOR_THRESHOLD = 150;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR_PATTERN.test(value);
}

function normalizeColor(color: string | null): string | null {
  return isHexColor(color) ? color.toLowerCase() : null;
}

export function isLightColor(color: string): boolean {
  if (!isHexColor(color)) {
    return false;
  }
  const red = parseInt(color.slice(1, 3), 16);
  const green = parseInt(color.slice(3, 5), 16);
  const blue = parseInt(color.slice(5, 7), 16);
  return (red * 299 + green * 587 + blue * 114) / 1000 > LIGHT_COLOR_THRESHOLD;
}

function normalizeDueDate(dueDate: string | null): string | null {
  return dueDate !== null && isValidDueDate(dueDate) ? dueDate : null;
}

function applyPatch(card: KanbanCard, patch: CardPatch): KanbanCard {
  return {
    ...card,
    ...(patch.title !== undefined && { title: normalizeCardTitle(patch.title) }),
    ...(patch.description !== undefined && {
      description: patch.description.slice(0, MAX_DESCRIPTION_LENGTH),
    }),
    ...(patch.color !== undefined && { color: normalizeColor(patch.color) }),
    ...(patch.dueDate !== undefined && { dueDate: normalizeDueDate(patch.dueDate) }),
    ...(patch.checklist !== undefined && { checklist: patch.checklist }),
  };
}

export function updateCard(
  state: KanbanState,
  boardId: number,
  cardId: number,
  patch: CardPatch,
): KanbanState {
  return updateColumns(state, boardId, (columns) =>
    columns.map((column) => ({
      ...column,
      cards: column.cards.map((card) =>
        card.id === cardId ? applyPatch(card, patch) : card,
      ),
    })),
  );
}

export function removeCard(
  state: KanbanState,
  boardId: number,
  cardId: number,
): KanbanState {
  return updateColumns(state, boardId, (columns) =>
    columns.map((column) => ({
      ...column,
      cards: column.cards.filter((card) => card.id !== cardId),
    })),
  );
}

export function duplicateCard(
  state: KanbanState,
  boardId: number,
  cardId: number,
  createdAt: number = Date.now(),
): KanbanState {
  const board = findBoard(state, boardId);
  const column = board ? findCardColumn(board, cardId) : null;
  const original = board ? findCard(board, cardId) : null;
  if (!column || !original) {
    return state;
  }
  const copy: KanbanCard = {
    ...original,
    id: state.cardCounter + 1,
    checklist: original.checklist.map((item) => ({ ...item })),
    createdAt,
  };
  return {
    ...updateColumns(state, boardId, (columns) =>
      columns.map((entry) => {
        if (entry.id !== column.id) {
          return entry;
        }
        const index = entry.cards.findIndex((card) => card.id === cardId);
        return {
          ...entry,
          cards: [...entry.cards.slice(0, index + 1), copy, ...entry.cards.slice(index + 1)],
        };
      }),
    ),
    cardCounter: copy.id,
  };
}

export function moveCard(
  state: KanbanState,
  boardId: number,
  cardId: number,
  toColumnId: number,
  toIndex: number,
): KanbanState {
  const board = findBoard(state, boardId);
  if (!board) {
    return state;
  }
  const card = findCard(board, cardId);
  if (!card || !board.columns.some((column) => column.id === toColumnId)) {
    return state;
  }
  return updateColumns(state, boardId, (columns) =>
    columns.map((column) => {
      const cards = column.cards.filter((entry) => entry.id !== cardId);
      if (column.id !== toColumnId) {
        return { ...column, cards };
      }
      const index = Math.max(0, Math.min(toIndex, cards.length));
      return {
        ...column,
        cards: [...cards.slice(0, index), card, ...cards.slice(index)],
      };
    }),
  );
}

export function addChecklistItem(
  checklist: KanbanChecklistItem[],
  text: string,
): KanbanChecklistItem[] {
  const trimmed = text.trim().slice(0, MAX_CHECKLIST_TEXT_LENGTH).trim();
  if (!trimmed) {
    return checklist;
  }
  const id = checklist.reduce((highest, item) => Math.max(highest, item.id), 0) + 1;
  return [...checklist, { id, text: trimmed, done: false }];
}

export function toggleChecklistItem(
  checklist: KanbanChecklistItem[],
  itemId: number,
): KanbanChecklistItem[] {
  return checklist.map((item) =>
    item.id === itemId ? { ...item, done: !item.done } : item,
  );
}

export function removeChecklistItem(
  checklist: KanbanChecklistItem[],
  itemId: number,
): KanbanChecklistItem[] {
  return checklist.filter((item) => item.id !== itemId);
}

export function countChecklist(checklist: KanbanChecklistItem[]): {
  done: number;
  total: number;
} {
  return {
    done: checklist.filter((item) => item.done).length,
    total: checklist.length,
  };
}

export function isValidDueDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function formatLocalDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getDueStatus(dueDate: string | null, today: string): DueStatus | null {
  if (dueDate === null || !isValidDueDate(dueDate) || !isValidDueDate(today)) {
    return null;
  }
  const days =
    (Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
    DAY_MS;
  if (days < 0) {
    return "overdue";
  }
  return days <= DUE_SOON_DAYS ? "soon" : "later";
}

export function formatDueDate(dueDate: string): string {
  if (!isValidDueDate(dueDate)) {
    return dueDate;
  }
  return new Date(`${dueDate}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function isFilterActive(filter: CardFilter): boolean {
  return filter.query.trim() !== "";
}

export function matchesFilter(card: KanbanCard, filter: CardFilter): boolean {
  const query = filter.query.trim().toLowerCase();
  if (!query) {
    return true;
  }
  return (
    card.title.toLowerCase().includes(query) ||
    card.description.toLowerCase().includes(query) ||
    card.checklist.some((item) => item.text.toLowerCase().includes(query))
  );
}

export function countBoardCards(board: KanbanBoard): number {
  return board.columns.reduce((total, column) => total + column.cards.length, 0);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isChecklistItem(value: unknown): value is KanbanChecklistItem {
  if (!value || typeof value !== "object") {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    isNumber(item.id) && typeof item.text === "string" && typeof item.done === "boolean"
  );
}

function isCard(value: unknown): value is KanbanCard {
  if (!value || typeof value !== "object") {
    return false;
  }
  const card = value as Record<string, unknown>;
  return (
    isNumber(card.id) &&
    typeof card.title === "string" &&
    typeof card.description === "string" &&
    (card.color === null || isHexColor(card.color)) &&
    (card.dueDate === null ||
      (typeof card.dueDate === "string" && isValidDueDate(card.dueDate))) &&
    Array.isArray(card.checklist) &&
    card.checklist.every(isChecklistItem) &&
    isNumber(card.createdAt)
  );
}

function isColumn(value: unknown): value is KanbanColumn {
  if (!value || typeof value !== "object") {
    return false;
  }
  const column = value as Record<string, unknown>;
  return (
    isNumber(column.id) &&
    typeof column.name === "string" &&
    (column.color === null || isHexColor(column.color)) &&
    Array.isArray(column.cards) &&
    column.cards.every(isCard)
  );
}

function isBoard(value: unknown): value is KanbanBoard {
  if (!value || typeof value !== "object") {
    return false;
  }
  const board = value as Record<string, unknown>;
  return (
    isNumber(board.id) &&
    typeof board.name === "string" &&
    isNumber(board.createdAt) &&
    Array.isArray(board.columns) &&
    board.columns.every(isColumn)
  );
}

export function isValidKanbanState(value: unknown): value is KanbanState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const state = value as Record<string, unknown>;
  return (
    Array.isArray(state.boards) &&
    state.boards.every(isBoard) &&
    isNumber(state.boardCounter) &&
    isNumber(state.columnCounter) &&
    isNumber(state.cardCounter)
  );
}

function migrateLegacyCard(card: unknown): unknown {
  if (!card || typeof card !== "object" || !("labels" in card)) {
    return card;
  }
  const { labels, ...rest } = card as Record<string, unknown>;
  if ("color" in rest) {
    return rest;
  }
  const firstLabel = Array.isArray(labels) ? labels[0] : undefined;
  const preset = KANBAN_COLOR_PRESETS.find((entry) => entry.name.toLowerCase() === firstLabel);
  return { ...rest, color: preset?.value ?? null };
}

function migrateLegacyState(value: unknown): unknown {
  if (!value || typeof value !== "object" || !Array.isArray((value as KanbanState).boards)) {
    return value;
  }
  const state = value as KanbanState;
  return {
    ...state,
    boards: state.boards.map((board) =>
      board && typeof board === "object" && Array.isArray(board.columns)
        ? {
            ...board,
            columns: board.columns.map((column) =>
              column && typeof column === "object" && Array.isArray(column.cards)
                ? { ...column, color: column.color ?? null, cards: column.cards.map(migrateLegacyCard) }
                : column,
            ),
          }
        : board,
    ),
  };
}

export function normalizeKanbanState(value: unknown): KanbanState | null {
  const migrated = migrateLegacyState(value);
  return isValidKanbanState(migrated) ? migrated : null;
}
