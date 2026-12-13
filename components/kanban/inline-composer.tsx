"use client";

import { useState } from "react";
import IconClose from "../icons/close";
import {
  BUTTON_PRIMARY_CLASS,
  FIELD_CLASS,
  ICON_BUTTON_CLASS,
  TEXTAREA_CLASS,
} from "../control-classes";

type InlineComposerProps = {
  placeholder: string;
  submitLabel: string;
  multiline?: boolean;
  onSubmit: (value: string) => void;
  onCancel: () => void;
};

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
          className={TEXTAREA_CLASS}
        />
      ) : (
        <input
          value={value}
          autoFocus
          aria-label={placeholder}
          placeholder={placeholder}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          className={FIELD_CLASS}
        />
      )}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={submit}
          className={BUTTON_PRIMARY_CLASS}
        >
          {submitLabel}
        </button>
        <button
          type="button"
          aria-label="Cancel"
          onClick={onCancel}
          className={`${ICON_BUTTON_CLASS} text-foreground/50 hover:bg-foreground/10 hover:text-foreground`}
        >
          <IconClose size={14} />
        </button>
      </div>
    </div>
  );
}
