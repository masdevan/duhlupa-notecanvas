import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ToggleField from "../../../components/screen/toggle-field";

function renderField(checked = false, disabled = false) {
  const onChange = vi.fn();
  render(
    <ToggleField
      caption="Show"
      label="Camera"
      icon={<span />}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
    />,
  );
  return onChange;
}

describe("ToggleField", () => {
  it("shows the caption above the toggle", () => {
    renderField();
    expect(screen.getByText("Show")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Camera" })).toBeInTheDocument();
  });

  it("reports the toggle", () => {
    const onChange = renderField(false);
    fireEvent.click(screen.getByRole("switch", { name: "Camera" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("can be disabled", () => {
    renderField(true, true);
    expect(screen.getByRole("switch", { name: "Camera" })).toBeDisabled();
  });
});
