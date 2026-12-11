import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DrawZoomControls from "../../../components/draw/draw-zoom-controls";
import { MAX_ZOOM } from "../../../lib/drawing-view";

function renderControls(zoom: number, minZoom = 0.1) {
  const props = { onZoomIn: vi.fn(), onZoomOut: vi.fn(), onReset: vi.fn() };
  render(<DrawZoomControls zoom={zoom} minZoom={minZoom} {...props} />);
  return props;
}

describe("DrawZoomControls", () => {
  it("shows the zoom as a percentage", () => {
    renderControls(1.5);
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("150%");
  });

  it("zooms in, out and resets", () => {
    const props = renderControls(1);
    fireEvent.click(screen.getByLabelText("Zoom in"));
    fireEvent.click(screen.getByLabelText("Zoom out"));
    fireEvent.click(screen.getByLabelText("Reset zoom"));
    expect(props.onZoomIn).toHaveBeenCalled();
    expect(props.onZoomOut).toHaveBeenCalled();
    expect(props.onReset).toHaveBeenCalled();
  });

  it("disables zooming past the limits", () => {
    renderControls(MAX_ZOOM);
    expect(screen.getByLabelText("Zoom in")).toBeDisabled();
    expect(screen.getByLabelText("Zoom out")).toBeEnabled();
  });

  it("disables zooming out at the minimum", () => {
    renderControls(0.1, 0.1);
    expect(screen.getByLabelText("Zoom out")).toBeDisabled();
  });

  it("follows a minimum zoom that depends on the screen", () => {
    renderControls(0.3, 0.3);
    expect(screen.getByLabelText("Zoom out")).toBeDisabled();
  });

  it("keeps zooming out possible above the minimum", () => {
    renderControls(0.5, 0.3);
    expect(screen.getByLabelText("Zoom out")).toBeEnabled();
  });
});
