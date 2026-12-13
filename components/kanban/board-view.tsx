"use client";

import { useRef, useState } from "react";
import IconPlus from "../icons/plus";
import BoardToolbar from "./board-toolbar";
import CardItem from "./card-item";
import Column from "./column";
import ColumnGhost from "./column-ghost";
import InlineComposer from "./inline-composer";
import { useCardDrag } from "./use-card-drag";
import { useColumnDrag } from "./use-column-drag";
import {
  findCard,
  formatLocalDate,
  isFilterActive,
  type CardFilter,
  type ColumnDirection,
} from "../../lib/kanban";
import { arrangeColumns } from "../../lib/kanban-drag";
import type { KanbanBoard, KanbanColumn } from "../../lib/types";

type BoardViewProps = {
  board: KanbanBoard;
  filter: CardFilter;
  onFilterChange: (filter: CardFilter) => void;
  onAddColumn: (name: string) => void;
  onRenameColumn: (columnId: number, name: string) => void;
  onMoveColumn: (columnId: number, direction: ColumnDirection) => void;
  onColorColumn: (columnId: number, color: string | null) => void;
  onClearColumn: (columnId: number) => void;
  onDeleteColumn: (columnId: number) => void;
  onAddCard: (columnId: number, title: string) => void;
  onOpenCard: (cardId: number) => void;
  onMoveCard: (cardId: number, columnId: number, index: number) => void;
  onReorderColumn: (columnId: number, index: number) => void;
};

function ColumnDropPlaceholder() {
  return (
    <div
      data-column-placeholder
      className="h-24 w-72 shrink-0 rounded-sm border border-dashed border-accent/70 bg-accent/10"
    />
  );
}

export default function BoardView({
  board,
  filter,
  onFilterChange,
  onAddColumn,
  onRenameColumn,
  onMoveColumn,
  onColorColumn,
  onClearColumn,
  onDeleteColumn,
  onAddCard,
  onOpenCard,
  onMoveCard,
  onReorderColumn,
}: BoardViewProps) {
  const [addingColumn, setAddingColumn] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const filtering = isFilterActive(filter);
  const today = formatLocalDate(new Date());
  const { drag, startDrag, shouldSuppressClick } = useCardDrag({
    containerRef: scrollerRef,
    enabled: !filtering,
    onDrop: (cardId, target) => onMoveCard(cardId, target.columnId, target.index),
  });
  const draggedCard = drag ? findCard(board, drag.cardId) : null;
  const columnDrag = useColumnDrag({
    containerRef: scrollerRef,
    onDrop: onReorderColumn,
  });
  const draggedColumn = columnDrag.drag
    ? board.columns.find((column) => column.id === columnDrag.drag?.columnId) ?? null
    : null;
  const arranged =
    draggedColumn && columnDrag.drag
      ? arrangeColumns(board.columns, draggedColumn.id, columnDrag.drag.index)
      : board.columns;

  function renderColumn(column: KanbanColumn, hidden: boolean) {
    return (
      <Column
        key={column.id}
        column={column}
        index={board.columns.indexOf(column)}
        count={board.columns.length}
        today={today}
        filter={filter}
        hidden={hidden}
        draggingCardId={drag?.cardId ?? null}
        dropIndex={drag?.target?.columnId === column.id ? drag.target.index : null}
        onRename={(name) => onRenameColumn(column.id, name)}
        onMove={(direction) => onMoveColumn(column.id, direction)}
        onColor={(color) => onColorColumn(column.id, color)}
        onClear={() => onClearColumn(column.id)}
        onDelete={() => onDeleteColumn(column.id)}
        onAddCard={(title) => onAddCard(column.id, title)}
        onOpenCard={(cardId) => {
          if (!shouldSuppressClick()) {
            onOpenCard(cardId);
          }
        }}
        onCardPointerDown={(event, cardId) => startDrag(event, cardId)}
        onHeaderPointerDown={(event) => columnDrag.startDrag(event, column.id)}
        shouldSuppressHeaderClick={columnDrag.shouldSuppressClick}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-card">
      <BoardToolbar filter={filter} onChange={onFilterChange} />
      <div
        ref={scrollerRef}
        className="editor-scroll flex min-h-0 flex-1 items-start gap-3 overflow-x-auto overflow-y-hidden p-3 pb-3"
      >
        {arranged.map((column) =>
          column === null ? (
            <ColumnDropPlaceholder key="column-placeholder" />
          ) : (
            renderColumn(column, false)
          ),
        )}
        {draggedColumn && renderColumn(draggedColumn, true)}
        <div className="w-72 shrink-0">
          {addingColumn ? (
            <div className="rounded-sm border border-foreground/10 bg-base p-2">
              <InlineComposer
                placeholder="List name..."
                submitLabel="Add list"
                onSubmit={onAddColumn}
                onCancel={() => setAddingColumn(false)}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAddingColumn(true)}
              className="flex h-10 w-full cursor-pointer items-center gap-1.5 rounded-sm border border-dashed border-foreground/20 px-3 font-mono text-xs text-foreground/50 transition-colors hover:border-accent hover:text-foreground"
            >
              <IconPlus size={12} />
              <span>Add list</span>
            </button>
          )}
        </div>
      </div>
      {columnDrag.drag && draggedColumn && (
        <div
          aria-hidden
          style={{
            position: "fixed",
            left: columnDrag.drag.x - columnDrag.drag.offsetX,
            top: columnDrag.drag.y - columnDrag.drag.offsetY,
            width: columnDrag.drag.width,
          }}
          className="pointer-events-none z-80"
        >
          <ColumnGhost column={draggedColumn} today={today} />
        </div>
      )}
      {drag && draggedCard && (
        <div
          aria-hidden
          style={{
            position: "fixed",
            left: drag.x - drag.offsetX,
            top: drag.y - drag.offsetY,
            width: drag.width,
          }}
          className="pointer-events-none z-80"
        >
          <CardItem card={draggedCard} today={today} ghost />
        </div>
      )}
    </div>
  );
}
