"use client";

import { useState } from "react";
import {
  BUTTON_OUTLINE_CLASS,
  BUTTON_PRIMARY_CLASS,
  FIELD_CLASS,
  MODAL_BACKDROP_CLASS,
  MODAL_PANEL_CLASS,
} from "../control-classes";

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
      className={`${MODAL_BACKDROP_CLASS} z-70`}
    >
      <div
        role="dialog"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className={`${MODAL_PANEL_CLASS} max-w-xs`}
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
          className={FIELD_CLASS}
        />
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={`${BUTTON_OUTLINE_CLASS} flex-1`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className={`${BUTTON_PRIMARY_CLASS} flex-1`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
