"use client";

import type { ComponentProps } from "react";
import ToggleRow from "./toggle-row";

type ToggleFieldProps = ComponentProps<typeof ToggleRow> & {
  caption: string;
};

export default function ToggleField({ caption, ...toggle }: ToggleFieldProps) {
  return (
    <div className="min-w-0">
      <span className="mb-1 block font-mono text-[11px] text-foreground/40">
        {caption}
      </span>
      <ToggleRow {...toggle} />
    </div>
  );
}
