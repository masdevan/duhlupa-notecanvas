"use client";

import { useState } from "react";

type EditableTitleProps = {
  value: string;
  label: string;
  onCommit: (value: string) => void;
};

export default function EditableTitle({ value, label, onCommit }: EditableTitleProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function finish() {
    if (draft !== null && draft.trim() !== "" && draft.trim() !== value) {
      onCommit(draft);
    }
    setDraft(null);
  }

  if (draft === null) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => setDraft(value)}
        className="min-w-0 flex-1 cursor-pointer truncate rounded-sm px-1.5 py-1 text-left font-mono text-xs text-foreground transition-colors hover:bg-foreground/[0.06]"
      >
        {value}
      </button>
    );
  }

  return (
    <input
      value={draft}
      autoFocus
      aria-label={label}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          finish();
        }
        if (event.key === "Escape") {
          setDraft(null);
        }
      }}
      className="h-7 min-w-0 flex-1 rounded-sm border border-accent bg-base px-1.5 font-mono text-base text-foreground caret-accent outline-none [@media(pointer:fine)]:text-xs"
    />
  );
}
