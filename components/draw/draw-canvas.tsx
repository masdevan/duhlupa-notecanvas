"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DrawMinimap from "./draw-minimap";
import DrawZoomControls from "./draw-zoom-controls";
import SelectionActions from "./selection-actions";
import { useCanvasKeys } from "./use-canvas-keys";
import { useCanvasWheel } from "./use-canvas-wheel";
import {
  buildShape,
  constrainPoint,
  distanceBetween,
  findHitShapeIds,
  findShapeIdsInBounds,
  findTextShapeAt,
  findTopShapeAt,
  getBox,
  getGeometryBounds,
  getToolShapeKind,
  isShapeDrawable,
} from "../../lib/drawing";
import { clampPoint, clampTranslation } from "../../lib/drawing-bounds";
import {
  MIN_EDITOR_FONT_PX,
  getHandleSize,
  getHitRadii,
  isCoarsePointer,
} from "../../lib/drawing-input";
import {
  drawCanvasBackground,
  drawMarquee,
  drawSelectionOverlay,
  drawShape,
  drawShapes,
  syncCanvasSize,
} from "../../lib/drawing-render";
import {
  TEXT_FONT_FAMILY,
  TEXT_LINE_HEIGHT,
  getTextFontSize,
} from "../../lib/drawing-text";
import {
  findHandleAt,
  getAvailableHandles,
  getHandleCursor,
  getHandlePoints,
  resizeShapes,
  translateShapes,
  type ResizeHandle,
} from "../../lib/drawing-transform";
import {
  ZOOM_STEP,
  centerViewOn,
  clampView,
  getMinZoom,
  panView,
  screenToWorld,
  zoomViewAt,
  type DrawingView,
} from "../../lib/drawing-view";
import type {
  DrawingBounds,
  DrawingPoint,
  DrawingShape,
  DrawingTool,
} from "../../lib/types";

const MIN_POINT_DISTANCE = 1;
const MIDDLE_BUTTON = 1;
const RIGHT_BUTTON = 2;
const TAP_MAX_MS = 250;
const TAP_SLOP = 10;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_DISTANCE = 40;
const LONG_PRESS_MS = 400;
const LONG_PRESS_VIBRATION_MS = 15;

type DrawCanvasProps = {
  shapes: DrawingShape[];
  selectedIds: number[];
  view: DrawingView;
  tool: DrawingTool;
  color: string;
  width: number;
  nextId: number;
  onAddShape: (shape: DrawingShape) => void;
  onUpdateShapes: (shapes: DrawingShape[]) => void;
  onEraseShapes: (ids: number[]) => void;
  onSelectionChange: (ids: number[]) => void;
  onSelectTool: () => void;
  onDuplicateSelection: () => void;
  onDeleteSelection: () => void;
  onViewChange: (update: (view: DrawingView) => DrawingView) => void;
};

type GestureMode = "draw" | "pan" | "text" | "move" | "resize" | "marquee";

type Gesture = {
  pointerId: number;
  pointerType: string;
  mode: GestureMode;
  start: DrawingPoint;
  last: DrawingPoint;
  handle?: ResizeHandle;
  originals?: DrawingShape[];
  bounds?: DrawingBounds;
  baseIds?: number[];
  pressTimer?: number;
};

type TouchTap = {
  pointerId: number;
  time: number;
  point: DrawingPoint;
  moved: boolean;
};

type PendingCommit = {
  timer: number;
  commit: () => void;
};

type PinchState = {
  center: DrawingPoint;
  distance: number;
};

type TextEditor = {
  id: number | null;
  anchor: DrawingPoint;
  color: string;
  width: number;
  fontSize?: number;
  text: string;
};

function getCentroid(points: DrawingPoint[]): DrawingPoint {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };
}

export default function DrawCanvas({
  shapes,
  selectedIds,
  view,
  tool,
  color,
  width,
  nextId,
  onAddShape,
  onUpdateShapes,
  onEraseShapes,
  onSelectionChange,
  onSelectTool,
  onDuplicateSelection,
  onDeleteSelection,
  onViewChange: onRawViewChange,
}: DrawCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const draftRef = useRef<DrawingShape | null>(null);
  const previewRef = useRef<DrawingShape[] | null>(null);
  const marqueeRef = useRef<DrawingBounds | null>(null);
  const erasedRef = useRef<Set<number>>(new Set());
  const touchesRef = useRef<Map<number, DrawingPoint>>(new Map());
  const pinchRef = useRef<PinchState | null>(null);
  const tapRef = useRef<TouchTap | null>(null);
  const lastTapRef = useRef<{ time: number; point: DrawingPoint } | null>(null);
  const pendingRef = useRef<PendingCommit | null>(null);
  const textEditorRef = useRef<TextEditor | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [draft, setDraft] = useState<DrawingShape | null>(null);
  const [preview, setPreview] = useState<DrawingShape[] | null>(null);
  const [marquee, setMarquee] = useState<DrawingBounds | null>(null);
  const [erasedIds, setErasedIds] = useState<number[]>([]);
  const [panning, setPanning] = useState(false);
  const [hoverCursor, setHoverCursor] = useState<string | null>(null);
  const [textEditor, setTextEditor] = useState<TextEditor | null>(null);
  const onViewChange = useCallback(
    (update: (view: DrawingView) => DrawingView) =>
      onRawViewChange((current) => {
        const next = update(current);
        return size.width === 0 || size.height === 0
          ? next
          : clampView(next, size.width, size.height);
      }),
    [onRawViewChange, size],
  );
  const spaceHeld = useCanvasKeys(size, onViewChange);
  useCanvasWheel(wrapperRef, onViewChange);

  const visibleShapes = useMemo(() => {
    const replacements = new Map(preview?.map((shape) => [shape.id, shape]));
    return shapes
      .filter(
        (shape) => !erasedIds.includes(shape.id) && shape.id !== textEditor?.id,
      )
      .map((shape) => replacements.get(shape.id) ?? shape);
  }, [shapes, preview, erasedIds, textEditor]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }
    const measure = () =>
      setSize({ width: wrapper.clientWidth, height: wrapper.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    onViewChange((current) => current);
  }, [onViewChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size.width === 0 || size.height === 0) {
      return;
    }
    const ratio = syncCanvasSize(canvas, size.width, size.height);
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    const scale = ratio * view.zoom;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawCanvasBackground(context, view, size.width, size.height);
    context.setTransform(
      scale,
      0,
      0,
      scale,
      -view.offset.x * scale,
      -view.offset.y * scale,
    );
    drawShapes(context, visibleShapes);
    if (draft) {
      drawShape(context, draft);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const selected = visibleShapes.filter((shape) =>
      selectedIds.includes(shape.id),
    );
    const bounds = getGeometryBounds(selected);
    if (bounds && !marquee) {
      const points = getHandlePoints(bounds);
      drawSelectionOverlay(
        context,
        bounds,
        view,
        getAvailableHandles(selected).map((handle) => points[handle]),
        getHandleSize(isCoarsePointer()),
      );
    }
    if (marquee) {
      drawMarquee(context, marquee, view);
    }
  }, [visibleShapes, draft, selectedIds, marquee, size, view]);

  function updateDraft(next: DrawingShape | null) {
    draftRef.current = next;
    setDraft(next);
  }

  function updatePreview(next: DrawingShape[] | null) {
    previewRef.current = next;
    setPreview(next);
  }

  function updateMarquee(next: DrawingBounds | null) {
    marqueeRef.current = next;
    setMarquee(next);
  }

  function clearPress(gesture: Gesture | null) {
    if (gesture?.pressTimer !== undefined) {
      window.clearTimeout(gesture.pressTimer);
      gesture.pressTimer = undefined;
    }
  }

  function releasePending(): PendingCommit | null {
    const pending = pendingRef.current;
    if (!pending) {
      return null;
    }
    window.clearTimeout(pending.timer);
    pendingRef.current = null;
    updateDraft(null);
    erasedRef.current = new Set();
    setErasedIds([]);
    return pending;
  }

  function flushPending() {
    releasePending()?.commit();
  }

  function holdPending(
    finished: DrawingShape | null,
    erased: number[],
    commit: () => void,
  ) {
    updateDraft(finished);
    erasedRef.current = new Set(erased);
    setErasedIds(erased);
    pendingRef.current = {
      commit,
      timer: window.setTimeout(flushPending, DOUBLE_TAP_MS),
    };
  }

  useEffect(
    () => () => {
      clearPress(gestureRef.current);
      if (pendingRef.current) {
        window.clearTimeout(pendingRef.current.timer);
      }
    },
    [],
  );

  function resetGesture() {
    clearPress(gestureRef.current);
    gestureRef.current = null;
    erasedRef.current = new Set();
    setErasedIds([]);
    setPanning(false);
    updateDraft(null);
    updatePreview(null);
    updateMarquee(null);
  }

  function toScreenPoint(
    event: React.MouseEvent<HTMLCanvasElement>,
  ): DrawingPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function eraseAt(point: DrawingPoint, pointerType: string) {
    const remaining = shapes.filter((shape) => !erasedRef.current.has(shape.id));
    const hitIds = findHitShapeIds(
      remaining,
      point,
      getHitRadii(pointerType).eraser / view.zoom,
    );
    if (hitIds.length === 0) {
      return;
    }
    hitIds.forEach((id) => erasedRef.current.add(id));
    setErasedIds([...erasedRef.current]);
  }

  function openTextEditor(point: DrawingPoint) {
    const existing = findTextShapeAt(shapes, point);
    const editor: TextEditor = existing
      ? {
          id: existing.id,
          anchor: existing.points[0],
          color: existing.color,
          width: existing.width,
          fontSize: existing.fontSize,
          text: existing.text ?? "",
        }
      : { id: null, anchor: point, color, width, text: "" };
    textEditorRef.current = editor;
    setTextEditor(editor);
  }

  function commitText() {
    const editor = textEditorRef.current;
    if (!editor) {
      return;
    }
    const text = (textAreaRef.current?.value ?? editor.text).trimEnd();
    textEditorRef.current = null;
    setTextEditor(null);
    const shape: DrawingShape = {
      id: editor.id ?? nextId,
      kind: "text",
      color: editor.color,
      width: editor.width,
      fontSize: editor.fontSize,
      points: [editor.anchor],
      text,
    };
    if (!isShapeDrawable(shape)) {
      if (editor.id !== null) {
        onEraseShapes([editor.id]);
      }
      return;
    }
    if (editor.id === null) {
      onAddShape(shape);
    } else if (text !== editor.text) {
      onUpdateShapes([shape]);
    }
  }

  function capturePointer(event: React.PointerEvent<HTMLCanvasElement>) {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {}
  }

  function readPinch(): PinchState {
    const [first, second] = [...touchesRef.current.values()];
    return {
      center: getCentroid([first, second]),
      distance: distanceBetween(first, second),
    };
  }

  function trackTouch(event: React.PointerEvent<HTMLCanvasElement>) {
    if (event.pointerType !== "touch") {
      return false;
    }
    const point = toScreenPoint(event);
    touchesRef.current.set(event.pointerId, point);
    if (touchesRef.current.size < 2) {
      tapRef.current = {
        pointerId: event.pointerId,
        time: performance.now(),
        point,
        moved: false,
      };
      return false;
    }
    tapRef.current = null;
    resetGesture();
    pinchRef.current = readPinch();
    return true;
  }

  function startPan(
    event: React.PointerEvent<HTMLCanvasElement>,
    screenPoint: DrawingPoint,
  ) {
    event.preventDefault();
    gestureRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      mode: "pan",
      start: screenPoint,
      last: screenPoint,
    };
    setPanning(true);
  }

  function startTouchPan(
    base: Omit<Gesture, "mode">,
    screenPoint: DrawingPoint,
    point: DrawingPoint,
  ) {
    const gesture: Gesture = { ...base, mode: "pan", start: screenPoint };
    gesture.pressTimer = window.setTimeout(() => {
      if (gestureRef.current !== gesture) {
        return;
      }
      gesture.pressTimer = undefined;
      gesture.mode = "marquee";
      gesture.start = point;
      gesture.baseIds = [];
      if (typeof navigator.vibrate === "function") {
        navigator.vibrate(LONG_PRESS_VIBRATION_MS);
      }
    }, LONG_PRESS_MS);
    gestureRef.current = gesture;
  }

  function isDoubleTap(event: React.PointerEvent<HTMLCanvasElement>) {
    const last = lastTapRef.current;
    lastTapRef.current = null;
    return (
      event.pointerType === "touch" &&
      touchesRef.current.size === 0 &&
      tool !== "select" &&
      tool !== "text" &&
      last !== null &&
      performance.now() - last.time <= DOUBLE_TAP_MS &&
      distanceBetween(last.point, toScreenPoint(event)) <= DOUBLE_TAP_DISTANCE
    );
  }

  function startSelectGesture(
    event: React.PointerEvent<HTMLCanvasElement>,
    screenPoint: DrawingPoint,
    point: DrawingPoint,
  ) {
    const base = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      start: point,
      last: screenPoint,
    };
    const radii = getHitRadii(event.pointerType);
    const selected = shapes.filter((shape) => selectedIds.includes(shape.id));
    const bounds = getGeometryBounds(selected);
    const handle = bounds
      ? findHandleAt(
          bounds,
          point,
          radii.handle / view.zoom,
          getAvailableHandles(selected),
        )
      : null;
    if (bounds && handle) {
      gestureRef.current = {
        ...base,
        mode: "resize",
        handle,
        originals: selected,
        bounds,
      };
      return;
    }
    const hit = findTopShapeAt(shapes, point, radii.select / view.zoom);
    if (hit && event.shiftKey) {
      onSelectionChange(
        selectedIds.includes(hit.id)
          ? selectedIds.filter((id) => id !== hit.id)
          : [...selectedIds, hit.id],
      );
      return;
    }
    if (hit) {
      const ids = selectedIds.includes(hit.id) ? selectedIds : [hit.id];
      if (ids !== selectedIds) {
        onSelectionChange(ids);
      }
      const originals = shapes.filter((shape) => ids.includes(shape.id));
      gestureRef.current = {
        ...base,
        mode: "move",
        originals,
        bounds: getGeometryBounds(originals) ?? undefined,
      };
      return;
    }
    if (!event.shiftKey && selectedIds.length > 0) {
      onSelectionChange([]);
    }
    if (event.pointerType === "touch") {
      startTouchPan(base, screenPoint, point);
      return;
    }
    gestureRef.current = {
      ...base,
      mode: "marquee",
      baseIds: event.shiftKey ? selectedIds : [],
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    capturePointer(event);
    if (isDoubleTap(event)) {
      releasePending();
      trackTouch(event);
      tapRef.current = null;
      onSelectTool();
      return;
    }
    flushPending();
    if (trackTouch(event)) {
      return;
    }
    if (gestureRef.current || pinchRef.current) {
      return;
    }
    const isMouse = event.pointerType === "mouse";
    if (isMouse && event.button === RIGHT_BUTTON) {
      if (tool !== "select") {
        onSelectTool();
      }
      return;
    }
    if (isMouse && event.button !== 0 && event.button !== MIDDLE_BUTTON) {
      return;
    }
    const screenPoint = toScreenPoint(event);
    if (
      tool === "hand" ||
      spaceHeld ||
      (isMouse && event.button === MIDDLE_BUTTON)
    ) {
      startPan(event, screenPoint);
      return;
    }
    if (textEditorRef.current) {
      commitText();
      return;
    }
    const point = clampPoint(screenToWorld(view, screenPoint));
    if (tool === "select") {
      startSelectGesture(event, screenPoint, point);
      return;
    }
    if (tool === "text") {
      gestureRef.current = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        mode: "text",
        start: point,
        last: screenPoint,
      };
      return;
    }
    gestureRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      mode: "draw",
      start: point,
      last: screenPoint,
    };
    const kind = getToolShapeKind(tool);
    if (!kind) {
      eraseAt(point, event.pointerType);
      return;
    }
    updateDraft(buildShape(kind, nextId, color, width, point, point));
  }

  function pinchTouches(event: React.PointerEvent<HTMLCanvasElement>) {
    touchesRef.current.set(event.pointerId, toScreenPoint(event));
    const previous = pinchRef.current;
    if (!previous) {
      return;
    }
    const next = readPinch();
    const ratio = previous.distance > 0 ? next.distance / previous.distance : 1;
    onViewChange((current) =>
      panView(
        zoomViewAt(current, previous.center, ratio),
        previous.center.x - next.center.x,
        previous.center.y - next.center.y,
      ),
    );
    pinchRef.current = next;
  }

  function extendDraft(
    gesture: Gesture,
    point: DrawingPoint,
    shiftKey: boolean,
  ) {
    const current = draftRef.current;
    if (!current) {
      return;
    }
    if (current.kind === "pen") {
      const last = current.points[current.points.length - 1];
      if (distanceBetween(last, point) >= MIN_POINT_DISTANCE / view.zoom) {
        updateDraft({ ...current, points: [...current.points, point] });
      }
      return;
    }
    const constrained = shiftKey || tool === "circle";
    const end = constrained
      ? constrainPoint(current.kind, gesture.start, point)
      : point;
    updateDraft({ ...current, points: [gesture.start, end] });
  }

  function updateSelectGesture(
    gesture: Gesture,
    point: DrawingPoint,
    shiftKey: boolean,
  ) {
    const { originals, bounds, handle } = gesture;
    if (gesture.mode === "move" && originals) {
      const wanted = {
        x: point.x - gesture.start.x,
        y: point.y - gesture.start.y,
      };
      const delta = bounds
        ? clampTranslation(bounds, wanted.x, wanted.y)
        : wanted;
      if (delta.x !== 0 || delta.y !== 0) {
        updatePreview(translateShapes(originals, delta.x, delta.y));
      }
      return;
    }
    if (gesture.mode === "resize" && originals && bounds && handle) {
      const keepAspect =
        shiftKey || originals.every((shape) => shape.kind === "text");
      updatePreview(resizeShapes(originals, bounds, handle, point, keepAspect));
      return;
    }
    updateMarquee(getBox(gesture.start, point));
  }

  function updateHoverCursor(point: DrawingPoint) {
    const radii = getHitRadii("mouse");
    const selected = shapes.filter((shape) => selectedIds.includes(shape.id));
    const bounds = getGeometryBounds(selected);
    const handle = bounds
      ? findHandleAt(
          bounds,
          point,
          radii.handle / view.zoom,
          getAvailableHandles(selected),
        )
      : null;
    let next = "cursor-default";
    if (handle) {
      next = getHandleCursor(handle);
    } else if (findTopShapeAt(shapes, point, radii.select / view.zoom)) {
      next = "cursor-move";
    }
    setHoverCursor((current) => (current === next ? current : next));
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const tap = tapRef.current;
    if (
      tap &&
      tap.pointerId === event.pointerId &&
      !tap.moved &&
      distanceBetween(tap.point, toScreenPoint(event)) > TAP_SLOP
    ) {
      tap.moved = true;
    }
    if (touchesRef.current.has(event.pointerId) && touchesRef.current.size >= 2) {
      pinchTouches(event);
      return;
    }
    const gesture = gestureRef.current;
    if (!gesture) {
      if (tool === "select" && event.pointerType === "mouse") {
        updateHoverCursor(screenToWorld(view, toScreenPoint(event)));
      }
      return;
    }
    if (gesture.pointerId !== event.pointerId) {
      return;
    }
    const screenPoint = toScreenPoint(event);
    if (gesture.mode === "pan") {
      if (gesture.pressTimer !== undefined) {
        if (distanceBetween(gesture.start, screenPoint) <= TAP_SLOP) {
          return;
        }
        clearPress(gesture);
      }
      const deltaX = gesture.last.x - screenPoint.x;
      const deltaY = gesture.last.y - screenPoint.y;
      onViewChange((current) => panView(current, deltaX, deltaY));
      gesture.last = screenPoint;
      return;
    }
    if (gesture.mode === "text") {
      return;
    }
    const point = clampPoint(screenToWorld(view, screenPoint));
    if (tool === "select") {
      updateSelectGesture(gesture, point, event.shiftKey);
      return;
    }
    if (!getToolShapeKind(tool)) {
      eraseAt(point, gesture.pointerType);
      return;
    }
    extendDraft(gesture, point, event.shiftKey);
  }

  function releaseTouch(pointerId: number) {
    touchesRef.current.delete(pointerId);
    if (touchesRef.current.size < 2) {
      pinchRef.current = null;
    }
  }

  function finishSelectGesture(
    gesture: Gesture,
    result: DrawingShape[] | null,
    area: DrawingBounds | null,
  ) {
    if (gesture.mode === "marquee") {
      const inside = area ? findShapeIdsInBounds(shapes, area) : [];
      const ids = [...new Set([...(gesture.baseIds ?? []), ...inside])];
      onSelectionChange(ids);
      return;
    }
    if (result) {
      onUpdateShapes(result);
    }
  }

  function consumeTap(event: React.PointerEvent<HTMLCanvasElement>) {
    const tap = tapRef.current;
    if (!tap || tap.pointerId !== event.pointerId) {
      return false;
    }
    tapRef.current = null;
    const isTap = !tap.moved && performance.now() - tap.time <= TAP_MAX_MS;
    if (isTap) {
      lastTapRef.current = { time: performance.now(), point: tap.point };
    }
    return isTap;
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    releaseTouch(event.pointerId);
    const tapped = consumeTap(event);
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }
    const finished = draftRef.current;
    const result = previewRef.current;
    const area = marqueeRef.current;
    const erased = [...erasedRef.current];
    resetGesture();
    if (gesture.mode === "text") {
      openTextEditor(gesture.start);
      return;
    }
    if (tool === "select") {
      finishSelectGesture(gesture, result, area);
      return;
    }
    const commit = () => {
      if (erased.length > 0) {
        onEraseShapes(erased);
      }
      if (finished && isShapeDrawable(finished)) {
        onAddShape({ ...finished, id: nextId });
      }
    };
    if (tapped && (erased.length > 0 || finished)) {
      holdPending(finished, erased, commit);
      return;
    }
    commit();
  }

  function handlePointerCancel(event: React.PointerEvent<HTMLCanvasElement>) {
    releaseTouch(event.pointerId);
    if (tapRef.current?.pointerId === event.pointerId) {
      tapRef.current = null;
    }
    if (gestureRef.current?.pointerId === event.pointerId) {
      resetGesture();
    }
  }

  function handleDoubleClick(event: React.MouseEvent<HTMLCanvasElement>) {
    if (tool !== "select") {
      return;
    }
    const point = screenToWorld(view, toScreenPoint(event));
    if (findTextShapeAt(shapes, point)) {
      openTextEditor(point);
    }
  }

  const navigateTo = useCallback(
    (worldCenter: DrawingPoint) =>
      onViewChange((current) =>
        centerViewOn(current, worldCenter, size.width, size.height),
      ),
    [onViewChange, size],
  );

  function zoomAtCenter(factor: number) {
    const center = { x: size.width / 2, y: size.height / 2 };
    onViewChange((current) => zoomViewAt(current, center, factor));
  }

  let cursor = "cursor-crosshair";
  if (tool === "hand" || spaceHeld) {
    cursor = panning ? "cursor-grabbing" : "cursor-grab";
  } else if (tool === "text") {
    cursor = "cursor-text";
  } else if (tool === "select") {
    cursor = hoverCursor ?? "cursor-default";
  }

  const editorFontSize = textEditor
    ? (textEditor.fontSize ?? getTextFontSize(textEditor.width))
    : 0;

  return (
    <div
      ref={wrapperRef}
      className="relative min-h-0 flex-1 overflow-hidden bg-card"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Drawing canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onDoubleClick={handleDoubleClick}
        onContextMenu={(event) => event.preventDefault()}
        className={`absolute inset-0 h-full w-full touch-none select-none [-webkit-touch-callout:none] ${cursor}`}
      />
      {textEditor && (
        <textarea
          ref={textAreaRef}
          autoFocus
          spellCheck={false}
          aria-label="Text editor"
          defaultValue={textEditor.text}
          onBlur={commitText}
          onKeyDown={(event) => {
            event.stopPropagation();
            const finishes =
              event.key === "Escape" ||
              (event.key === "Enter" && (event.ctrlKey || event.metaKey));
            if (finishes) {
              event.preventDefault();
              commitText();
            }
          }}
          style={{
            left: (textEditor.anchor.x - view.offset.x) * view.zoom,
            top: (textEditor.anchor.y - view.offset.y) * view.zoom,
            color: textEditor.color,
            fontSize: Math.max(MIN_EDITOR_FONT_PX, editorFontSize * view.zoom),
            lineHeight: TEXT_LINE_HEIGHT,
            fontFamily: TEXT_FONT_FAMILY,
            letterSpacing: 0,
            backgroundColor: "transparent",
            fieldSizing: "content",
          }}
          className="absolute z-10 min-w-[2ch] resize-none overflow-hidden whitespace-pre p-0 outline-1 outline-dashed outline-accent"
        />
      )}
      {selectedIds.length > 0 && (
        <SelectionActions
          onDuplicate={onDuplicateSelection}
          onDelete={onDeleteSelection}
        />
      )}
      <DrawMinimap
        shapes={shapes}
        viewport={{
          offset: view.offset,
          width: size.width / view.zoom,
          height: size.height / view.zoom,
        }}
        onNavigate={navigateTo}
      />
      <DrawZoomControls
        zoom={view.zoom}
        minZoom={getMinZoom(size.width, size.height)}
        onZoomIn={() => zoomAtCenter(ZOOM_STEP)}
        onZoomOut={() => zoomAtCenter(1 / ZOOM_STEP)}
        onReset={() => zoomAtCenter(1 / view.zoom)}
      />
    </div>
  );
}
