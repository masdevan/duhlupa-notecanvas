"use client";

import IconClose from "../icons/close";
import { isFilterActive, type CardFilter } from "../../lib/kanban";
import { FIELD_CLASS } from "../control-classes";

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
        className={`${FIELD_CLASS} min-w-0 flex-1 sm:max-w-56`}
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
