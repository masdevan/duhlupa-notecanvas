"use client";

import { useRef, useState, type ChangeEvent } from "react";
import FieldRow from "./field-row";
import SelectField, { type Option } from "./select-field";
import {
  PRESET_PLACEMENTS,
  findPositionPreset,
  type CaptureSettings,
  type LogoSize,
  type PositionPreset,
} from "../../lib/capture-settings";
import { readLogoFile } from "../../lib/logo-image";

type LogoFieldProps = {
  settings: CaptureSettings;
  disabled: boolean;
  positionOptions: readonly Option<PositionPreset | "custom">[];
  sizeOptions: readonly Option<LogoSize>[];
  onChange: (settings: CaptureSettings) => void;
};

const BUTTON_CLASS =
  "h-10 w-full cursor-pointer rounded-sm border border-foreground/15 bg-foreground/[0.05] px-2 font-mono text-xs text-foreground transition-colors hover:border-accent disabled:cursor-default disabled:opacity-40 disabled:hover:border-foreground/15 [@media(pointer:fine)]:h-8";
const LABEL_CLASS = "mb-1 block font-mono text-[11px] text-foreground/40";

export default function LogoField({
  settings,
  disabled,
  positionOptions,
  sizeOptions,
  onChange,
}: LogoFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    try {
      const logo = await readLogoFile(file);
      setError(null);
      onChange({ ...settings, logo });
    } catch {
      setError("Could not use that image.");
    }
  }

  return (
    <div className="space-y-1">
      <FieldRow>
        <div className="min-w-0">
          <span className={LABEL_CLASS}>Logo</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className={BUTTON_CLASS}
          >
            {settings.logo ? "Change logo" : "Add logo"}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            aria-label="Logo file"
            hidden
            onChange={handleFile}
          />
        </div>
        {settings.logo && (
          <>
            <SelectField
              label="Logo position"
              value={findPositionPreset(settings.logoPlacement) ?? "custom"}
              options={positionOptions}
              disabled={disabled}
              onChange={(position) => {
                if (position !== "custom") {
                  onChange({
                    ...settings,
                    logoPlacement: PRESET_PLACEMENTS[position],
                  });
                }
              }}
            />
            <SelectField
              label="Logo size"
              value={settings.logoSize}
              options={sizeOptions}
              disabled={disabled}
              onChange={(logoSize) => onChange({ ...settings, logoSize })}
            />
            <div className="min-w-0">
              <span aria-hidden className={`${LABEL_CLASS} invisible`}>
                Remove
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setError(null);
                  onChange({ ...settings, logo: null });
                }}
                className={BUTTON_CLASS}
              >
                Remove logo
              </button>
            </div>
          </>
        )}
      </FieldRow>
      {error && (
        <p role="alert" className="font-mono text-[11px] text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
