import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import FolderList from "../../../components/record/folder-list";
import type { Recording, RecordingFolder } from "../../../lib/types";

const FOLDERS: RecordingFolder[] = [
  { id: 1, name: "Meetings", createdAt: 1 },
  { id: 2, name: "Ideas", createdAt: 2 },
  { id: 3, name: "Empty", createdAt: 3 },
];

function recording(id: number, folderId: number): Recording {
  return {
    id,
    folderId,
    name: `R${id}`,
    createdAt: id,
    durationMs: 1000,
    mimeType: "audio/webm",
    size: 10,
  };
}

const RECORDINGS = [recording(1, 1), recording(2, 1), recording(3, 2)];

function renderList(folders = FOLDERS, downloadBusy = false) {
  const props = {
    folders,
    recordings: RECORDINGS,
    downloadBusy,
    onOpen: vi.fn(),
    onDownload: vi.fn(),
    onDelete: vi.fn(),
    onCreate: vi.fn(),
  };
  render(<FolderList {...props} />);
  return props;
}

describe("FolderList", () => {
  it("shows an empty state with a create button", () => {
    const props = renderList([]);
    expect(screen.getByText("No folders yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New folder" }));
    expect(props.onCreate).toHaveBeenCalledTimes(1);
  });

  it("leaves room under the list for the settings button", () => {
    renderList();
    expect(screen.getByRole("list").parentElement).toHaveClass("pb-16");
  });

  it("lists every folder with its recording count", () => {
    renderList();
    const meetings = screen.getByLabelText("Open folder Meetings");
    expect(within(meetings).getByText("2 recordings")).toBeInTheDocument();
    expect(
      within(screen.getByLabelText("Open folder Ideas")).getByText("1 recording"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByLabelText("Open folder Empty")).getByText("0 recordings"),
    ).toBeInTheDocument();
  });

  it("opens a folder", () => {
    const props = renderList();
    fireEvent.click(screen.getByLabelText("Open folder Ideas"));
    expect(props.onOpen).toHaveBeenCalledWith(2);
  });

  it("asks to delete a folder without opening it", () => {
    const props = renderList();
    fireEvent.click(screen.getByLabelText("Delete folder Meetings"));
    expect(props.onDelete).toHaveBeenCalledWith(1);
    expect(props.onOpen).not.toHaveBeenCalled();
  });

  it("uses finger sized buttons", () => {
    renderList();
    expect(screen.getByLabelText("Delete folder Meetings")).toHaveClass(
      "h-10",
      "w-10",
    );
  });

  it("gives each folder a background and border that stand out from the page", () => {
    renderList();
    const card = screen.getByLabelText("Open folder Meetings").closest("li")!;
    expect(card).toHaveClass("bg-foreground/[0.05]", "border-foreground/15");
    expect(card).not.toHaveClass("bg-raised");
  });

  it("lightens a folder when it is hovered", () => {
    renderList();
    const card = screen.getByLabelText("Open folder Meetings").closest("li")!;
    expect(card).toHaveClass("hover:bg-foreground/[0.08]", "hover:border-accent");
  });

  it("keeps a finger sized create button on touch screens of any width", () => {
    renderList([]);
    const button = screen.getByRole("button", { name: "New folder" });
    expect(button).toHaveClass("h-10", "[@media(pointer:fine)]:h-8");
    expect(button.className).not.toMatch(/(^|\s)md:h-/);
  });

  it("downloads the clicked folder", () => {
    const props = renderList();
    fireEvent.click(screen.getByLabelText("Download folder Ideas"));
    expect(props.onDownload).toHaveBeenCalledWith(2);
  });

  it("cannot download a folder without recordings", () => {
    const props = renderList();
    const button = screen.getByLabelText("Download folder Empty");
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(props.onDownload).not.toHaveBeenCalled();
  });

  it("disables every download while a download is running", () => {
    renderList(FOLDERS, true);
    for (const name of ["Meetings", "Ideas", "Empty"]) {
      expect(screen.getByLabelText(`Download folder ${name}`)).toBeDisabled();
    }
  });

it("counts items with another noun", () => {
    render(
      <FolderList
        folders={FOLDERS}
        recordings={[{ folderId: 1 }, { folderId: 2 }]}
        noun="video"
        onOpen={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(within(screen.getByLabelText("Open folder Meetings")).getByText("1 video")).toBeInTheDocument();
    expect(within(screen.getByLabelText("Open folder Empty")).getByText("0 videos")).toBeInTheDocument();
  });

  it("has no download buttons without a download handler", () => {
    render(
      <FolderList
        folders={FOLDERS}
        recordings={[]}
        onOpen={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText(/Download folder/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Delete folder Meetings")).toBeInTheDocument();
  });

  it("does not show the empty state when folders exist", () => {
    renderList();
    expect(screen.queryByText("No folders yet")).not.toBeInTheDocument();
  });
});
