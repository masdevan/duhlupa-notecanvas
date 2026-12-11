export const LIVE_BAR_COUNT = 48;
export const MIN_BAR = 0.08;

const LIVE_GAIN = 3;
const LEVEL_CURVE = 0.7;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function levelFromSamples(samples: Uint8Array): number {
  if (samples.length === 0) {
    return 0;
  }
  let sum = 0;
  for (const sample of samples) {
    const centered = (sample - 128) / 128;
    sum += centered * centered;
  }
  return Math.min(1, Math.sqrt(sum / samples.length));
}

export function toLiveBars(levels: number[], count = LIVE_BAR_COUNT): number[] {
  const recent = levels.slice(-count);
  const padding = Array<number>(count - recent.length).fill(0);
  return [...padding, ...recent].map((level) =>
    clamp(Math.pow(Math.min(1, level * LIVE_GAIN), LEVEL_CURVE), MIN_BAR, 1),
  );
}
