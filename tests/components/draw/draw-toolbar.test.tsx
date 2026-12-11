import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DrawToolbar from "../../../components/draw/draw-toolbar";

function renderToolbar(overrides: Partial<Parameters<typeof DrawToolbar>[0]> = {}) {
  const props = {
    tool: "pen" as const,
    lastModeTool: "select" as const,
    lastShapeTool: "pen" as const,
    color: "#f5f5f5",
    customColors: [] as string[],
    width: 4,
    canUndo: true,
    canRedo: true,
    hasShapes: true,
    onToolChange: vi.fn(),
    onColorChange: vi.fn(),
    onCustomColor: vi.fn(),
    onWidthChange: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onExport: vi.fn(),
    onClear: vi.fn(),
    onShowShortcuts: vi.fn(),
    ...overrides,
  };
  render(<DrawToolbar {...props} />);
  return props;
}

describe("DrawToolbar", () => {
  it("keeps the menus closed until a trigger is clicked", () => {
    renderToolbar();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Shapes"));
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("offers select, hand and eraser in their own tools menu", () => {
    renderToolbar();
    fireEvent.click(screen.getByLabelText("Tools"));
    const names = screen
      .getAllByRole("menuitemradio")
      .map((item) => item.textContent);
    expect(names).toHaveLength(3);
    for (const name of ["Select", "Hand", "Eraser"]) {
      expect(
        screen.getByRole("menuitemradio", { name: new RegExp(`^${name}`) }),
      ).toBeInTheDocument();
    }
  });

  it("marks the active mode tool as checked", () => {
    renderToolbar({ tool: "hand" });
    fireEvent.click(screen.getByLabelText("Tools"));
    expect(
      screen.getByRole("menuitemradio", { name: /^Hand/ }),
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("menuitemradio", { name: /^Select/ }),
    ).toHaveAttribute("aria-checked", "false");
  });

  it("changes to a mode tool and closes the menu", () => {
    const props = renderToolbar();
    fireEvent.click(screen.getByLabelText("Tools"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /^Eraser/ }));
    expect(props.onToolChange).toHaveBeenCalledWith("eraser");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("shows the keyboard shortcut next to each mode tool", () => {
    renderToolbar();
    fireEvent.click(screen.getByLabelText("Tools"));
    expect(
      screen.getByRole("menuitemradio", { name: /^Eraser/ }),
    ).toHaveTextContent("e");
  });

  it("highlights the tools button only while a mode tool is active", () => {
    renderToolbar({ tool: "hand" });
    expect(screen.getByLabelText("Tools")).toHaveAttribute("data-active", "true");
    expect(screen.getByLabelText("Shapes")).toHaveAttribute("data-active", "false");
  });

  it("does not highlight the tools button for a shape tool", () => {
    renderToolbar({ tool: "rectangle", lastModeTool: "eraser" });
    expect(screen.getByLabelText("Tools")).toHaveAttribute("data-active", "false");
    expect(screen.getByLabelText("Shapes")).toHaveAttribute("data-active", "true");
  });

  it("no longer shows the mode tools as separate buttons", () => {
    renderToolbar();
    for (const name of ["Select", "Hand", "Eraser"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("keeps the mode tools out of the shapes menu", () => {
    renderToolbar();
    fireEvent.click(screen.getByLabelText("Shapes"));
    for (const name of ["Select", "Hand", "Eraser"]) {
      expect(
        screen.queryByRole("menuitemradio", { name: new RegExp(`^${name}`) }),
      ).not.toBeInTheDocument();
    }
  });

  it("offers every shape tool in the shapes menu", () => {
    renderToolbar();
    fireEvent.click(screen.getByLabelText("Shapes"));
    for (const name of [
      "Pen",
      "Line",
      "Arrow",
      "Rectangle",
      "Diamond",
      "Ellipse",
      "Circle",
      "Triangle",
      "Text",
    ]) {
      expect(
        screen.getByRole("menuitemradio", { name: new RegExp(`^${name}`) }),
      ).toBeInTheDocument();
    }
  });

  it("highlights the shapes button only while a shape tool is active", () => {
    renderToolbar({ tool: "ellipse" });
    expect(screen.getByLabelText("Shapes")).toHaveAttribute("data-active", "true");
  });

  it("does not highlight the shapes button for a mode tool", () => {
    renderToolbar({ tool: "select", lastShapeTool: "rectangle" });
    expect(screen.getByLabelText("Shapes")).toHaveAttribute("data-active", "false");
  });

  it("marks the active shape as checked", () => {
    renderToolbar({ tool: "ellipse" });
    fireEvent.click(screen.getByLabelText("Shapes"));
    expect(
      screen.getByRole("menuitemradio", { name: /^Ellipse/ }),
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("menuitemradio", { name: /^Pen/ }),
    ).toHaveAttribute("aria-checked", "false");
  });

  it("changes the shape tool and closes the menu", () => {
    const props = renderToolbar();
    fireEvent.click(screen.getByLabelText("Shapes"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /^Rectangle/ }));
    expect(props.onToolChange).toHaveBeenCalledWith("rectangle");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("shows the keyboard shortcut next to each shape", () => {
    renderToolbar();
    fireEvent.click(screen.getByLabelText("Shapes"));
    expect(
      screen.getByRole("menuitemradio", { name: /^Rectangle/ }),
    ).toHaveTextContent("r");
  });

  it("changes the color to a preset", () => {
    const props = renderToolbar();
    fireEvent.click(screen.getByLabelText("Color"));
    fireEvent.click(screen.getByLabelText("Color #f87171"));
    expect(props.onColorChange).toHaveBeenCalledWith("#f87171");
  });

  it("lists the saved custom colors after the presets", () => {
    renderToolbar({ customColors: ["#123456", "#abcdef"] });
    fireEvent.click(screen.getByLabelText("Color"));
    expect(screen.getByLabelText("Color #123456")).toBeInTheDocument();
    expect(screen.getByLabelText("Color #abcdef")).toBeInTheDocument();
  });

  it("picks a saved custom color", () => {
    const props = renderToolbar({ customColors: ["#123456"] });
    fireEvent.click(screen.getByLabelText("Color"));
    fireEvent.click(screen.getByLabelText("Color #123456"));
    expect(props.onColorChange).toHaveBeenCalledWith("#123456");
  });

  it("marks the current color as checked even when it is custom", () => {
    renderToolbar({ color: "#123456", customColors: ["#123456"] });
    fireEvent.click(screen.getByLabelText("Color"));
    expect(screen.getByLabelText("Color #123456")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByLabelText("Color #f87171")).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("offers a custom color picker and closes the menu after picking", () => {
    const props = renderToolbar();
    fireEvent.click(screen.getByLabelText("Color"));
    fireEvent.change(screen.getByLabelText("Custom color", { selector: "input" }), {
      target: { value: "#336699" },
    });
    expect(props.onCustomColor).toHaveBeenCalledWith("#336699");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("changes the stroke width", () => {
    const props = renderToolbar();
    fireEvent.click(screen.getByLabelText("Stroke"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Thick" }));
    expect(props.onWidthChange).toHaveBeenCalledWith(8);
  });

  it("runs undo and redo", () => {
    const props = renderToolbar();
    fireEvent.click(screen.getByLabelText("Undo"));
    fireEvent.click(screen.getByLabelText("Redo"));
    expect(props.onUndo).toHaveBeenCalled();
    expect(props.onRedo).toHaveBeenCalled();
  });

  it("runs export and clear from the more menu", () => {
    const props = renderToolbar();
    fireEvent.click(screen.getByLabelText("More"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Export PNG" }));
    expect(props.onExport).toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("More"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Clear canvas" }));
    expect(props.onClear).toHaveBeenCalled();
  });

  it("keeps the selection actions out of the more menu", () => {
    renderToolbar();
    fireEvent.click(screen.getByLabelText("More"));
    expect(
      screen.queryByRole("menuitem", { name: "Duplicate selection" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Delete selection" }),
    ).not.toBeInTheDocument();
  });

  it("opens the shortcuts from the more menu", () => {
    const props = renderToolbar();
    fireEvent.click(screen.getByLabelText("More"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Shortcuts" }));
    expect(props.onShowShortcuts).toHaveBeenCalled();
  });

  it("closes an open menu with Escape or by clicking outside", () => {
    renderToolbar();
    fireEvent.click(screen.getByLabelText("Shapes"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Shapes"));
    fireEvent.click(document.querySelector(".fixed.inset-0")!);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("disables actions that have nothing to do", () => {
    renderToolbar({ canUndo: false, canRedo: false, hasShapes: false });
    expect(screen.getByLabelText("Undo")).toBeDisabled();
    expect(screen.getByLabelText("Redo")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("More"));
    expect(screen.getByRole("menuitem", { name: "Export PNG" })).toBeDisabled();
    expect(
      screen.getByRole("menuitem", { name: "Clear canvas" }),
    ).toBeDisabled();
  });
});
