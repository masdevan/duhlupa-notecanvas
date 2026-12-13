import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import BoardList from "../../../components/kanban/board-list";
import BoardToolbar from "../../../components/kanban/board-toolbar";
import ChecklistEditor from "../../../components/kanban/checklist-editor";
import ColumnMenu from "../../../components/kanban/column-menu";
import EditableTitle from "../../../components/kanban/editable-title";
import InlineComposer from "../../../components/kanban/inline-composer";
import KanbanHeader from "../../../components/kanban/kanban-header";
import ColorPicker from "../../../components/kanban/color-picker";
import NameModal from "../../../components/kanban/name-modal";
import { addBoard, addCard, createKanbanState } from "../../../lib/kanban";

describe("NameModal", () => {
  it("submits the trimmed name with the button and with Enter", () => {
    const onSubmit = vi.fn();
    render(
      <NameModal
        title="New board"
        placeholder="Board name..."
        confirmLabel="Create"
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );
    const input = screen.getByPlaceholderText("Board name...");
    fireEvent.change(input, { target: { value: "  Plan  " } });
    fireEvent.click(screen.getByText("Create"));
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenNthCalledWith(1, "Plan");
    expect(onSubmit).toHaveBeenNthCalledWith(2, "Plan");
  });

  it("starts with the given value and cancels from the backdrop or the button", () => {
    const onCancel = vi.fn();
    render(
      <NameModal
        title="Rename board"
        placeholder="Board name..."
        confirmLabel="Save"
        initialValue="Old"
        onSubmit={vi.fn()}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByDisplayValue("Old")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Cancel"));
    fireEvent.click(screen.getByRole("dialog").parentElement as HTMLElement);
    fireEvent.click(screen.getByRole("dialog"));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});

describe("KanbanHeader", () => {
  it("offers a new board on the boards page", () => {
    const onNewBoard = vi.fn();
    render(
      <KanbanHeader
        boardName={null}
        onBack={vi.fn()}
        onNewBoard={onNewBoard}
        onRenameBoard={vi.fn()}
        onDeleteBoard={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText("New board"));
    expect(onNewBoard).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText("Back to boards")).not.toBeInTheDocument();
  });

  it("shows the board with back, rename and delete", () => {
    const handlers = {
      onBack: vi.fn(),
      onNewBoard: vi.fn(),
      onRenameBoard: vi.fn(),
      onDeleteBoard: vi.fn(),
    };
    render(<KanbanHeader boardName="Work" {...handlers} />);
    expect(screen.getByText("Work")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Back to boards"));
    fireEvent.click(screen.getByLabelText("Rename board"));
    fireEvent.click(screen.getByLabelText("Delete board"));
    expect(handlers.onBack).toHaveBeenCalledTimes(1);
    expect(handlers.onRenameBoard).toHaveBeenCalledTimes(1);
    expect(handlers.onDeleteBoard).toHaveBeenCalledTimes(1);
  });
});

describe("BoardList", () => {
  it("has a delete button for every board that does not open it", () => {
    let state = addBoard(createKanbanState(), "Work", 1);
    state = addBoard(state, "Home", 2);
    const onOpen = vi.fn();
    const onDelete = vi.fn();
    render(<BoardList boards={state.boards} onOpen={onOpen} onCreate={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText("Delete board Home"));
    expect(onDelete).toHaveBeenCalledWith(2);
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Delete board Work")).toBeInTheDocument();
  });

  it("shows an empty state with a way to create a board", () => {
    const onCreate = vi.fn();
    render(<BoardList boards={[]} onOpen={vi.fn()} onCreate={onCreate} onDelete={vi.fn()} />);
    expect(screen.getByText("No boards yet")).toBeInTheDocument();
    fireEvent.click(screen.getByText("New board"));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("lists boards with their list and card counts and opens one", () => {
    let state = addBoard(createKanbanState(), "Work", 1);
    state = addCard(state, 1, 1, "A", 1);
    state = addCard(state, 1, 2, "B", 1);
    state = addBoard(state, "Home", 2);
    const onOpen = vi.fn();
    render(
      <BoardList boards={state.boards} onOpen={onOpen} onCreate={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.getByText("3 lists · 2 cards")).toBeInTheDocument();
    expect(screen.getByText("3 lists · 0 cards")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Open board Home"));
    expect(onOpen).toHaveBeenCalledWith(2);
  });

  it("says 1 card in the singular", () => {
    const state = addCard(addBoard(createKanbanState(), "Solo", 1), 1, 1, "A", 1);
    render(<BoardList boards={state.boards} onOpen={vi.fn()} onCreate={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText("3 lists · 1 card")).toBeInTheDocument();
  });
});

describe("BoardToolbar", () => {
  it("searches and clears", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <BoardToolbar filter={{ query: "" }} onChange={onChange} />,
    );
    expect(screen.queryByLabelText("Clear filters")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search cards"), { target: { value: "bug" } });
    expect(onChange).toHaveBeenCalledWith({ query: "bug" });
    rerender(<BoardToolbar filter={{ query: "bug" }} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("Clear filters"));
    expect(onChange).toHaveBeenLastCalledWith({ query: "" });
  });

});

describe("InlineComposer", () => {
  it("adds trimmed text with Enter and stays open for the next one", () => {
    const onSubmit = vi.fn();
    render(
      <InlineComposer placeholder="Title..." submitLabel="Add" onSubmit={onSubmit} onCancel={vi.fn()} />,
    );
    const input = screen.getByPlaceholderText("Title...");
    fireEvent.change(input, { target: { value: "  First " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith("First");
    expect(input).toHaveValue("");
  });

  it("ignores blank text", () => {
    const onSubmit = vi.fn();
    render(
      <InlineComposer placeholder="Title..." submitLabel="Add" onSubmit={onSubmit} onCancel={vi.fn()} />,
    );
    fireEvent.change(screen.getByPlaceholderText("Title..."), { target: { value: "   " } });
    fireEvent.click(screen.getByText("Add"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("cancels with Escape and with the close button", () => {
    const onCancel = vi.fn();
    render(
      <InlineComposer placeholder="Title..." submitLabel="Add" onSubmit={vi.fn()} onCancel={onCancel} />,
    );
    fireEvent.keyDown(screen.getByPlaceholderText("Title..."), { key: "Escape" });
    fireEvent.click(screen.getByLabelText("Cancel"));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("keeps a new line with Shift+Enter in a multiline field", () => {
    const onSubmit = vi.fn();
    render(
      <InlineComposer
        multiline
        placeholder="Title..."
        submitLabel="Add"
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );
    const field = screen.getByPlaceholderText("Title...");
    expect(field.tagName).toBe("TEXTAREA");
    fireEvent.change(field, { target: { value: "x" } });
    fireEvent.keyDown(field, { key: "Enter", shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith("x");
  });
});

describe("EditableTitle", () => {
  it("renames on Enter and on blur", () => {
    const onCommit = vi.fn();
    render(<EditableTitle value="Doing" label="Rename" onCommit={onCommit} />);
    fireEvent.click(screen.getByLabelText("Rename"));
    fireEvent.change(screen.getByLabelText("Rename"), { target: { value: "Active" } });
    fireEvent.keyDown(screen.getByLabelText("Rename"), { key: "Enter" });
    expect(onCommit).toHaveBeenCalledWith("Active");
    expect(screen.getByLabelText("Rename").tagName).toBe("BUTTON");
    fireEvent.click(screen.getByLabelText("Rename"));
    fireEvent.change(screen.getByLabelText("Rename"), { target: { value: "Later" } });
    fireEvent.blur(screen.getByLabelText("Rename"));
    expect(onCommit).toHaveBeenLastCalledWith("Later");
  });

  it("does nothing for an unchanged or empty name or after Escape", () => {
    const onCommit = vi.fn();
    render(<EditableTitle value="Doing" label="Rename" onCommit={onCommit} />);
    fireEvent.click(screen.getByLabelText("Rename"));
    fireEvent.keyDown(screen.getByLabelText("Rename"), { key: "Enter" });
    fireEvent.click(screen.getByLabelText("Rename"));
    fireEvent.change(screen.getByLabelText("Rename"), { target: { value: "   " } });
    fireEvent.blur(screen.getByLabelText("Rename"));
    fireEvent.click(screen.getByLabelText("Rename"));
    fireEvent.change(screen.getByLabelText("Rename"), { target: { value: "Other" } });
    fireEvent.keyDown(screen.getByLabelText("Rename"), { key: "Escape" });
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Rename")).toHaveTextContent("Doing");
  });
});

describe("ColumnMenu", () => {
  function renderMenu(patch: Partial<Parameters<typeof ColumnMenu>[0]> = {}) {
    const props = {
      name: "Doing",
      canMoveLeft: true,
      canMoveRight: true,
      color: null,
      onMove: vi.fn(),
      onColor: vi.fn(),
      onClear: vi.fn(),
      onDelete: vi.fn(),
      ...patch,
    };
    render(<ColumnMenu {...props} />);
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    return props;
  }

  it("moves, clears and deletes, closing after each choice", () => {
    const props = renderMenu();
    fireEvent.click(screen.getByText("Move left"));
    expect(props.onMove).toHaveBeenCalledWith(-1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    fireEvent.click(screen.getByText("Move right"));
    expect(props.onMove).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    fireEvent.click(screen.getByText("Clear cards"));
    expect(props.onClear).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText("List actions Doing"));
    fireEvent.click(screen.getByText("Delete list"));
    expect(props.onDelete).toHaveBeenCalledTimes(1);
  });

  it("sets the card color of the list and stays open", () => {
    const props = renderMenu({ color: "#a4414b" });
    expect(screen.getByLabelText("Color Red")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByLabelText("Color Green"));
    expect(props.onColor).toHaveBeenLastCalledWith("#3a8a5f");
    fireEvent.change(screen.getByLabelText("Custom color"), { target: { value: "#102030" } });
    expect(props.onColor).toHaveBeenLastCalledWith("#102030");
    fireEvent.click(screen.getByLabelText("No color"));
    expect(props.onColor).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("disables moves past the ends", () => {
    renderMenu({ canMoveLeft: false, canMoveRight: false });
    expect(screen.getByText("Move left")).toBeDisabled();
    expect(screen.getByText("Move right")).toBeDisabled();
  });

  it("closes when clicking away", () => {
    renderMenu();
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menu").previousElementSibling as HTMLElement);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("ColorPicker", () => {
  it("marks the chosen preset and reports a pick", () => {
    const onChange = vi.fn();
    render(<ColorPicker value="#a4414b" onChange={onChange} />);
    expect(screen.getByLabelText("Color Red")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Color Blue")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByLabelText("No color")).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByLabelText("Color Blue"));
    expect(onChange).toHaveBeenCalledWith("#3b77a8");
  });

  it("starts from no color and clears it", () => {
    const onChange = vi.fn();
    render(<ColorPicker value={null} onChange={onChange} />);
    expect(screen.getByLabelText("No color")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByLabelText("No color"));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("shows a custom color as chosen and lets a new one be typed in", () => {
    const onChange = vi.fn();
    render(<ColorPicker value="#102030" onChange={onChange} />);
    expect(screen.getByLabelText("Custom color")).toHaveValue("#102030");
    fireEvent.change(screen.getByLabelText("Custom color"), { target: { value: "#ffee00" } });
    expect(onChange).toHaveBeenCalledWith("#ffee00");
  });

  it("uses dark text on a light custom color", () => {
    const { container } = render(<ColorPicker value="#ffee00" onChange={vi.fn()} />);
    expect(container.querySelector(".text-black")).not.toBeNull();
  });
});

describe("ChecklistEditor", () => {
  const items = [
    { id: 1, text: "One", done: true },
    { id: 2, text: "Two", done: false },
  ];

  it("shows the progress", () => {
    render(<ChecklistEditor checklist={items} onChange={vi.fn()} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("shows no progress without items", () => {
    render(<ChecklistEditor checklist={[]} onChange={vi.fn()} />);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("toggles and removes an item", () => {
    const onChange = vi.fn();
    render(<ChecklistEditor checklist={items} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("Toggle Two"));
    expect(onChange).toHaveBeenLastCalledWith([items[0], { ...items[1], done: true }]);
    fireEvent.click(screen.getByLabelText("Remove One"));
    expect(onChange).toHaveBeenLastCalledWith([items[1]]);
  });

  it("adds an item with Enter or the button and ignores blank text", () => {
    const onChange = vi.fn();
    render(<ChecklistEditor checklist={items} onChange={onChange} />);
    const input = screen.getByLabelText("New checklist item");
    fireEvent.change(input, { target: { value: "Three" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith([...items, { id: 3, text: "Three", done: false }]);
    expect(input).toHaveValue("");
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.click(screen.getByText("Add"));
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.change(input, { target: { value: "Four" } });
    fireEvent.click(screen.getByText("Add"));
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
