"use client";

import { useState } from "react";
import IconMore from "../icons/more";
import ColorPicker from "./color-picker";

type ColumnMenuProps = {
  name: string;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  color: string | null;
  onMove: (direction: -1 | 1) => void;
  onColor: (color: string | null) => void;
  onClear: () => void;
  onDelete: () => void;
};

const ITEM_CLASS =
  "flex w-full cursor-pointer items-center px-3 py-2 text-left font-mono text-xs transition-colors hover:bg-tab-active disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent";

export default function ColumnMenu({
  name,
  canMoveLeft,
  canMoveRight,
  color,
  onMove,
  onColor,
  onClear,
  onDelete,
}: ColumnMenuProps) {
  const [open, setOpen] = useState(false);

  function choose(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={`List actions ${name}`}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-foreground/50 transition-colors hover:bg-foreground/[0.08] hover:text-foreground"
      >
        <IconMore size={16} />
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} className="fixed inset-0 z-40" />
          <div
            role="menu"
            className="absolute right-0 top-8 z-50 w-64 rounded-sm border border-edge bg-raised py-1 shadow-2xl"
          >
            <button
              type="button"
              role="menuitem"
              disabled={!canMoveLeft}
              onClick={() => choose(() => onMove(-1))}
              className={`${ITEM_CLASS} text-foreground`}
            >
              Move left
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!canMoveRight}
              onClick={() => choose(() => onMove(1))}
              className={`${ITEM_CLASS} text-foreground`}
            >
              Move right
            </button>
            <div className="border-y border-edge px-3 py-2.5">
              <span className="mb-2 block font-mono text-[10px] uppercase tracking-wider text-foreground/50">
                Card color
              </span>
              <ColorPicker value={color} onChange={onColor} />
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => choose(onClear)}
              className={`${ITEM_CLASS} text-foreground`}
            >
              Clear cards
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => choose(onDelete)}
              className={`${ITEM_CLASS} text-red-400`}
            >
              Delete list
            </button>
          </div>
        </>
      )}
    </div>
  );
}
