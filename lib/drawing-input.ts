export type HitRadii = {
  eraser: number;
  select: number;
  handle: number;
};

export const MIN_EDITOR_FONT_PX = 16;

const PRECISE_RADII: HitRadii = { eraser: 10, select: 8, handle: 12 };
const TOUCH_RADII: HitRadii = { eraser: 18, select: 16, handle: 22 };

export function getHitRadii(pointerType: string): HitRadii {
  return pointerType === "touch" ? TOUCH_RADII : PRECISE_RADII;
}

export function getHandleSize(coarsePointer: boolean): number {
  return coarsePointer ? 14 : 8;
}

export function isCoarsePointer(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}
