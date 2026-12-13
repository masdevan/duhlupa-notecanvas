"use client";

import { useState } from "react";
import {
  BUTTON_OUTLINE_CLASS,
  BUTTON_PRIMARY_CLASS,
  FIELD_CLASS,
  MODAL_BACKDROP_CLASS,
  MODAL_PANEL_CLASS,
} from "../control-classes";

type RowCountModalProps = {
  onAdd: (count: number) => void;
  onCancel: () => void;
};

export default function RowCountModal({
  onAdd,
  onCancel,
}: RowCountModalProps) {
  const [count, setCount] = useState("1");

  function submit() {
    const parsed = Math.floor(Number(count));
    if (Number.isFinite(parsed) && parsed > 0) {
      onAdd(Math.min(parsed, 100));
    }
  }

  return (
    <div
      onClick={onCancel}
      className={`${MODAL_BACKDROP_CLASS} z-70`}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={`${MODAL_PANEL_CLASS} max-w-xs`}
      >
        <input
          type="number"
          min={1}
          max={100}
          value={count}
          onChange={(event) => setCount(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              submit();
            }
          }}
          placeholder="Number of rows"
          autoFocus
          className={FIELD_CLASS}
        />
        <div className="mt-4 flex gap-2">
          <button
            onClick={onCancel}
            className={`${BUTTON_OUTLINE_CLASS} flex-1`}
          >
            Cancel
          </button>
          <button
            onClick={submit}
            className={`${BUTTON_PRIMARY_CLASS} flex-1`}
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
