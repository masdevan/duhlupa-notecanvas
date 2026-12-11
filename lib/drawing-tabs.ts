import type {
  DrawingShape,
  DrawingState,
  DrawingTab,
} from "./types";

export function createDrawingTab(id: number): DrawingTab {
  return { id, name: `Drawing ${id}`, shapes: [], counter: 0 };
}

export function createDrawingState(): DrawingState {
  return {
    drawings: [createDrawingTab(1)],
    activeId: 1,
    counter: 1,
  };
}

export function getActiveDrawing(state: DrawingState): DrawingTab {
  return (
    state.drawings.find((drawing) => drawing.id === state.activeId) ??
    state.drawings[0]
  );
}

export function addDrawing(state: DrawingState): DrawingState {
  const id = state.counter + 1;
  return {
    drawings: [...state.drawings, createDrawingTab(id)],
    activeId: id,
    counter: id,
  };
}

export function selectDrawing(state: DrawingState, id: number): DrawingState {
  return { ...state, activeId: id };
}

export function closeDrawing(state: DrawingState, id: number): DrawingState {
  const index = state.drawings.findIndex((drawing) => drawing.id === id);
  const remaining = state.drawings.filter((drawing) => drawing.id !== id);
  if (remaining.length === 0) {
    const freshId = state.counter + 1;
    return {
      drawings: [createDrawingTab(freshId)],
      activeId: freshId,
      counter: freshId,
    };
  }
  return {
    ...state,
    drawings: remaining,
    activeId:
      state.activeId === id
        ? remaining[Math.min(index, remaining.length - 1)].id
        : state.activeId,
  };
}

export function renameDrawing(
  state: DrawingState,
  id: number,
  name: string,
): DrawingState {
  const trimmed = name.trim();
  if (!trimmed) {
    return state;
  }
  return {
    ...state,
    drawings: state.drawings.map((drawing) =>
      drawing.id === id ? { ...drawing, name: trimmed } : drawing,
    ),
  };
}

export function reorderDrawings(
  state: DrawingState,
  orderedIds: number[],
): DrawingState {
  const drawingsById = new Map(
    state.drawings.map((drawing) => [drawing.id, drawing]),
  );
  const ordered = orderedIds
    .map((id) => drawingsById.get(id))
    .filter((drawing): drawing is DrawingTab => Boolean(drawing));
  if (ordered.length !== state.drawings.length) {
    return state;
  }
  return { ...state, drawings: ordered };
}

export function updateDrawingShapes(
  state: DrawingState,
  id: number,
  shapes: DrawingShape[],
  counter: number,
): DrawingState {
  return {
    ...state,
    drawings: state.drawings.map((drawing) =>
      drawing.id === id ? { ...drawing, shapes, counter } : drawing,
    ),
  };
}
