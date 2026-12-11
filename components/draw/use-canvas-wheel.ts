import { useEffect, type RefObject } from "react";
import { panView, zoomViewAt, type DrawingView } from "../../lib/drawing-view";

const WHEEL_LINE_HEIGHT = 16;
const WHEEL_ZOOM_SENSITIVITY = 0.002;

type ViewUpdater = (update: (view: DrawingView) => DrawingView) => void;

export function useCanvasWheel(
  elementRef: RefObject<HTMLElement | null>,
  onViewChange: ViewUpdater,
) {
  useEffect(() => {
    const element = elementRef.current;
    if (!element) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? WHEEL_LINE_HEIGHT : 1;
      if (event.ctrlKey || event.metaKey) {
        const rect = element.getBoundingClientRect();
        const anchor = {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        };
        const factor = Math.exp(-event.deltaY * unit * WHEEL_ZOOM_SENSITIVITY);
        onViewChange((view) => zoomViewAt(view, anchor, factor));
        return;
      }
      const horizontalOnly = event.shiftKey && event.deltaX === 0;
      const deltaX = (horizontalOnly ? event.deltaY : event.deltaX) * unit;
      const deltaY = (horizontalOnly ? 0 : event.deltaY) * unit;
      onViewChange((view) => panView(view, deltaX, deltaY));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [elementRef, onViewChange]);
}
