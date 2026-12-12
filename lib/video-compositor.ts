import type {
  AspectMode,
  CameraShape,
  CameraSize,
  LogoSize,
  Placement,
  TimerOpacity,
  TimerSize,
  TimerStyle,
} from "./capture-settings";
import {
  TIMER_APPEARANCES,
  TIMER_BORDER_RATIO,
  TIMER_BOTTOM_RATIO,
  TIMER_FONT_RATIO,
  TIMER_HEIGHT_RATIOS,
  TIMER_PADDING_RATIO,
  TIMER_SHADOW_COLOR,
  TIMER_SHADOW_RATIO,
  timerAlpha,
} from "./timer-style";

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

export type LogoOverlay = VideoFrameSource & {
  placement: Placement;
  size: LogoSize;
};

export type TimerOverlay = {
  text: string;
  style: TimerStyle;
  size: TimerSize;
  opacity: TimerOpacity;
};

type CompositeInput = {
  canvasWidth: number;
  canvasHeight: number;
  screen: VideoFrameSource | null;
  camera: VideoFrameSource | null;
  cameraPlacement: Placement;
  cameraShape: CameraShape;
  cameraSize: CameraSize;
  logo: LogoOverlay | null;
  timer: TimerOverlay | null;
  fillCanvas?: boolean;
  mirrorScreen?: boolean;
};

export const CAMERA_SIZE_RATIOS: Record<CameraSize, number> = {
  small: 0.18,
  medium: 0.26,
  large: 0.36,
};
export const LOGO_SIZE_RATIOS: Record<LogoSize, number> = {
  tiny: 0.045,
  small: 0.1,
  medium: 0.16,
  large: 0.24,
};
export const CAMERA_MARGIN_RATIO = 0.03;
export const CAMERA_ROUNDED_RADIUS_RATIO = 0.22;
const BORDER_RATIO = 0.008;
export const OUTPUT_WIDTH = 1920;
export const OUTPUT_HEIGHT = 1080;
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
  maxWidth: number = OUTPUT_WIDTH,
  maxHeight: number = OUTPUT_HEIGHT,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: maxWidth, height: maxHeight };
  }
  const scale = Math.min(maxWidth / width, maxHeight / height);
  return {
    width: Math.max(2, Math.round((width * scale) / 2) * 2),
    height: Math.max(2, Math.round((height * scale) / 2) * 2),
  };
}

export function computeFillCrop(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): Rect {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { x: 0, y: 0, width: sourceWidth, height: sourceHeight };
  }
  const scale = Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const width = targetWidth / scale;
  const height = targetHeight / scale;
  return {
    x: (sourceWidth - width) / 2,
    y: (sourceHeight - height) / 2,
    width,
    height,
  };
}

export function computeCoverCrop(width: number, height: number): CropSquare {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

function computeMargin(canvasWidth: number, canvasHeight: number): number {
  return Math.round(Math.min(canvasWidth, canvasHeight) * CAMERA_MARGIN_RATIO);
}

export function computeCanvasSize(
  width: number,
  height: number,
  mode: AspectMode,
): { width: number; height: number } {
  if (mode === "landscape") {
    return { width: OUTPUT_WIDTH, height: OUTPUT_HEIGHT };
  }
  if (mode === "portrait") {
    return { width: OUTPUT_HEIGHT, height: OUTPUT_WIDTH };
  }
  return height > width
    ? computeOutputSize(width, height, OUTPUT_HEIGHT, OUTPUT_WIDTH)
    : computeOutputSize(width, height);
}

export function computeBoxRect(
  canvasWidth: number,
  canvasHeight: number,
  placement: Placement,
  side: number,
): Rect {
  const margin = computeMargin(canvasWidth, canvasHeight);
  return {
    x: margin + placement.x * (canvasWidth - side - margin * 2),
    y: margin + placement.y * (canvasHeight - side - margin * 2),
    width: side,
    height: side,
  };
}

export function computeCameraRect(
  canvasWidth: number,
  canvasHeight: number,
  placement: Placement,
  size: CameraSize,
): Rect {
  const side = Math.round(
    Math.min(canvasWidth, canvasHeight) * CAMERA_SIZE_RATIOS[size],
  );
  return computeBoxRect(canvasWidth, canvasHeight, placement, side);
}

export function computeLogoRect(
  canvasWidth: number,
  canvasHeight: number,
  placement: Placement,
  size: LogoSize,
): Rect {
  const side = Math.round(
    Math.min(canvasWidth, canvasHeight) * LOGO_SIZE_RATIOS[size],
  );
  return computeBoxRect(canvasWidth, canvasHeight, placement, side);
}

function toUnit(value: number, free: number): number {
  return free > 0 ? Math.min(1, Math.max(0, value / free)) : 0;
}

export function placementFromCenter(
  canvasWidth: number,
  canvasHeight: number,
  side: number,
  center: { x: number; y: number },
): Placement {
  const margin = computeMargin(canvasWidth, canvasHeight);
  return {
    x: toUnit(center.x - side / 2 - margin, canvasWidth - side - margin * 2),
    y: toUnit(center.y - side / 2 - margin, canvasHeight - side - margin * 2),
  };
}

function traceCircle(ctx: CanvasRenderingContext2D, rect: Rect) {
  const radius = rect.width / 2;
  ctx.beginPath();
  ctx.arc(rect.x + radius, rect.y + radius, radius, 0, Math.PI * 2);
  ctx.closePath();
}

function traceRoundedBox(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  radius: number,
) {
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

function traceRoundedRect(ctx: CanvasRenderingContext2D, rect: Rect) {
  traceRoundedBox(ctx, rect, rect.width * CAMERA_ROUNDED_RADIUS_RATIO);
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

function mirrorHorizontally(ctx: CanvasRenderingContext2D, centerX: number) {
  ctx.translate(centerX * 2, 0);
  ctx.scale(-1, 1);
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
  mirrorHorizontally(ctx, rect.x + rect.width / 2);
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

export function drawLogo(
  ctx: CanvasRenderingContext2D,
  logo: VideoFrameSource,
  rect: Rect,
) {
  const target = computeContainRect(logo.width, logo.height, rect.width, rect.height);
  ctx.drawImage(
    logo.element,
    rect.x + target.x,
    rect.y + target.y,
    target.width,
    target.height,
  );
}

export function drawTimer(
  ctx: CanvasRenderingContext2D,
  timer: TimerOverlay,
  canvasWidth: number,
  canvasHeight: number,
) {
  const look = TIMER_APPEARANCES[timer.style];
  const height = Math.round(
    Math.min(canvasWidth, canvasHeight) * TIMER_HEIGHT_RATIOS[timer.size],
  );
  ctx.save();
  ctx.globalAlpha = timerAlpha(timer.opacity);
  ctx.font = `${Math.round(height * TIMER_FONT_RATIO)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const width = Math.round(
    ctx.measureText(timer.text).width + height * TIMER_PADDING_RATIO,
  );
  const x = Math.round((canvasWidth - width) / 2);
  const y = Math.round(
    canvasHeight - canvasHeight * TIMER_BOTTOM_RATIO - height,
  );
  if (look.background || look.border) {
    traceRoundedBox(ctx, { x, y, width, height }, height * look.radius);
  }
  if (look.background) {
    ctx.fillStyle = look.background;
    ctx.fill();
  }
  if (look.border) {
    ctx.strokeStyle = look.border;
    ctx.lineWidth = Math.max(2, Math.round(height * TIMER_BORDER_RATIO));
    ctx.stroke();
  }
  if (look.shadow) {
    ctx.shadowColor = TIMER_SHADOW_COLOR;
    ctx.shadowBlur = Math.round(height * TIMER_SHADOW_RATIO);
  }
  ctx.fillStyle = look.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(timer.text, canvasWidth / 2, y + height / 2);
  ctx.restore();
}

function drawScreen(
  ctx: CanvasRenderingContext2D,
  input: CompositeInput,
  screen: VideoFrameSource,
) {
  const { canvasWidth, canvasHeight } = input;
  const target = computeContainRect(
    screen.width,
    screen.height,
    canvasWidth,
    canvasHeight,
  );
  ctx.save();
  if (input.mirrorScreen) {
    mirrorHorizontally(ctx, canvasWidth / 2);
  }
  if (input.fillCanvas) {
    const crop = computeFillCrop(
      screen.width,
      screen.height,
      canvasWidth,
      canvasHeight,
    );
    ctx.drawImage(
      screen.element,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      canvasWidth,
      canvasHeight,
    );
  } else {
    ctx.drawImage(
      screen.element,
      target.x,
      target.y,
      target.width,
      target.height,
    );
  }
  ctx.restore();
}

export function drawComposite(
  ctx: CanvasRenderingContext2D,
  input: CompositeInput,
) {
  const { canvasWidth, canvasHeight, screen, camera, logo, timer } = input;
  ctx.fillStyle = BACKGROUND_COLOR;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  if (screen) {
    drawScreen(ctx, input, screen);
  }
  if (logo && logo.width > 0 && logo.height > 0) {
    drawLogo(
      ctx,
      logo,
      computeLogoRect(canvasWidth, canvasHeight, logo.placement, logo.size),
    );
  }
  if (camera && camera.width > 0 && camera.height > 0) {
    drawCameraBubble(
      ctx,
      camera,
      computeCameraRect(
        canvasWidth,
        canvasHeight,
        input.cameraPlacement,
        input.cameraSize,
      ),
      input.cameraShape,
    );
  }
  if (timer) {
    drawTimer(ctx, timer, canvasWidth, canvasHeight);
  }
}
