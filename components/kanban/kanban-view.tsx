"use client";

import { useEffect, useState } from "react";
import ConfirmDialog from "../confirm-dialog";
import { useHistoryId } from "../use-history-id";
import BoardList from "./board-list";
import BoardView from "./board-view";
import CardModal from "./card-modal";
import KanbanHeader from "./kanban-header";
import NameModal from "./name-modal";
import {
  addBoard,
  addCard,
  addColumn,
  clearColumn,
  duplicateCard,
  findBoard,
  findCard,
  findCardColumn,
  moveCard,
  moveColumn,
  removeBoard,
  removeCard,
  removeColumn,
  setColumnColor,
  reorderColumn,
  renameBoard,
  renameColumn,
  updateCard,
  type CardFilter,
  type CardPatch,
  type ColumnDirection,
} from "../../lib/kanban";
import {
  defaultKanbanState,
  initStorage,
  initialKanbanState,
  saveKanbanState,
} from "../../lib/storage";
import type { KanbanState } from "../../lib/types";

type NameDialog = "new-board" | "rename-board" | null;

type PendingDelete =
  | { kind: "board"; boardId: number }
  | { kind: "column"; columnId: number }
  | { kind: "clear"; columnId: number }
  | { kind: "card"; cardId: number };

const NO_FILTER: CardFilter = { query: "" };

export default function KanbanView() {
  const [state, setState] = useState<KanbanState>(defaultKanbanState);
  const { id: boardId, setId: setBoardId, restore } = useHistoryId("kanban-board", true);
  const { id: cardId, setId: setCardId } = useHistoryId("kanban-card");
  const [nameDialog, setNameDialog] = useState<NameDialog>(null);
  const [pending, setPending] = useState<PendingDelete | null>(null);
  const [filter, setFilter] = useState<CardFilter>(NO_FILTER);

  const board = boardId === null ? null : findBoard(state, boardId);
  const card = board && cardId !== null ? findCard(board, cardId) : null;
  const cardColumn = board && card ? findCardColumn(board, card.id) : null;

  useEffect(() => {
    initStorage().then(() => {
      const loaded = initialKanbanState();
      setState(loaded);
      restore((id) => loaded.boards.some((entry) => entry.id === id));
    });
  }, [restore]);

  useEffect(() => {
    function reload() {
      setNameDialog(null);
      setPending(null);
      setCardId(null);
      setFilter(NO_FILTER);
      initStorage().then(() => {
        const next = initialKanbanState();
        setState(next);
        setBoardId((current) =>
          next.boards.some((entry) => entry.id === current) ? current : null,
        );
      });
    }
    window.addEventListener("duhlupa-data-changed", reload);
    return () => window.removeEventListener("duhlupa-data-changed", reload);
  }, [setBoardId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNameDialog(null);
        setPending(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function commit(next: KanbanState) {
    setState(next);
    saveKanbanState(next);
  }

  function openBoard(id: number) {
    setFilter(NO_FILTER);
    setBoardId(id);
  }

  function submitName(name: string) {
    if (nameDialog === "new-board") {
      const next = addBoard(state, name);
      commit(next);
      openBoard(next.boardCounter);
    } else if (nameDialog === "rename-board" && board) {
      commit(renameBoard(state, board.id, name));
    }
    setNameDialog(null);
  }

  function changeCard(patch: CardPatch) {
    if (board && card) {
      commit(updateCard(state, board.id, card.id, patch));
    }
  }

  function duplicateCurrentCard(patch: CardPatch) {
    if (board && card) {
      commit(duplicateCard(updateCard(state, board.id, card.id, patch), board.id, card.id));
      setCardId(null);
    }
  }

  function moveCardToColumn(columnId: number) {
    if (board && card) {
      const target = board.columns.find((column) => column.id === columnId);
      commit(moveCard(state, board.id, card.id, columnId, target?.cards.length ?? 0));
    }
  }

  function confirmDelete() {
    if (!pending) {
      return;
    }
    if (pending.kind === "board") {
      commit(removeBoard(state, pending.boardId));
      if (boardId === pending.boardId) {
        setBoardId(null);
      }
      setPending(null);
      return;
    }
    if (!board) {
      return;
    }
    if (pending.kind === "column") {
      commit(removeColumn(state, board.id, pending.columnId));
    } else if (pending.kind === "clear") {
      commit(clearColumn(state, board.id, pending.columnId));
    } else {
      commit(removeCard(state, board.id, pending.cardId));
      setCardId(null);
    }
    setPending(null);
  }

  function describePending(): string {
    if (!pending) {
      return "";
    }
    if (pending.kind === "board") {
      const target = findBoard(state, pending.boardId);
      return `Delete board "${target?.name}" and everything in it?`;
    }
    if (!board) {
      return "";
    }
    if (pending.kind === "card") {
      return "Delete this card?";
    }
    const column = board.columns.find((entry) => entry.id === pending.columnId);
    return pending.kind === "clear"
      ? `Delete every card in "${column?.name}"?`
      : `Delete list "${column?.name}" and its cards?`;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <KanbanHeader
        boardName={board?.name ?? null}
        onBack={() => setBoardId(null)}
        onNewBoard={() => setNameDialog("new-board")}
        onRenameBoard={() => setNameDialog("rename-board")}
        onDeleteBoard={() => board && setPending({ kind: "board", boardId: board.id })}
      />
      {board ? (
        <BoardView
          board={board}
          filter={filter}
          onFilterChange={setFilter}
          onAddColumn={(name) => commit(addColumn(state, board.id, name))}
          onRenameColumn={(columnId, name) =>
            commit(renameColumn(state, board.id, columnId, name))
          }
          onMoveColumn={(columnId, direction: ColumnDirection) =>
            commit(moveColumn(state, board.id, columnId, direction))
          }
          onColorColumn={(columnId, color) =>
            commit(setColumnColor(state, board.id, columnId, color))
          }
          onClearColumn={(columnId) => setPending({ kind: "clear", columnId })}
          onDeleteColumn={(columnId) => setPending({ kind: "column", columnId })}
          onAddCard={(columnId, title) =>
            commit(addCard(state, board.id, columnId, title))
          }
          onReorderColumn={(columnId, index) =>
            commit(reorderColumn(state, board.id, columnId, index))
          }
          onOpenCard={setCardId}
          onMoveCard={(id, columnId, index) =>
            commit(moveCard(state, board.id, id, columnId, index))
          }
        />
      ) : (
        <BoardList
          boards={state.boards}
          onOpen={openBoard}
          onCreate={() => setNameDialog("new-board")}
          onDelete={(id) => setPending({ kind: "board", boardId: id })}
        />
      )}
      {board && card && cardColumn && (
        <CardModal
          key={card.id}
          card={card}
          columnId={cardColumn.id}
          columns={board.columns}
          columnColor={cardColumn.color}
          onChange={changeCard}
          onMove={moveCardToColumn}
          onDelete={() => setPending({ kind: "card", cardId: card.id })}
          onDuplicate={duplicateCurrentCard}
          onClose={() => setCardId(null)}
        />
      )}
      {nameDialog && (
        <NameModal
          title={nameDialog === "new-board" ? "New board" : "Rename board"}
          placeholder="Board name..."
          confirmLabel={nameDialog === "new-board" ? "Create" : "Save"}
          initialValue={nameDialog === "rename-board" ? board?.name : ""}
          onSubmit={submitName}
          onCancel={() => setNameDialog(null)}
        />
      )}
      {pending && (
        <ConfirmDialog
          danger
          message={describePending()}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={confirmDelete}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}
