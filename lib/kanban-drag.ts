export type DropCard = {
  id: number;
  top: number;
  bottom: number;
};

export type DropColumn = {
  id: number;
  left: number;
  right: number;
  cards: DropCard[];
};

export type ColumnSlot = {
  id: number;
  left: number;
  right: number;
};

export type DropTarget = {
  columnId: number;
  index: number;
};

export const DRAG_START_DISTANCE = 5;
export const TOUCH_HOLD_MS = 280;
export const TOUCH_CANCEL_DISTANCE = 8;
export const AUTO_SCROLL_EDGE = 56;
export const AUTO_SCROLL_MAX_SPEED = 18;

function horizontalDistance(column: DropColumn, x: number): number {
  if (x < column.left) {
    return column.left - x;
  }
  return x > column.right ? x - column.right : 0;
}

export function findDropTarget(
  columns: DropColumn[],
  draggedCardId: number,
  x: number,
  y: number,
): DropTarget | null {
  let nearest: DropColumn | null = null;
  let nearestDistance = Infinity;
  for (const column of columns) {
    const distance = horizontalDistance(column, x);
    if (distance < nearestDistance) {
      nearest = column;
      nearestDistance = distance;
    }
  }
  if (!nearest) {
    return null;
  }
  const index = nearest.cards
    .filter((card) => card.id !== draggedCardId)
    .filter((card) => (card.top + card.bottom) / 2 < y).length;
  return { columnId: nearest.id, index };
}

export function findColumnIndex(
  slots: ColumnSlot[],
  draggedColumnId: number,
  x: number,
): number {
  return slots
    .filter((slot) => slot.id !== draggedColumnId)
    .filter((slot) => (slot.left + slot.right) / 2 < x).length;
}

export function arrangeColumns<T extends { id: number }>(
  columns: T[],
  draggedColumnId: number,
  index: number,
): (T | null)[] {
  const others: (T | null)[] = columns.filter((column) => column.id !== draggedColumnId);
  others.splice(Math.max(0, Math.min(index, others.length)), 0, null);
  return others;
}

export function getAutoScrollSpeed(
  position: number,
  start: number,
  end: number,
): number {
  const fromStart = position - start;
  const fromEnd = end - position;
  if (fromStart < AUTO_SCROLL_EDGE) {
    const strength = Math.min(1, (AUTO_SCROLL_EDGE - fromStart) / AUTO_SCROLL_EDGE);
    return -Math.ceil(strength * AUTO_SCROLL_MAX_SPEED);
  }
  if (fromEnd < AUTO_SCROLL_EDGE) {
    const strength = Math.min(1, (AUTO_SCROLL_EDGE - fromEnd) / AUTO_SCROLL_EDGE);
    return Math.ceil(strength * AUTO_SCROLL_MAX_SPEED);
  }
  return 0;
}
