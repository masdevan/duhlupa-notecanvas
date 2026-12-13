"use client";

import { useState } from "react";
import IconClose from "../icons/close";

type InlineComposerProps = {
  placeholder: string;
  submitLabel: string;
  multiline?: boolean;
  onSubmit: (value: string) => void;
  onCancel: () => void;
};

const FIELD_CLASS =
  "w-full resize-none rounded-sm border border-edge bg-base px-2 py-1.5 font-mono text-base text-foreground caret-accent outline-none placeholder:text-foreground/30 focus:border-accent [@media(pointer:fine)]:text-xs";

export default function InlineComposer({
  placeholder,
  submitLabel,
  multiline = false,
  onSubmit,
  onCancel,
}: InlineComposerProps) {
  const [value, setValue] = useState("");

  function submit() {
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }
    onSubmit(trimmed);
    setValue("");
  }

  function handleKeyDown(event: { key: string; shiftKey: boolean; preventDefault: () => void }) {
    if (event.key === "Escape") {
      onCancel();
      return;
    }
    if (event.key === "Enter" && !(multiline && event.shiftKey)) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div className="space-y-2">
      {multiline ? (
        <textarea
          value={value}
          rows={2}
          autoFocus
          aria-label={placeholder}
          placeholder={placeholder}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          className={FIELD_CLASS}
        />
      ) : (
        <input
          value={value}
          autoFocus
          aria-label={placeholder}
          placeholder={placeholder}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          className={`${FIELD_CLASS} h-9 [@media(pointer:fine)]:h-8`}
        />
      )}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={submit}
          className="h-8 cursor-pointer rounded-sm bg-accent px-3 font-mono text-xs text-base transition-colors hover:brightness-110"
        >
          {submitLabel}
        </button>
        <button
          type="button"
          aria-label="Cancel"
          onClick={onCancel}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm text-foreground/50 transition-colors hover:bg-foreground/10 hover:text-foreground"
        >
          <IconClose size={14} />
        </button>
      </div>
    </div>
  );
}
