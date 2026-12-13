import CardItem from "./card-item";
import { resolveCardColor } from "../../lib/kanban";
import type { KanbanColumn } from "../../lib/types";

type ColumnGhostProps = {
  column: KanbanColumn;
  today: string;
};

const GHOST_CARD_LIMIT = 4;

export default function ColumnGhost({ column, today }: ColumnGhostProps) {
  return (
    <div className="rotate-2 rounded-sm border border-accent bg-base shadow-2xl shadow-black/60">
      <div className="flex items-center gap-1 px-3 pt-3">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
          {column.name}
        </span>
        <span className="shrink-0 rounded-full bg-foreground/[0.08] px-2 py-0.5 font-mono text-[10px] text-foreground/50">
          {column.cards.length}
        </span>
      </div>
      <div className="flex flex-col gap-2 p-2">
        {column.cards.slice(0, GHOST_CARD_LIMIT).map((card) => (
          <CardItem
            key={card.id}
            card={card}
            color={resolveCardColor(column, card)}
            today={today}
          />
        ))}
      </div>
    </div>
  );
}
