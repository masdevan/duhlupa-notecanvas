"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import {
  DRAG_START_DISTANCE,
  TOUCH_CANCEL_DISTANCE,
  TOUCH_HOLD_MS,
  findDropTarget,
  getAutoScrollSpeed,
  type DropColumn,
  type DropTarget,
} from "../../lib/kanban-drag";

export type CardDrag = {
  cardId: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  target: DropTarget | null;
};

type PendingDrag = {
  cardId: number;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  element: HTMLElement;
  holdTimer: number | null;
};

type UseCardDragOptions = {
  containerRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onDrop: (cardId: number, target: DropTarget) => void;
};

function measureColumns(container: HTMLElement): DropColumn[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>("[data-column-id]"),
  ).map((element) => {
    const rect = element.getBoundingClientRect();
    return {
      id: Number(element.dataset.columnId),
      left: rect.left,
      right: rect.right,
      cards: Array.from(
        element.querySelectorAll<HTMLElement>("[data-card-id]"),
      ).map((card) => {
        const cardRect = card.getBoundingClientRect();
        return {
          id: Number(card.dataset.cardId),
          top: cardRect.top,
          bottom: cardRect.bottom,
        };
      }),
    };
  });
}

function preventDefault(event: Event) {
  event.preventDefault();
}

export function useCardDrag({ containerRef, enabled, onDrop }: UseCardDragOptions) {
  const [drag, setDrag] = useState<CardDrag | null>(null);
  const dragRef = useRef<CardDrag | null>(null);
  const pendingRef = useRef<PendingDrag | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const frameRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const onDropRef = useRef(onDrop);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    onDropRef.current = onDrop;
  }, [onDrop]);

  const updateTarget = useCallback(() => {
    const current = dragRef.current;
    const container = containerRef.current;
    if (!current || !container) {
      return;
    }
    const { x, y } = pointerRef.current;
    const next: CardDrag = {
      ...current,
      x,
      y,
      target: findDropTarget(measureColumns(container), current.cardId, x, y),
    };
    dragRef.current = next;
    setDrag(next);
  }, [containerRef]);

  const scrollNearEdges = useCallback(() => {
    const container = containerRef.current;
    const current = dragRef.current;
    if (!container || !current) {
      return;
    }
    const { x, y } = pointerRef.current;
    const bounds = container.getBoundingClientRect();
    const horizontal = getAutoScrollSpeed(x, bounds.left, bounds.right);
    let scrolled = horizontal !== 0;
    container.scrollLeft += horizontal;
    const list = current.target
      ? container.querySelector<HTMLElement>(
          `[data-column-id="${current.target.columnId}"] [data-card-list]`,
        )
      : null;
    if (list) {
      const listBounds = list.getBoundingClientRect();
      const vertical = getAutoScrollSpeed(y, listBounds.top, listBounds.bottom);
      list.scrollTop += vertical;
      scrolled = scrolled || vertical !== 0;
    }
    if (scrolled) {
      updateTarget();
    }
  }, [containerRef, updateTarget]);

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
      cardId: pending.cardId,
      x,
      y,
      offsetX: pending.startX - rect.left,
      offsetY: pending.startY - rect.top,
      width: rect.width,
      target: null,
    };
    window.addEventListener("touchmove", preventDefault, { passive: false });
    updateTarget();
    const loop = () => {
      scrollNearEdges();
      frameRef.current = window.requestAnimationFrame(loop);
    };
    frameRef.current = window.requestAnimationFrame(loop);
  }, [scrollNearEdges, updateTarget]);

  const startDrag = useCallback(
    (event: PointerEvent<HTMLElement>, cardId: number) => {
      if (!enabled || pendingRef.current || (event.pointerType === "mouse" && event.button !== 0)) {
        return;
      }
      pointerRef.current = { x: event.clientX, y: event.clientY };
      const pending: PendingDrag = {
        cardId,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        element: event.currentTarget,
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
          updateTarget();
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
          if (finished.target) {
            onDropRef.current(finished.cardId, finished.target);
          }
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
    [enabled, startDragging, stop, updateTarget],
  );

  useEffect(() => stop, [stop]);

  const shouldSuppressClick = useCallback(() => suppressClickRef.current, []);

  return { drag, startDrag, shouldSuppressClick };
}
