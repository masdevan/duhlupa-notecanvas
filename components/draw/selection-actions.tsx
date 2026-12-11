"use client";

import IconCopy from "../icons/copy";
import IconTrash from "../icons/trash";

type SelectionActionsProps = {
  onDuplicate: () => void;
  onDelete: () => void;
};

const BUTTON_CLASS =
  "flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm transition-colors hover:bg-tab-active";

export default function SelectionActions({
  onDuplicate,
  onDelete,
}: SelectionActionsProps) {
  return (
    <div
      role="toolbar"
      aria-label="Selection actions"
      className="absolute left-1/2 top-3 z-20 hidden -translate-x-1/2 items-center gap-1 rounded-sm border border-edge bg-raised/95 p-1 shadow-lg [@media(pointer:coarse)]:flex"
    >
      <button
        type="button"
        aria-label="Duplicate selection"
        title="Duplicate selection"
        onClick={onDuplicate}
        className={`${BUTTON_CLASS} text-foreground`}
      >
        <IconCopy />
      </button>
      <button
        type="button"
        aria-label="Delete selection"
        title="Delete selection"
        onClick={onDelete}
        className={`${BUTTON_CLASS} text-red-400 hover:bg-red-500/10`}
      >
        <IconTrash size={16} />
      </button>
    </div>
  );
}
