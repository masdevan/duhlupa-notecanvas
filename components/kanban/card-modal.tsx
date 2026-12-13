"use client";

import { useState } from "react";
import IconClose from "../icons/close";
import IconCopy from "../icons/copy";
import IconTrash from "../icons/trash";
import ChecklistEditor from "./checklist-editor";
import ColorPicker from "./color-picker";
import { type CardPatch } from "../../lib/kanban";
import type { KanbanCard, KanbanColumn } from "../../lib/types";

type CardModalProps = {
  card: KanbanCard;
  columnId: number;
  columns: KanbanColumn[];
  columnColor: string | null;
  onChange: (patch: CardPatch) => void;
  onMove: (columnId: number) => void;
  onDelete: () => void;
  onDuplicate: (patch: CardPatch) => void;
  onClose: () => void;
};

const SECTION_LABEL = "mb-1.5 block font-mono text-[11px] text-foreground/40";
const FIELD_CLASS =
  "w-full rounded-sm border border-edge bg-base px-2 font-mono text-base text-foreground caret-accent outline-none placeholder:text-foreground/30 focus:border-accent [@media(pointer:fine)]:text-xs";

export default function CardModal({
  card,
  columnId,
  columns,
  columnColor,
  onChange,
  onMove,
  onDelete,
  onDuplicate,
  onClose,
}: CardModalProps) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description);

  function getTextPatch(): CardPatch {
    const patch: CardPatch = {};
    if (title.trim() !== card.title) {
      patch.title = title;
    }
    if (description !== card.description) {
      patch.description = description;
    }
    return patch;
  }

  function commitText() {
    const patch = getTextPatch();
    if (Object.keys(patch).length > 0) {
      onChange(patch);
    }
  }

  function close() {
    commitText();
    onClose();
  }

  return (
    <div
      onClick={close}
      className="modal-backdrop fixed inset-0 z-60 flex items-end justify-center bg-black/40 backdrop-blur-md sm:items-center"
    >
      <div
        role="dialog"
        aria-label="Card details"
        onClick={(event) => event.stopPropagation()}
        className="modal-panel editor-scroll max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-md border border-edge bg-raised p-4 shadow-2xl sm:w-[calc(100%-2rem)] sm:rounded-sm sm:p-5"
      >
        <div className="flex items-start gap-2">
          <input
            value={title}
            aria-label="Card title"
            onChange={(event) => setTitle(event.target.value)}
            onBlur={commitText}
            className="h-10 min-w-0 flex-1 rounded-sm border border-transparent bg-transparent px-2 font-mono text-base text-foreground caret-accent outline-none hover:border-edge focus:border-accent"
          />
          <button
            type="button"
            aria-label="Close card"
            onClick={close}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/50 transition-colors hover:bg-foreground/10 hover:text-foreground"
          >
            <IconClose size={14} />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0">
              <span className={SECTION_LABEL}>List</span>
              <select
                value={columnId}
                aria-label="Card list"
                onChange={(event) => onMove(Number(event.target.value))}
                className={`${FIELD_CLASS} h-10 [@media(pointer:fine)]:h-8`}
              >
                {columns.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="min-w-0">
              <span className={SECTION_LABEL}>Due date</span>
              <div className="flex gap-1">
                <input
                  type="date"
                  value={card.dueDate ?? ""}
                  aria-label="Due date"
                  onChange={(event) =>
                    onChange({ dueDate: event.target.value || null })
                  }
                  className={`${FIELD_CLASS} h-10 min-w-0 flex-1 scheme-dark [@media(pointer:fine)]:h-8`}
                />
                {card.dueDate && (
                  <button
                    type="button"
                    aria-label="Clear due date"
                    onClick={() => onChange({ dueDate: null })}
                    className="flex h-10 w-8 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/40 transition-colors hover:bg-foreground/10 hover:text-foreground [@media(pointer:fine)]:h-8"
                  >
                    <IconClose size={12} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {columnColor === null && (
            <div>
              <span className={SECTION_LABEL}>Color</span>
              <ColorPicker value={card.color} onChange={(color) => onChange({ color })} />
            </div>
          )}

          <label className="block">
            <span className={SECTION_LABEL}>Description</span>
            <textarea
              value={description}
              rows={4}
              aria-label="Card description"
              placeholder="Add a description..."
              onChange={(event) => setDescription(event.target.value)}
              onBlur={commitText}
              className={`${FIELD_CLASS} resize-y py-2`}
            />
          </label>

          <div>
            <span className={SECTION_LABEL}>Checklist</span>
            <ChecklistEditor
              checklist={card.checklist}
              onChange={(checklist) => onChange({ checklist })}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-between gap-2 border-t border-edge pt-4">
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Delete card"
              onClick={onDelete}
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-sm px-3 font-mono text-xs text-red-400 transition-colors hover:bg-red-500/10 [@media(pointer:fine)]:h-8"
            >
              <IconTrash size={14} />
              <span>Delete</span>
            </button>
            <button
              type="button"
              aria-label="Duplicate card"
              onClick={() => onDuplicate(getTextPatch())}
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-sm px-3 font-mono text-xs text-foreground/70 transition-colors hover:bg-foreground/10 hover:text-foreground [@media(pointer:fine)]:h-8"
            >
              <IconCopy size={14} />
              <span>Duplicate</span>
            </button>
          </div>
          <button
            type="button"
            onClick={close}
            className="h-10 cursor-pointer rounded-sm bg-accent px-5 font-mono text-xs text-base transition-colors hover:brightness-110 [@media(pointer:fine)]:h-8"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
