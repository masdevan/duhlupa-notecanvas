"use client";

import { useState } from "react";
import IconClose from "../icons/close";
import IconCopy from "../icons/copy";
import IconTrash from "../icons/trash";
import ChecklistEditor from "./checklist-editor";
import ColorPicker from "./color-picker";
import {
  BUTTON_PRIMARY_CLASS,
  BUTTON_TEXT_CLASS,
  FIELD_CLASS,
  ICON_BUTTON_CLASS,
  MODAL_BACKDROP_CLASS,
  MODAL_PANEL_CLASS,
  TEXTAREA_CLASS,
} from "../control-classes";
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
      className={`${MODAL_BACKDROP_CLASS} z-60`}
    >
      <div
        role="dialog"
        aria-label="Card details"
        onClick={(event) => event.stopPropagation()}
        className={`${MODAL_PANEL_CLASS} editor-scroll max-h-[85dvh] max-w-md overflow-y-auto`}
      >
        <div className="flex items-start gap-2">
          <input
            value={title}
            aria-label="Card title"
            onChange={(event) => setTitle(event.target.value)}
            onBlur={commitText}
            className="h-8 min-w-0 flex-1 rounded-sm border border-transparent bg-transparent px-3 font-mono text-sm text-foreground caret-accent outline-none hover:border-edge focus:border-accent"
          />
          <button
            type="button"
            aria-label="Close card"
            onClick={close}
            className={`${ICON_BUTTON_CLASS} text-foreground/50 hover:bg-foreground/10 hover:text-foreground`}
          >
            <IconClose size={14} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0">
              <span className={SECTION_LABEL}>List</span>
              <select
                value={columnId}
                aria-label="Card list"
                onChange={(event) => onMove(Number(event.target.value))}
                className={FIELD_CLASS}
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
                  className={`${FIELD_CLASS} min-w-0 flex-1 scheme-dark`}
                />
                {card.dueDate && (
                  <button
                    type="button"
                    aria-label="Clear due date"
                    onClick={() => onChange({ dueDate: null })}
                    className={`${ICON_BUTTON_CLASS} text-foreground/40 hover:bg-foreground/10 hover:text-foreground`}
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
              className={`${TEXTAREA_CLASS} resize-y`}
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

        <div className="mt-5 flex justify-between gap-2 border-t border-edge pt-4">
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Delete card"
              onClick={onDelete}
              className={`${BUTTON_TEXT_CLASS} text-red-400 hover:bg-red-500/10`}
            >
              <IconTrash size={14} />
              <span>Delete</span>
            </button>
            <button
              type="button"
              aria-label="Duplicate card"
              onClick={() => onDuplicate(getTextPatch())}
              className={`${BUTTON_TEXT_CLASS} text-foreground/70 hover:bg-foreground/10 hover:text-foreground`}
            >
              <IconCopy size={14} />
              <span>Duplicate</span>
            </button>
          </div>
          <button
            type="button"
            onClick={close}
            className={`${BUTTON_PRIMARY_CLASS} px-5`}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
