import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import SelectField from "../../../components/screen/select-field";

const options = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
] as const;

function renderField(disabled = false) {
  const onChange = vi.fn();
  render(
    <SelectField
      label="Letters"
      value="a"
      options={options}
      disabled={disabled}
      onChange={onChange}
    />,
  );
  return onChange;
}

describe("SelectField", () => {
  it("labels the select and lists every option", () => {
    renderField();
    const select = screen.getByLabelText("Letters");
    expect(select.tagName).toBe("SELECT");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Alpha",
      "Beta",
    ]);
  });

  it("shows the current value", () => {
    renderField();
    expect(screen.getByLabelText("Letters")).toHaveValue("a");
  });

  it("reports the chosen value", () => {
    const onChange = renderField();
    fireEvent.change(screen.getByLabelText("Letters"), { target: { value: "b" } });
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("can be disabled", () => {
    renderField(true);
    expect(screen.getByLabelText("Letters")).toBeDisabled();
  });
});
