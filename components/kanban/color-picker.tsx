"use client";

import IconCheck from "../icons/check";
import IconClose from "../icons/close";
import { KANBAN_COLOR_PRESETS, isLightColor } from "../../lib/kanban";

type ColorPickerProps = {
  value: string | null;
  onChange: (color: string | null) => void;
};

const SWATCH_CLASS =
  "flex h-8 w-10 cursor-pointer items-center justify-center rounded-sm transition-opacity hover:opacity-100";

export default function ColorPicker({ value, onChange }: ColorPickerProps) {
  const isCustom = value !== null && !KANBAN_COLOR_PRESETS.some((preset) => preset.value === value);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-label="No color"
        aria-pressed={value === null}
        onClick={() => onChange(null)}
        className={`${SWATCH_CLASS} border border-foreground/20 text-foreground/60 ${
          value === null ? "opacity-100 ring-2 ring-foreground/70" : "opacity-60"
        }`}
      >
        <IconClose size={12} />
      </button>
      {KANBAN_COLOR_PRESETS.map((preset) => (
        <button
          key={preset.value}
          type="button"
          aria-label={`Color ${preset.name}`}
          aria-pressed={value === preset.value}
          onClick={() => onChange(preset.value)}
          style={{ backgroundColor: preset.value }}
          className={`${SWATCH_CLASS} text-white ${
            value === preset.value ? "opacity-100 ring-2 ring-foreground/70" : "opacity-60"
          }`}
        >
          {value === preset.value && <IconCheck size={14} />}
        </button>
      ))}
      <label
        className={`${SWATCH_CLASS} relative overflow-hidden ${
          isCustom ? "opacity-100 ring-2 ring-foreground/70" : "opacity-60"
        }`}
        style={{
          background: isCustom
            ? (value as string)
            : "conic-gradient(#a4414b, #9a8230, #3a8a5f, #3b77a8, #7552a8, #a4414b)",
        }}
      >
        <input
          type="color"
          aria-label="Custom color"
          value={value ?? "#3b77a8"}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        {isCustom && (
          <span className={isLightColor(value as string) ? "text-black" : "text-white"}>
            <IconCheck size={14} />
          </span>
        )}
      </label>
    </div>
  );
}
