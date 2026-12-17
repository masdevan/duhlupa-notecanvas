"use client";

import { useState } from "react";
import { BUTTON_PRIMARY_CLASS, FIELD_BOX_CLASS } from "../control-classes";

type TableEmptyStateProps = {
  onCreate: (name: string) => void;
};

export default function TableEmptyState({ onCreate }: TableEmptyStateProps) {
  const [name, setName] = useState("");

  function submit() {
    onCreate(name.trim() || "Untitled");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-card">
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            submit();
          }
        }}
        placeholder="Table name..."
        className={`${FIELD_BOX_CLASS} w-56`}
      />
      <button
        onClick={submit}
        className={`${BUTTON_PRIMARY_CLASS} w-56`}
      >
        Create
      </button>
    </div>
  );
}
