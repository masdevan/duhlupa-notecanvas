"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import {
  DRAG_START_DISTANCE,
  TOUCH_CANCEL_DISTANCE,
  TOUCH_HOLD_MS,
  findColumnIndex,
  getAutoScrollSpeed,
  type ColumnSlot,
} from "../../lib/kanban-drag";

export type ColumnDrag = {
  columnId: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  index: number;
};

type PendingDrag = {
  columnId: number;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  element: HTMLElement;
  holdTimer: number | null;
};

type UseColumnDragOptions = {
  containerRef: RefObject<HTMLElement | null>;
  onDrop: (columnId: number, index: number) => void;
};

const EDITABLE_SELECTOR = "input, textarea, select";

function measureColumns(container: HTMLElement): ColumnSlot[] {
  return Array.from(container.querySelectorAll<HTMLElement>("[data-column-id]")).map(
    (element) => {
      const rect = element.getBoundingClientRect();
      return { id: Number(element.dataset.columnId), left: rect.left, right: rect.right };
    },
  );
}

function preventDefault(event: Event) {
  event.preventDefault();
}

export function useColumnDrag({ containerRef, onDrop }: UseColumnDragOptions) {
  const [drag, setDrag] = useState<ColumnDrag | null>(null);
  const dragRef = useRef<ColumnDrag | null>(null);
  const pendingRef = useRef<PendingDrag | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const frameRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const onDropRef = useRef(onDrop);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    onDropRef.current = onDrop;
  }, [onDrop]);

  const updateIndex = useCallback(() => {
    const current = dragRef.current;
    const container = containerRef.current;
    if (!current || !container) {
      return;
    }
    const { x, y } = pointerRef.current;
    const next: ColumnDrag = {
      ...current,
      x,
      y,
      index: findColumnIndex(measureColumns(container), current.columnId, x),
    };
    dragRef.current = next;
    setDrag(next);
  }, [containerRef]);

  const scrollNearEdges = useCallback(() => {
    const container = containerRef.current;
    if (!container || !dragRef.current) {
      return;
    }
    const bounds = container.getBoundingClientRect();
    const speed = getAutoScrollSpeed(pointerRef.current.x, bounds.left, bounds.right);
    if (speed !== 0) {
      container.scrollLeft += speed;
      updateIndex();
    }
  }, [containerRef, updateIndex]);

  const stop = useCallback(() => {
    const pending = pendingRef.current;
    if (pending?.holdTimer != null) {
      window.clearTimeout(pending.holdTimer);
    }
    pendingRef.current = null;
    dragRef.current = null;
    setDrag(null);
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    stopRef.current();
  }, []);

  const startDragging = useCallback(() => {
    const pending = pendingRef.current;
    if (!pending) {
      return;
    }
    if (pending.holdTimer !== null) {
      window.clearTimeout(pending.holdTimer);
      pending.holdTimer = null;
    }
    const rect = pending.element.getBoundingClientRect();
    const { x, y } = pointerRef.current;
    dragRef.current = {
      columnId: pending.columnId,
      x,
      y,
      offsetX: pending.startX - rect.left,
      offsetY: pending.startY - rect.top,
      width: rect.width,
      index: 0,
    };
    window.addEventListener("touchmove", preventDefault, { passive: false });
    updateIndex();
    const loop = () => {
      scrollNearEdges();
      frameRef.current = window.requestAnimationFrame(loop);
    };
    frameRef.current = window.requestAnimationFrame(loop);
  }, [scrollNearEdges, updateIndex]);

  const startDrag = useCallback(
    (event: PointerEvent<HTMLElement>, columnId: number) => {
      const target = event.target as HTMLElement;
      if (
        pendingRef.current ||
        target.closest(EDITABLE_SELECTOR) ||
        (event.pointerType === "mouse" && event.button !== 0)
      ) {
        return;
      }
      const column = event.currentTarget.closest<HTMLElement>("[data-column-id]");
      if (!column) {
        return;
      }
      pointerRef.current = { x: event.clientX, y: event.clientY };
      const pending: PendingDrag = {
        columnId,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        element: column,
        holdTimer: null,
      };
      pendingRef.current = pending;
      if (pending.pointerType === "touch") {
        pending.holdTimer = window.setTimeout(startDragging, TOUCH_HOLD_MS);
      }

      const handleMove = (moveEvent: globalThis.PointerEvent) => {
        if (moveEvent.pointerId !== pending.pointerId) {
          return;
        }
        pointerRef.current = { x: moveEvent.clientX, y: moveEvent.clientY };
        if (dragRef.current) {
          updateIndex();
          return;
        }
        const distance = Math.hypot(
          moveEvent.clientX - pending.startX,
          moveEvent.clientY - pending.startY,
        );
        if (pending.pointerType === "touch") {
          if (distance > TOUCH_CANCEL_DISTANCE) {
            stop();
          }
        } else if (distance >= DRAG_START_DISTANCE) {
          startDragging();
        }
      };

      const handleUp = (upEvent: globalThis.PointerEvent) => {
        if (upEvent.pointerId !== pending.pointerId) {
          return;
        }
        const finished = dragRef.current;
        if (finished) {
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
          onDropRef.current(finished.columnId, finished.index);
        }
        stop();
      };

      const handleKey = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key === "Escape") {
          stop();
        }
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", stop);
      window.addEventListener("keydown", handleKey);
      stopRef.current = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", stop);
        window.removeEventListener("keydown", handleKey);
        window.removeEventListener("touchmove", preventDefault);
        stopRef.current = () => {};
      };
    },
    [startDragging, stop, updateIndex],
  );

  useEffect(() => stop, [stop]);

  const shouldSuppressClick = useCallback(() => suppressClickRef.current, []);

  return { drag, startDrag, shouldSuppressClick };
}
