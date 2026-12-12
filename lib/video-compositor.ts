import type { CameraPosition, CameraShape, CameraSize } from "./capture-settings";

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CropSquare = {
  x: number;
  y: number;
  side: number;
};

export type VideoFrameSource = {
  element: CanvasImageSource;
  width: number;
  height: number;
};

type CompositeInput = {
  canvasWidth: number;
  canvasHeight: number;
  screen: VideoFrameSource;
  camera: VideoFrameSource | null;
  cameraPosition: CameraPosition;
  cameraShape: CameraShape;
  cameraSize: CameraSize;
};

export const CAMERA_SIZE_RATIOS: Record<CameraSize, number> = {
  small: 0.18,
  medium: 0.26,
  large: 0.36,
};
export const CAMERA_MARGIN_RATIO = 0.03;
export const CAMERA_ROUNDED_RADIUS_RATIO = 0.22;
const BORDER_RATIO = 0.008;
const DEFAULT_OUTPUT_WIDTH = 1280;
const DEFAULT_OUTPUT_HEIGHT = 720;
const BACKGROUND_COLOR = "#000000";
const BORDER_COLOR = "#ffffff";

export function computeContainRect(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): Rect {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { x: 0, y: 0, width: targetWidth, height: targetHeight };
  }
  const scale = Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  return {
    x: (targetWidth - width) / 2,
    y: (targetHeight - height) / 2,
    width,
    height,
  };
}

export function computeOutputSize(
  width: number,
  height: number,
  maxLongSide: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: DEFAULT_OUTPUT_WIDTH, height: DEFAULT_OUTPUT_HEIGHT };
  }
  const scale = Math.min(1, maxLongSide / Math.max(width, height));
  return {
    width: Math.max(2, Math.round((width * scale) / 2) * 2),
    height: Math.max(2, Math.round((height * scale) / 2) * 2),
  };
}

export function computeCoverCrop(width: number, height: number): CropSquare {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

export function computeCameraRect(
  canvasWidth: number,
  canvasHeight: number,
  position: CameraPosition,
  size: CameraSize,
): Rect {
  const shortSide = Math.min(canvasWidth, canvasHeight);
  const diameter = Math.round(shortSide * CAMERA_SIZE_RATIOS[size]);
  const margin = Math.round(shortSide * CAMERA_MARGIN_RATIO);
  const x = position.endsWith("left") ? margin : canvasWidth - diameter - margin;
  const y = position.startsWith("top") ? margin : canvasHeight - diameter - margin;
  return { x, y, width: diameter, height: diameter };
}

function traceCircle(ctx: CanvasRenderingContext2D, rect: Rect) {
  const radius = rect.width / 2;
  ctx.beginPath();
  ctx.arc(rect.x + radius, rect.y + radius, radius, 0, Math.PI * 2);
  ctx.closePath();
}

function traceRoundedRect(ctx: CanvasRenderingContext2D, rect: Rect) {
  const radius = rect.width * CAMERA_ROUNDED_RADIUS_RATIO;
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  ctx.beginPath();
  ctx.moveTo(rect.x + radius, rect.y);
  ctx.arcTo(right, rect.y, right, bottom, radius);
  ctx.arcTo(right, bottom, rect.x, bottom, radius);
  ctx.arcTo(rect.x, bottom, rect.x, rect.y, radius);
  ctx.arcTo(rect.x, rect.y, right, rect.y, radius);
  ctx.closePath();
}

function traceShape(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  shape: CameraShape,
) {
  if (shape === "circle") {
    traceCircle(ctx, rect);
    return;
  }
  traceRoundedRect(ctx, rect);
}

export function drawCameraBubble(
  ctx: CanvasRenderingContext2D,
  camera: VideoFrameSource,
  rect: Rect,
  shape: CameraShape,
) {
  const crop = computeCoverCrop(camera.width, camera.height);
  ctx.save();
  traceShape(ctx, rect, shape);
  ctx.clip();
  ctx.drawImage(
    camera.element,
    crop.x,
    crop.y,
    crop.side,
    crop.side,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
  );
  ctx.restore();
  ctx.save();
  traceShape(ctx, rect, shape);
  ctx.lineWidth = Math.max(1.5, rect.width * BORDER_RATIO);
  ctx.strokeStyle = BORDER_COLOR;
  ctx.stroke();
  ctx.restore();
}

export function drawComposite(
  ctx: CanvasRenderingContext2D,
  input: CompositeInput,
) {
  const { canvasWidth, canvasHeight, screen, camera } = input;
  ctx.fillStyle = BACKGROUND_COLOR;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  const target = computeContainRect(
    screen.width,
    screen.height,
    canvasWidth,
    canvasHeight,
  );
  ctx.drawImage(screen.element, target.x, target.y, target.width, target.height);
  if (camera && camera.width > 0 && camera.height > 0) {
    drawCameraBubble(
      ctx,
      camera,
      computeCameraRect(
        canvasWidth,
        canvasHeight,
        input.cameraPosition,
        input.cameraSize,
      ),
      input.cameraShape,
    );
  }
}
