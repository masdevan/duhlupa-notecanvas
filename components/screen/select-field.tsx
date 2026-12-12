"use client";

export type Option<T extends string> = {
  value: T;
  label: string;
};

type SelectFieldProps<T extends string> = {
  label: string;
  value: T;
  options: readonly Option<T>[];
  disabled?: boolean;
  onChange: (value: T) => void;
};

export default function SelectField<T extends string>({
  label,
  value,
  options,
  disabled = false,
  onChange,
}: SelectFieldProps<T>) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block font-mono text-[11px] text-foreground/40">
        {label}
      </span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-10 w-full cursor-pointer rounded-sm border border-foreground/15 bg-foreground/[0.05] px-2 font-mono text-xs text-foreground outline-none transition-colors [color-scheme:dark] hover:border-accent focus:border-accent disabled:cursor-default disabled:opacity-40 disabled:hover:border-foreground/15 [@media(pointer:fine)]:h-8"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
