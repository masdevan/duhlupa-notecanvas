"use client";

import type { ReactNode } from "react";

type ToggleRowProps = {
  label: string;
  icon: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

export default function ToggleRow({
  label,
  icon,
  checked,
  disabled = false,
  onChange,
}: ToggleRowProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex h-10 w-full min-w-0 cursor-pointer items-center gap-2 rounded-sm border border-foreground/15 bg-foreground/[0.05] pl-2.5 pr-2 transition-colors hover:border-accent disabled:cursor-default disabled:opacity-40 disabled:hover:border-foreground/15 [@media(pointer:fine)]:h-8"
    >
      <span className={checked ? "text-accent" : "text-foreground/40"}>{icon}</span>
      <span className="min-w-0 flex-1 truncate text-left font-mono text-xs text-foreground">
        {label}
      </span>
      <span
        aria-hidden
        className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors [@media(pointer:fine)]:h-4 [@media(pointer:fine)]:w-7 ${
          checked ? "bg-accent" : "bg-foreground/20"
        }`}
      >
        <span
          className={`h-4 w-4 rounded-full bg-white transition-transform [@media(pointer:fine)]:h-3 [@media(pointer:fine)]:w-3 ${
            checked
              ? "translate-x-4 [@media(pointer:fine)]:translate-x-3"
              : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}
