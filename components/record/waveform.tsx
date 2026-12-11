"use client";

type WaveformProps = {
  bars: number[];
  label: string;
  heightClass?: string;
};

export default function Waveform({
  bars,
  label,
  heightClass = "h-10",
}: WaveformProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`flex w-full items-center justify-between ${heightClass}`}
    >
      {bars.map((bar, index) => (
        <span
          key={index}
          style={{ height: `${Math.round(bar * 100)}%` }}
          className="w-[2px] shrink-0 rounded-full bg-red-400 sm:w-[3px]"
        />
      ))}
    </div>
  );
}
