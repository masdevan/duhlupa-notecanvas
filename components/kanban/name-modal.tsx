"use client";

import { useState } from "react";

type NameModalProps = {
  title: string;
  placeholder: string;
  confirmLabel: string;
  initialValue?: string;
  onSubmit: (name: string) => void;
  onCancel: () => void;
};

export default function NameModal({
  title,
  placeholder,
  confirmLabel,
  initialValue = "",
  onSubmit,
  onCancel,
}: NameModalProps) {
  const [name, setName] = useState(initialValue);

  function submit() {
    onSubmit(name.trim());
  }

  return (
    <div
      onClick={onCancel}
      className="modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-black/40 backdrop-blur-md"
    >
      <div
        role="dialog"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className="modal-panel w-[calc(100%-2rem)] max-w-xs rounded-sm border border-edge bg-raised p-5 shadow-2xl"
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              submit();
            }
          }}
          placeholder={placeholder}
          autoFocus
          className="h-10 w-full rounded-sm border border-edge bg-base px-3 font-mono text-base text-foreground caret-accent outline-none placeholder:text-foreground/30 focus:border-accent [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:text-xs"
        />
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 flex-1 cursor-pointer rounded-sm border border-edge font-mono text-xs text-foreground/50 transition-colors hover:border-accent hover:text-foreground [@media(pointer:fine)]:h-8"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className="h-10 flex-1 cursor-pointer rounded-sm bg-accent font-mono text-xs text-base transition-colors hover:brightness-110 [@media(pointer:fine)]:h-8"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
