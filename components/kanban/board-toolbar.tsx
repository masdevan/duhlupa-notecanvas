"use client";

import IconClose from "../icons/close";
import { isFilterActive, type CardFilter } from "../../lib/kanban";

type BoardToolbarProps = {
  filter: CardFilter;
  onChange: (filter: CardFilter) => void;
};

export default function BoardToolbar({ filter, onChange }: BoardToolbarProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-edge bg-card px-3 py-2">
      <input
        value={filter.query}
        aria-label="Search cards"
        placeholder="Search cards..."
        onChange={(event) => onChange({ query: event.target.value })}
        className="h-9 min-w-0 flex-1 rounded-sm border border-edge bg-base px-2 font-mono text-base text-foreground caret-accent outline-none placeholder:text-foreground/30 focus:border-accent sm:max-w-56 [@media(pointer:fine)]:h-7 [@media(pointer:fine)]:text-xs"
      />
      {isFilterActive(filter) && (
        <button
          type="button"
          aria-label="Clear filters"
          onClick={() => onChange({ query: "" })}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-foreground/50 transition-colors hover:bg-foreground/10 hover:text-foreground"
        >
          <IconClose size={12} />
        </button>
      )}
    </div>
  );
}
