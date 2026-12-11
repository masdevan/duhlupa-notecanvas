import { useEffect, useState } from "react";
import { isTypingTarget } from "./keyboard";
import { ZOOM_STEP, zoomViewAt, type DrawingView } from "../../lib/drawing-view";

type ViewUpdater = (update: (view: DrawingView) => DrawingView) => void;

type CanvasSize = {
  width: number;
  height: number;
};

export function useCanvasKeys(size: CanvasSize, onViewChange: ViewUpdater) {
  const [spaceHeld, setSpaceHeld] = useState(false);

  useEffect(() => {
    const center = { x: size.width / 2, y: size.height / 2 };

    function zoomBy(factor: number) {
      onViewChange((view) => zoomViewAt(view, center, factor));
    }

    function onKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) {
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        setSpaceHeld(true);
        return;
      }
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      if (event.key === "=" || event.key === "+") {
        event.preventDefault();
        zoomBy(ZOOM_STEP);
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        zoomBy(1 / ZOOM_STEP);
      } else if (event.key === "0") {
        event.preventDefault();
        onViewChange((view) => zoomViewAt(view, center, 1 / view.zoom));
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.code === "Space" && !isTypingTarget(event.target)) {
        event.preventDefault();
        setSpaceHeld(false);
      }
    }

    function releaseSpace() {
      setSpaceHeld(false);
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseSpace);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseSpace);
    };
  }, [size, onViewChange]);

  return spaceHeld;
}
