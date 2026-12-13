"use client";

import { useState } from "react";
import IconCheck from "../icons/check";
import IconClose from "../icons/close";
import {
  addChecklistItem,
  countChecklist,
  removeChecklistItem,
  toggleChecklistItem,
} from "../../lib/kanban";
import type { KanbanChecklistItem } from "../../lib/types";

type ChecklistEditorProps = {
  checklist: KanbanChecklistItem[];
  onChange: (checklist: KanbanChecklistItem[]) => void;
};

export default function ChecklistEditor({ checklist, onChange }: ChecklistEditorProps) {
  const [text, setText] = useState("");
  const { done, total } = countChecklist(checklist);
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  function add() {
    const next = addChecklistItem(checklist, text);
    if (next !== checklist) {
      onChange(next);
    }
    setText("");
  }

  return (
    <div className="space-y-2">
      {total > 0 && (
        <div className="flex items-center gap-2">
          <span className="w-9 font-mono text-[11px] text-foreground/50">{percent}%</span>
          <div
            role="progressbar"
            aria-label="Checklist progress"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10"
          >
            <div
              style={{ width: `${percent}%` }}
              className={`h-full rounded-full transition-all ${
                percent === 100 ? "bg-green-500" : "bg-accent"
              }`}
            />
          </div>
        </div>
      )}
      <ul className="space-y-1">
        {checklist.map((item) => (
          <li key={item.id} className="group flex items-center gap-2">
            <button
              type="button"
              role="checkbox"
              aria-checked={item.done}
              aria-label={`Toggle ${item.text}`}
              onClick={() => onChange(toggleChecklistItem(checklist, item.id))}
              className={`flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-sm border transition-colors ${
                item.done
                  ? "border-accent bg-accent text-base"
                  : "border-foreground/25 text-transparent hover:border-accent"
              }`}
            >
              <IconCheck size={12} />
            </button>
            <span
              className={`min-w-0 flex-1 wrap-anywhere font-mono text-xs ${
                item.done ? "text-foreground/40 line-through" : "text-foreground"
              }`}
            >
              {item.text}
            </span>
            <button
              type="button"
              aria-label={`Remove ${item.text}`}
              onClick={() => onChange(removeChecklistItem(checklist, item.id))}
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/30 transition-colors hover:bg-red-500/10 hover:text-red-400"
            >
              <IconClose size={12} />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input
          value={text}
          aria-label="New checklist item"
          placeholder="Add an item..."
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              add();
            }
          }}
          className="h-9 min-w-0 flex-1 rounded-sm border border-edge bg-base px-2 font-mono text-base text-foreground caret-accent outline-none placeholder:text-foreground/30 focus:border-accent [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:text-xs"
        />
        <button
          type="button"
          onClick={add}
          className="h-9 cursor-pointer rounded-sm border border-edge px-3 font-mono text-xs text-foreground/70 transition-colors hover:border-accent hover:text-foreground [@media(pointer:fine)]:h-8"
        >
          Add
        </button>
      </div>
    </div>
  );
}
