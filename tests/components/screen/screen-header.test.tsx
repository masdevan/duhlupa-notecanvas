import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ScreenHeader from "../../../components/screen/screen-header";

function renderHeader(overrides: Partial<Parameters<typeof ScreenHeader>[0]> = {}) {
  const props = {
    folderName: null as string | null,
    creating: false,
    locked: false,
    onBack: vi.fn(),
    onNewFolder: vi.fn(),
    onCreate: vi.fn(),
    ...overrides,
  };
  const view = render(<ScreenHeader {...props} />);
  return { ...props, view };
}

describe("ScreenHeader", () => {
  it("shows the list title and a new folder button", () => {
    const props = renderHeader();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Videos");
    expect(screen.queryByLabelText("Back to folders")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New recording" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New folder" }));
    expect(props.onNewFolder).toHaveBeenCalledTimes(1);
  });

  it("shows the folder name with back and new recording buttons", () => {
    const props = renderHeader({ folderName: "Work" });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Work");
    expect(screen.queryByRole("button", { name: "New folder" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New recording" }));
    expect(props.onCreate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText("Back to folders"));
    expect(props.onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText("Delete folder")).not.toBeInTheDocument();
  });

  it("shows the create title and a back button while creating", () => {
    const props = renderHeader({ folderName: "Work", creating: true });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("New recording");
    expect(screen.queryByRole("button", { name: "New recording" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Back to videos"));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });

  it("keeps the bar and buttons compact on every screen", () => {
    const { view } = renderHeader();
    expect(view.container.firstElementChild).toHaveClass("h-9");
    expect(screen.getByRole("button", { name: "New folder" })).toHaveClass("h-6", "px-2");
    view.unmount();
    renderHeader({ folderName: "Work" });
    expect(screen.getByRole("button", { name: "New recording" })).toHaveClass("h-6", "px-2");
  });

  it("keeps the back button compact", () => {
    renderHeader({ folderName: "Work", creating: true });
    expect(screen.getByLabelText("Back to videos")).toHaveClass("h-7", "w-7");
  });

  it("disables back while locked", () => {
    const props = renderHeader({ folderName: "Work", locked: true });
    expect(screen.getByLabelText("Back to folders")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Back to folders"));
    expect(props.onBack).not.toHaveBeenCalled();
  });

  it("disables back while locked during creation", () => {
    const props = renderHeader({ folderName: "Work", creating: true, locked: true });
    expect(screen.getByLabelText("Back to videos")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Back to videos"));
    expect(props.onBack).not.toHaveBeenCalled();
  });
});
