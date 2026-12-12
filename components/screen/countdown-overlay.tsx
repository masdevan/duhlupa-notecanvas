"use client";

type CountdownOverlayProps = {
  value: number;
  onCancel: () => void;
};

export default function CountdownOverlay({
  value,
  onCancel,
}: CountdownOverlayProps) {
  return (
    <div className="fixed inset-0 z-70 flex flex-col items-center justify-center gap-8 bg-black/70 backdrop-blur-sm">
      <span
        role="status"
        aria-label="Countdown"
        className="font-mono text-8xl tabular-nums text-white"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="Cancel countdown"
        onClick={onCancel}
        className="h-10 cursor-pointer rounded-full border border-white/30 px-6 font-mono text-xs text-white/70 transition-colors hover:border-white hover:text-white"
      >
        Cancel
      </button>
    </div>
  );
}
