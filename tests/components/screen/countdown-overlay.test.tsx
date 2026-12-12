import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CountdownOverlay from "../../../components/screen/countdown-overlay";

describe("CountdownOverlay", () => {
  it("shows the seconds left", () => {
    render(<CountdownOverlay value={7} onCancel={vi.fn()} />);
    expect(screen.getByRole("status", { name: "Countdown" })).toHaveTextContent("7");
  });

  it("lets the user cancel", () => {
    const onCancel = vi.fn();
    render(<CountdownOverlay value={3} onCancel={onCancel} />);
    fireEvent.click(screen.getByLabelText("Cancel countdown"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
