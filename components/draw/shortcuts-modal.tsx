"use client";

import { DRAW_TOOLS } from "./draw-tools";
import IconClose from "../icons/close";

type ShortcutsModalProps = {
  onClose: () => void;
};

const NAVIGATION_SHORTCUTS = [
  { keys: "Right click", action: "Switch to Select" },
  { keys: "Click / drag", action: "Select or move (Select tool)" },
  { keys: "Drag handles", action: "Resize selection" },
  { keys: "Shift + click", action: "Add to selection" },
  { keys: "Ctrl + A", action: "Select all" },
  { keys: "Ctrl + D", action: "Duplicate selection" },
  { keys: "Delete / Backspace", action: "Delete selection" },
  { keys: "Space + drag", action: "Pan the canvas" },
  { keys: "Scroll / two fingers", action: "Pan the canvas" },
  { keys: "Middle mouse drag", action: "Pan the canvas" },
  { keys: "Ctrl + scroll / pinch", action: "Zoom" },
  { keys: "Ctrl + + / − / 0", action: "Zoom in / out / reset" },
  { keys: "Shift + drag", action: "Square, circle, 45° line, keep ratio" },
  { keys: "Ctrl + Z", action: "Undo" },
  { keys: "Ctrl + Y / Ctrl + Shift + Z", action: "Redo" },
  { keys: "Ctrl + Enter / Esc", action: "Finish text" },
];

function ShortcutRow({ keys, action }: { keys: string; action: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <span className="text-foreground/70">{action}</span>
      <kbd className="shrink-0 rounded-sm border border-edge bg-tab-active px-1.5 py-0.5 text-[10px] uppercase text-foreground/60">
        {keys}
      </kbd>
    </div>
  );
}

export default function ShortcutsModal({ onClose }: ShortcutsModalProps) {
  return (
    <div
      onClick={onClose}
      className="modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-black/40 backdrop-blur-md"
    >
      <div
        role="dialog"
        aria-label="Shortcuts"
        onClick={(event) => event.stopPropagation()}
        className="modal-panel editor-scroll [scrollbar-gutter:stable_both-edges] max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-sm border border-edge bg-raised p-4 font-mono text-xs shadow-2xl sm:p-5"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm text-foreground">Shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-foreground/50 hover:text-foreground"
          >
            <IconClose size={14} />
          </button>
        </div>
        <p className="mb-1 text-[10px] uppercase text-foreground/40">Tools</p>
        <div className="mb-3 divide-y divide-edge">
          {DRAW_TOOLS.map(({ tool, label, shortcut }) => (
            <ShortcutRow key={tool} keys={shortcut} action={label} />
          ))}
        </div>
        <p className="mb-1 text-[10px] uppercase text-foreground/40">Canvas</p>
        <div className="divide-y divide-edge">
          {NAVIGATION_SHORTCUTS.map(({ keys, action }) => (
            <ShortcutRow key={keys} keys={keys} action={action} />
          ))}
        </div>
      </div>
    </div>
  );
}
