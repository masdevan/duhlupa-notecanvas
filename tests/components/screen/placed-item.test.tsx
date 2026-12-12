import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import PlacedItem from "../../../components/screen/placed-item";

const STAGE = { left: 100, top: 50, width: 1600, height: 900 };

function mockRect(element: Element, rect: { left: number; top: number; width: number; height: number }) {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    ...rect,
    x: rect.left,
    y: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    toJSON: () => ({}),
  });
}

function renderItem(onMove?: (placement: { x: number; y: number }) => void) {
  const { container } = render(
    <div data-testid="stage">
      <PlacedItem
        label="Thing"
        placement={{ x: 0, y: 0 }}
        ratio={0.2}
        onMove={onMove}
      >
        <span>content</span>
      </PlacedItem>
    </div>,
  );
  const stage = screen.getByTestId("stage");
  mockRect(stage, STAGE);
  return { container, stage, item: screen.getByLabelText("Thing") };
}

describe("PlacedItem", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sizes the item as a square from the stage height", () => {
    const { item } = renderItem();
    expect(item.style.height).toBe("20%");
    expect(item.style.aspectRatio).toMatch(/^1( \/ 1)?$/);
  });

  it("keeps the same margin on every side when pinned to a corner", () => {
    const { item } = renderItem();
    expect(parseFloat(item.style.top)).toBeCloseTo(3, 5);
    expect(parseFloat(item.style.left)).toBeCloseTo(3 * (9 / 16), 5);
  });

  it("spans the whole free area from one corner to the opposite one", () => {
    const { container } = render(
      <PlacedItem label="End" placement={{ x: 1, y: 1 }} ratio={0.2}>
        <span />
      </PlacedItem>,
    );
    const item = container.firstElementChild as HTMLElement;
    expect(parseFloat(item.style.top)).toBeCloseTo(100 - 20 - 3, 5);
    expect(parseFloat(item.style.left)).toBeCloseTo(100 - 20 * (9 / 16) - 3 * (9 / 16), 5);
  });

  it("sizes the item by the short side of a portrait stage", () => {
    const { container } = render(
      <PlacedItem label="Tall" placement={{ x: 0, y: 0 }} ratio={0.2} aspect={9 / 16}>
        <span />
      </PlacedItem>,
    );
    const item = container.firstElementChild as HTMLElement;
    expect(parseFloat(item.style.height)).toBeCloseTo(20 * (9 / 16), 4);
    expect(parseFloat(item.style.top)).toBeCloseTo(3 * (9 / 16), 4);
    expect(parseFloat(item.style.left)).toBeCloseTo(3 * (9 / 16) * (16 / 9), 4);
  });

  it("makes the item square on a portrait stage", () => {
    const { container } = render(
      <PlacedItem label="Tall" placement={{ x: 1, y: 1 }} ratio={0.2} aspect={9 / 16}>
        <span />
      </PlacedItem>,
    );
    const item = container.firstElementChild as HTMLElement;
    const heightPercent = parseFloat(item.style.height);
    const leftPercent = parseFloat(item.style.left);
    const widthPercent = heightPercent * (9 / 16);
    expect(leftPercent + widthPercent).toBeLessThan(100);
    expect(item.style.aspectRatio).toMatch(/^1( \/ 1)?$/);
  });

  it("does nothing on pointer input without a move handler", () => {
    const { item } = renderItem();
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 200, clientY: 100 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 900, clientY: 500 });
    expect(item).not.toHaveAttribute("tabindex");
  });

  it("reports a placement while dragging across the stage", () => {
    const onMove = vi.fn();
    const { item } = renderItem(onMove);
    mockRect(item, { left: 100, top: 50, width: 180, height: 180 });
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 190, clientY: 140 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 900, clientY: 500 });
    expect(onMove).toHaveBeenCalledTimes(1);
    const placement = onMove.mock.calls[0][0];
    expect(placement.x).toBeGreaterThan(0.3);
    expect(placement.x).toBeLessThan(0.6);
    expect(placement.y).toBeGreaterThan(0.3);
    expect(placement.y).toBeLessThan(0.7);
  });

  it("keeps the grab point under the pointer", () => {
    const onMove = vi.fn();
    const { item } = renderItem(onMove);
    mockRect(item, { left: 100, top: 50, width: 180, height: 180 });
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 100, clientY: 50 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 100, clientY: 50 });
    fireEvent.pointerUp(item, { pointerId: 1 });
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 190, clientY: 140 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 190, clientY: 140 });
    const [grabbedAtCorner] = onMove.mock.calls[0];
    const [grabbedAtCenter] = onMove.mock.calls[1];
    expect(grabbedAtCenter.x).toBeCloseTo(grabbedAtCorner.x, 5);
    expect(grabbedAtCenter.y).toBeCloseTo(grabbedAtCorner.y, 5);
  });

  it("clamps dragging past the edges of the stage", () => {
    const onMove = vi.fn();
    const { item } = renderItem(onMove);
    mockRect(item, { left: 100, top: 50, width: 180, height: 180 });
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 190, clientY: 140 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 9000, clientY: 9000 });
    expect(onMove).toHaveBeenLastCalledWith({ x: 1, y: 1 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: -9000, clientY: -9000 });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0, y: 0 });
  });

  it("stops reporting after the pointer is released", () => {
    const onMove = vi.fn();
    const { item } = renderItem(onMove);
    mockRect(item, { left: 100, top: 50, width: 180, height: 180 });
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 190, clientY: 140 });
    fireEvent.pointerUp(item, { pointerId: 1 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 900, clientY: 500 });
    expect(onMove).not.toHaveBeenCalled();
  });

  it("stops reporting when the pointer is cancelled", () => {
    const onMove = vi.fn();
    const { item } = renderItem(onMove);
    mockRect(item, { left: 100, top: 50, width: 180, height: 180 });
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 190, clientY: 140 });
    fireEvent.pointerCancel(item, { pointerId: 1 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 900, clientY: 500 });
    expect(onMove).not.toHaveBeenCalled();
  });

  it("ignores moves before a drag starts", () => {
    const onMove = vi.fn();
    const { item } = renderItem(onMove);
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 900, clientY: 500 });
    expect(onMove).not.toHaveBeenCalled();
  });

  it("nudges with the arrow keys and stays inside the stage", () => {
    const onMove = vi.fn();
    const { container } = render(
      <PlacedItem label="Key" placement={{ x: 0.5, y: 1 }} ratio={0.2} onMove={onMove}>
        <span />
      </PlacedItem>,
    );
    const item = container.firstElementChild as HTMLElement;
    fireEvent.keyDown(item, { key: "ArrowRight" });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0.54, y: 1 });
    fireEvent.keyDown(item, { key: "ArrowLeft" });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0.46, y: 1 });
    fireEvent.keyDown(item, { key: "ArrowDown" });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0.5, y: 1 });
    fireEvent.keyDown(item, { key: "ArrowUp" });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0.5, y: 0.96 });
  });

  it("ignores other keys and arrow keys without a handler", () => {
    const onMove = vi.fn();
    const { item } = renderItem(onMove);
    fireEvent.keyDown(item, { key: "a" });
    expect(onMove).not.toHaveBeenCalled();
    const { container } = render(
      <PlacedItem label="Still" placement={{ x: 0, y: 0 }} ratio={0.2}>
        <span />
      </PlacedItem>,
    );
    expect(() =>
      fireEvent.keyDown(container.firstElementChild as HTMLElement, { key: "ArrowLeft" }),
    ).not.toThrow();
  });

  it("clamps keyboard nudges at the corners", () => {
    const onMove = vi.fn();
    const { container } = render(
      <PlacedItem label="Edge" placement={{ x: 0, y: 0 }} ratio={0.2} onMove={onMove}>
        <span />
      </PlacedItem>,
    );
    fireEvent.keyDown(container.firstElementChild as HTMLElement, { key: "ArrowLeft" });
    expect(onMove).toHaveBeenLastCalledWith({ x: 0, y: 0 });
  });
});
