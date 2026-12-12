import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ToggleRow from "../../../components/screen/toggle-row";

function renderRow(overrides: Partial<Parameters<typeof ToggleRow>[0]> = {}) {
  const onChange = vi.fn();
  render(
    <ToggleRow
      label="Microphone"
      icon={<svg data-testid="row-icon" />}
      checked={false}
      onChange={onChange}
      {...overrides}
    />,
  );
  return onChange;
}

describe("ToggleRow", () => {
  it("is a switch that reflects its state", () => {
    renderRow({ checked: true });
    expect(screen.getByRole("switch", { name: "Microphone" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("shows the label and the icon", () => {
    renderRow();
    expect(screen.getByText("Microphone")).toBeInTheDocument();
    expect(screen.getByTestId("row-icon")).toBeInTheDocument();
  });

  it("turns on when clicked while off", () => {
    const onChange = renderRow({ checked: false });
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("turns off when clicked while on", () => {
    const onChange = renderRow({ checked: true });
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it("does not react when disabled", () => {
    const onChange = renderRow({ disabled: true });
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).not.toHaveBeenCalled();
  });
});
