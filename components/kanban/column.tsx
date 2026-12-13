"use client";

import { useState, type PointerEvent, type ReactNode } from "react";
import IconPlus from "../icons/plus";
import CardItem from "./card-item";
import ColumnMenu from "./column-menu";
import EditableTitle from "./editable-title";
import InlineComposer from "./inline-composer";
import {
  matchesFilter,
  resolveCardColor,
  type CardFilter,
  type ColumnDirection,
} from "../../lib/kanban";
import type { KanbanColumn } from "../../lib/types";

type ColumnProps = {
  column: KanbanColumn;
  index: number;
  count: number;
  today: string;
  filter: CardFilter;
  draggingCardId: number | null;
  dropIndex: number | null;
  onRename: (name: string) => void;
  onMove: (direction: ColumnDirection) => void;
  onColor: (color: string | null) => void;
  onClear: () => void;
  onDelete: () => void;
  onAddCard: (title: string) => void;
  onOpenCard: (cardId: number) => void;
  onCardPointerDown: (event: PointerEvent<HTMLDivElement>, cardId: number) => void;
  hidden?: boolean;
  onHeaderPointerDown?: (event: PointerEvent<HTMLDivElement>) => void;
  shouldSuppressHeaderClick?: () => boolean;
};

function DropPlaceholder() {
  return (
    <div
      data-drop-placeholder
      className="h-12 rounded-sm border border-dashed border-accent/70 bg-accent/10"
    />
  );
}

export default function Column({
  column,
  index,
  count,
  today,
  filter,
  draggingCardId,
  dropIndex,
  onRename,
  onMove,
  onColor,
  onClear,
  onDelete,
  onAddCard,
  onOpenCard,
  onCardPointerDown,
  hidden = false,
  onHeaderPointerDown,
  shouldSuppressHeaderClick,
}: ColumnProps) {
  const [composing, setComposing] = useState(false);
  const visible = column.cards.filter((card) => matchesFilter(card, filter));
  const items: ReactNode[] = [];
  let shown = 0;
  for (const card of visible) {
    if (card.id === draggingCardId) {
      items.push(
        <CardItem
          key={card.id}
          card={card}
          color={resolveCardColor(column, card)}
          today={today}
          hidden
        />,
      );
      continue;
    }
    if (dropIndex === shown) {
      items.push(<DropPlaceholder key="placeholder" />);
    }
    items.push(
      <CardItem
        key={card.id}
        card={card}
        color={resolveCardColor(column, card)}
        today={today}
        onOpen={onOpenCard}
        onPointerDown={onCardPointerDown}
      />,
    );
    shown += 1;
  }
  if (dropIndex !== null && dropIndex >= shown) {
    items.push(<DropPlaceholder key="placeholder" />);
  }

  return (
    <section
      data-column-id={column.id}
      aria-label={`List ${column.name}`}
      className={`max-h-full w-72 shrink-0 flex-col rounded-sm border border-foreground/10 bg-base ${
        hidden ? "hidden" : "flex"
      }`}
    >
      <div
        data-column-header
        onPointerDown={onHeaderPointerDown}
        onClickCapture={(event) => {
          if (shouldSuppressHeaderClick?.()) {
            event.stopPropagation();
            event.preventDefault();
          }
        }}
        className="flex cursor-grab items-center gap-1 px-1.5 pt-1.5 [-webkit-touch-callout:none]"
      >
        <EditableTitle
          value={column.name}
          label={`Rename list ${column.name}`}
          onCommit={onRename}
        />
        <span
          aria-label="Card count"
          className="shrink-0 rounded-full bg-foreground/[0.08] px-2 py-0.5 font-mono text-[10px] text-foreground/50"
        >
          {visible.length}
        </span>
        <ColumnMenu
          name={column.name}
          canMoveLeft={index > 0}
          canMoveRight={index < count - 1}
          color={column.color}
          onMove={onMove}
          onColor={onColor}
          onClear={onClear}
          onDelete={onDelete}
        />
      </div>
      <div
        data-card-list
        className="editor-scroll flex min-h-2 flex-1 flex-col gap-2 overflow-y-auto p-2"
      >
        {items}
      </div>
      <div className="p-2 pt-0">
        {composing ? (
          <InlineComposer
            multiline
            placeholder="Card title..."
            submitLabel="Add card"
            onSubmit={onAddCard}
            onCancel={() => setComposing(false)}
          />
        ) : (
          <button
            type="button"
            aria-label={`Add card to ${column.name}`}
            onClick={() => setComposing(true)}
            className="flex h-9 w-full cursor-pointer items-center gap-1.5 rounded-sm px-2 font-mono text-xs text-foreground/50 transition-colors hover:bg-foreground/[0.06] hover:text-foreground [@media(pointer:fine)]:h-8"
          >
            <IconPlus size={12} />
            <span>Add card</span>
          </button>
        )}
      </div>
    </section>
  );
}
