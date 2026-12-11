"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ConfirmDialog from "../confirm-dialog";
import TabStrip from "../tab-strip";
import DrawCanvas from "./draw-canvas";
import { findToolByShortcut, isModeTool, isShapeTool } from "./draw-tools";
import DrawToolbar, { DRAW_COLORS, STROKE_WIDTHS } from "./draw-toolbar";
import { isTypingTarget } from "./keyboard";
import ShortcutsModal from "./shortcuts-modal";
import {
  commitHistory,
  createHistory,
  redoHistory,
  undoHistory,
  type DrawingHistory,
} from "../../lib/drawing-history";
import { createExportCanvas } from "../../lib/drawing-render";
import {
  addDrawing,
  closeDrawing,
  createDrawingState,
  getActiveDrawing,
  renameDrawing,
  reorderDrawings,
  selectDrawing,
  updateDrawingShapes,
} from "../../lib/drawing-tabs";
import {
  initStorage,
  initialDrawingState,
  saveDrawingState,
} from "../../lib/storage";
import { getGeometryBounds } from "../../lib/drawing";
import { clampTranslation } from "../../lib/drawing-bounds";
import {
  addCustomColor,
  loadCustomColors,
  saveCustomColors,
} from "../../lib/draw-colors";
import { translateShapes } from "../../lib/drawing-transform";
import { INITIAL_VIEW, type DrawingView } from "../../lib/drawing-view";
import type {
  DrawingShape,
  DrawingState,
  DrawingTool,
} from "../../lib/types";

const EXPORT_FILE_NAME = "Duhlupa-drawing.png";
const DUPLICATE_OFFSET = 16;

type Selection = {
  drawingId: number;
  ids: number[];
};

export default function DrawView() {
  const [state, setState] = useState<DrawingState>(createDrawingState);
  const [histories, setHistories] = useState<Record<number, DrawingHistory>>({});
  const [views, setViews] = useState<Record<number, DrawingView>>({});
  const [tool, setTool] = useState<DrawingTool>("pen");
  const [lastModeTool, setLastModeTool] = useState<DrawingTool>("select");
  const [lastShapeTool, setLastShapeTool] = useState<DrawingTool>("pen");
  const [customColors, setCustomColors] = useState<string[]>([]);
  const [color, setColor] = useState<string>(DRAW_COLORS[0]);
  const [width, setWidth] = useState<number>(STROKE_WIDTHS[1].value);
  const [ready, setReady] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [pendingCloseId, setPendingCloseId] = useState<number | null>(null);
  const [selection, setSelection] = useState<Selection>({
    drawingId: 0,
    ids: [],
  });

  const active = getActiveDrawing(state);
  const history = histories[active.id] ?? createHistory(active.shapes);
  const view = views[active.id] ?? INITIAL_VIEW;
  const pendingClose = state.drawings.find(
    (drawing) => drawing.id === pendingCloseId,
  );
  const selectedShapes = useMemo(
    () =>
      selection.drawingId === active.id
        ? active.shapes.filter((shape) => selection.ids.includes(shape.id))
        : [],
    [selection, active],
  );
  const selectedIds = useMemo(
    () => selectedShapes.map((shape) => shape.id),
    [selectedShapes],
  );

  function loadStoredDrawing() {
    setState(initialDrawingState());
    setHistories({});
    setViews({});
    setSelection({ drawingId: 0, ids: [] });
  }

  useEffect(() => {
    initStorage().then(() => {
      loadStoredDrawing();
      setCustomColors(loadCustomColors());
      setReady(true);
    });
  }, []);

  useEffect(() => {
    function reload() {
      setClearOpen(false);
      setShortcutsOpen(false);
      setPendingCloseId(null);
      setRenamingId(null);
      initStorage().then(() => {
        loadStoredDrawing();
        setCustomColors(loadCustomColors());
      });
    }
    window.addEventListener("duhlupa-data-changed", reload);
    return () => window.removeEventListener("duhlupa-data-changed", reload);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setClearOpen(false);
        setShortcutsOpen(false);
        setPendingCloseId(null);
        selectIds([]);
        return;
      }
      const dialogOpen =
        clearOpen || shortcutsOpen || pendingCloseId !== null;
      if (isTypingTarget(event.target) || dialogOpen) {
        return;
      }
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key === "z" && !event.shiftKey) {
          event.preventDefault();
          applyHistory(undoHistory(history));
        } else if (key === "y" || (key === "z" && event.shiftKey)) {
          event.preventDefault();
          applyHistory(redoHistory(history));
        } else if (key === "d") {
          event.preventDefault();
          duplicateSelection();
        } else if (key === "a") {
          event.preventDefault();
          setTool("select");
          selectIds(active.shapes.map((shape) => shape.id));
        }
        return;
      }
      if (key === "delete" || key === "backspace") {
        deleteSelection();
        return;
      }
      const entry = event.altKey ? undefined : findToolByShortcut(key);
      if (entry) {
        changeTool(entry.tool);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const changeView = useCallback(
    (update: (current: DrawingView) => DrawingView) => {
      setViews((current) => ({
        ...current,
        [active.id]: update(current[active.id] ?? INITIAL_VIEW),
      }));
    },
    [active.id],
  );

  function commit(next: DrawingState) {
    setState(next);
    saveDrawingState(next);
  }

  function applyHistory(next: DrawingHistory, counter = active.counter) {
    if (next === history) {
      return;
    }
    setHistories((current) => ({ ...current, [active.id]: next }));
    commit(updateDrawingShapes(state, active.id, next.present, counter));
  }

  function addShape(shape: DrawingShape) {
    applyHistory(
      commitHistory(history, [...active.shapes, shape]),
      shape.id,
    );
  }

  function selectIds(ids: number[]) {
    setSelection({ drawingId: active.id, ids });
  }

  function changeTool(next: DrawingTool) {
    setTool(next);
    if (isModeTool(next)) {
      setLastModeTool(next);
    }
    if (isShapeTool(next)) {
      setLastShapeTool(next);
    }
    if (next !== "select") {
      selectIds([]);
    }
  }

  function updateShapes(updated: DrawingShape[]) {
    const replacements = new Map(updated.map((shape) => [shape.id, shape]));
    applyHistory(
      commitHistory(
        history,
        active.shapes.map((shape) => replacements.get(shape.id) ?? shape),
      ),
    );
  }

  function changeColor(next: string) {
    setColor(next);
    if (selectedShapes.length > 0) {
      updateShapes(selectedShapes.map((shape) => ({ ...shape, color: next })));
    }
  }

  function pickCustomColor(next: string) {
    const colors = addCustomColor(customColors, next, DRAW_COLORS);
    setCustomColors(colors);
    saveCustomColors(colors);
    changeColor(next.toLowerCase());
  }

  function changeWidth(next: number) {
    setWidth(next);
    if (selectedShapes.length > 0) {
      updateShapes(
        selectedShapes.map((shape) => ({
          ...shape,
          width: next,
          fontSize: undefined,
        })),
      );
    }
  }

  function deleteSelection() {
    if (selectedShapes.length === 0) {
      return;
    }
    const removed = new Set(selectedIds);
    applyHistory(
      commitHistory(
        history,
        active.shapes.filter((shape) => !removed.has(shape.id)),
      ),
    );
    selectIds([]);
  }

  function duplicateSelection() {
    if (selectedShapes.length === 0) {
      return;
    }
    const bounds = getGeometryBounds(selectedShapes);
    const offset = bounds
      ? clampTranslation(bounds, DUPLICATE_OFFSET, DUPLICATE_OFFSET)
      : { x: DUPLICATE_OFFSET, y: DUPLICATE_OFFSET };
    const copies = translateShapes(selectedShapes, offset.x, offset.y).map((shape, index) => ({ ...shape, id: active.counter + index + 1 }));
    applyHistory(
      commitHistory(history, [...active.shapes, ...copies]),
      active.counter + copies.length,
    );
    selectIds(copies.map((shape) => shape.id));
  }

  function eraseShapes(ids: number[]) {
    const erased = new Set(ids);
    applyHistory(
      commitHistory(
        history,
        active.shapes.filter((shape) => !erased.has(shape.id)),
      ),
    );
  }

  function clearCanvas() {
    applyHistory(commitHistory(history, []));
    setClearOpen(false);
  }

  function startRename(id: number) {
    const drawing = state.drawings.find((entry) => entry.id === id);
    if (!drawing) {
      return;
    }
    setRenamingId(id);
    setRenameDraft(drawing.name);
  }

  function commitRename() {
    if (renamingId === null) {
      return;
    }
    commit(renameDrawing(state, renamingId, renameDraft));
    setRenamingId(null);
  }

  function confirmClose() {
    if (pendingCloseId === null) {
      return;
    }
    commit(closeDrawing(state, pendingCloseId));
    setPendingCloseId(null);
  }

  function exportImage() {
    const canvas = createExportCanvas(active.shapes);
    canvas?.toBlob((blob) => {
      if (!blob) {
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = EXPORT_FILE_NAME;
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  if (!ready) {
    return <div className="min-h-0 flex-1 bg-surface" />;
  }

  return (
    <>
      <TabStrip
        tabs={state.drawings.map((drawing) => ({
          id: drawing.id,
          content: drawing.name,
        }))}
        activeId={active.id}
        onSelect={(id) => commit(selectDrawing(state, id))}
        onAdd={() => commit(addDrawing(state))}
        onClose={setPendingCloseId}
        editingId={renamingId}
        editValue={renameDraft}
        onEditChange={setRenameDraft}
        onEditCommit={commitRename}
        onRename={startRename}
        reorderable
        onReorder={(orderedIds) => commit(reorderDrawings(state, orderedIds))}
      />
      <DrawToolbar
        tool={tool}
        lastModeTool={lastModeTool}
        lastShapeTool={lastShapeTool}
        color={color}
        customColors={customColors}
        width={width}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        hasShapes={active.shapes.length > 0}
        onToolChange={changeTool}
        onColorChange={changeColor}
        onCustomColor={pickCustomColor}
        onWidthChange={changeWidth}
        onUndo={() => applyHistory(undoHistory(history))}
        onRedo={() => applyHistory(redoHistory(history))}
        onExport={exportImage}
        onClear={() => setClearOpen(true)}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />
      <DrawCanvas
        shapes={active.shapes}
        selectedIds={selectedIds}
        view={view}
        tool={tool}
        color={color}
        width={width}
        nextId={active.counter + 1}
        onAddShape={addShape}
        onUpdateShapes={updateShapes}
        onEraseShapes={eraseShapes}
        onSelectionChange={selectIds}
        onSelectTool={() => changeTool("select")}
        onDuplicateSelection={duplicateSelection}
        onDeleteSelection={deleteSelection}
        onViewChange={changeView}
      />
      {shortcutsOpen && (
        <ShortcutsModal onClose={() => setShortcutsOpen(false)} />
      )}
      {clearOpen && (
        <ConfirmDialog
          message="Clear the whole canvas?"
          confirmLabel="Clear"
          cancelLabel="Cancel"
          danger
          onConfirm={clearCanvas}
          onCancel={() => setClearOpen(false)}
        />
      )}
      {pendingClose && (
        <ConfirmDialog
          message={`Delete "${pendingClose.name}"?`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          danger
          onConfirm={confirmClose}
          onCancel={() => setPendingCloseId(null)}
        />
      )}
    </>
  );
}
