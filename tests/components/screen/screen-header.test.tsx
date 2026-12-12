import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ScreenHeader from "../../../components/screen/screen-header";

function renderHeader(overrides: Partial<Parameters<typeof ScreenHeader>[0]> = {}) {
  const props = {
    creating: false,
    locked: false,
    onCreate: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  };
  render(<ScreenHeader {...props} />);
  return props;
}

describe("ScreenHeader", () => {
  it("shows the list title and a create button", () => {
    const props = renderHeader();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Videos");
    expect(screen.queryByLabelText("Back to videos")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New recording" }));
    expect(props.onCreate).toHaveBeenCalledTimes(1);
  });

  it("shows the create title and a back button", () => {
    const props = renderHeader({ creating: true });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("New recording");
    expect(screen.queryByRole("button", { name: "New recording" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Back to videos"));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });

  it("keeps the bar and buttons compact on every screen", () => {
    const { container } = render(<ScreenHeader creating={false} locked={false} onCreate={vi.fn()} onBack={vi.fn()} />);
    expect(container.firstElementChild).toHaveClass("h-9");
    expect(screen.getByRole("button", { name: "New recording" })).toHaveClass("h-6", "px-2");
  });

  it("keeps the back button compact", () => {
    renderHeader({ creating: true });
    expect(screen.getByLabelText("Back to videos")).toHaveClass("h-7", "w-7");
  });

  it("disables back while locked", () => {
    const props = renderHeader({ creating: true, locked: true });
    expect(screen.getByLabelText("Back to videos")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Back to videos"));
    expect(props.onBack).not.toHaveBeenCalled();
  });
});
