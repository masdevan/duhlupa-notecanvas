"use client";

import { useEffect, useRef } from "react";
import { isHexColor } from "../../lib/draw-colors";

type CustomColorInputProps = {
  value: string;
  onCommit: (color: string) => void;
};

const RAINBOW =
  "conic-gradient(#f87171, #fbbf24, #4ade80, #39bff3, #a78bfa, #f472b6, #f87171)";

export default function CustomColorInput({
  value,
  onCommit,
}: CustomColorInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }
    const handleChange = () => onCommit(input.value);
    input.addEventListener("change", handleChange);
    return () => input.removeEventListener("change", handleChange);
  }, [onCommit]);

  return (
    <label
      title="Custom color"
      className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm hover:bg-tab-active md:h-8 md:w-8"
    >
      <span
        style={{ background: RAINBOW }}
        className="h-5 w-5 rounded-full border border-edge"
      />
      <input
        ref={inputRef}
        type="color"
        aria-label="Custom color"
        defaultValue={isHexColor(value) ? value : "#ffffff"}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}
