"use client";

import { useEffect, useState, type ReactNode } from "react";
import IconChevronDown from "../icons/chevron-down";

type ToolbarDropdownProps = {
  label: string;
  trigger: ReactNode;
  align?: "left" | "right";
  disabled?: boolean;
  active?: boolean;
  children: (close: () => void) => ReactNode;
};

type DropdownItemProps = {
  label: string;
  onClick: () => void;
  selected?: boolean;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  children?: ReactNode;
};

export function DropdownItem({
  label,
  onClick,
  selected,
  hint,
  danger = false,
  disabled = false,
  children,
}: DropdownItemProps) {
  let tone = "text-foreground/70 hover:bg-tab-active hover:text-foreground";
  if (selected) {
    tone = "bg-tab-active text-accent";
  } else if (danger) {
    tone = "text-red-400 hover:bg-red-500/10";
  }
  return (
    <button
      type="button"
      role={selected === undefined ? "menuitem" : "menuitemradio"}
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-10 w-full cursor-pointer items-center gap-3 rounded-sm px-3 text-left font-mono text-xs transition-colors disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent md:h-8 ${tone}`}
    >
      {children}
      <span>{label}</span>
      {hint && (
        <kbd className="ml-auto pl-3 font-mono text-[10px] uppercase text-foreground/30">
          {hint}
        </kbd>
      )}
    </button>
  );
}

export default function ToolbarDropdown({
  label,
  trigger,
  align = "left",
  disabled = false,
  active = false,
  children,
}: ToolbarDropdownProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        data-active={active}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-10 cursor-pointer items-center gap-1 rounded-sm px-2 text-foreground transition-colors hover:bg-tab-active disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent md:h-8 ${
          open || active ? "bg-tab-active" : ""
        }`}
      >
        {trigger}
        <IconChevronDown size={10} className="opacity-50" />
      </button>
      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40"
          />
          <div
            role="menu"
            className={`editor-scroll absolute top-full z-50 mt-1 max-h-[70dvh] min-w-40 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-sm border border-edge bg-raised p-1 shadow-2xl ${
              align === "right" ? "right-0" : "left-0"
            }`}
          >
            {children(() => setOpen(false))}
          </div>
        </>
      )}
    </div>
  );
}
