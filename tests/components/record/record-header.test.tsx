import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RecordHeader from "../../../components/record/record-header";

function renderHeader(overrides: Partial<Parameters<typeof RecordHeader>[0]> = {}) {
  const props = {
    folderName: null as string | null,
    locked: false,
    downloadDisabled: false,
    onBack: vi.fn(),
    onNewFolder: vi.fn(),
    onDownloadFolder: vi.fn(),
    onDeleteFolder: vi.fn(),
    ...overrides,
  };
  render(<RecordHeader {...props} />);
  return props;
}

describe("RecordHeader", () => {
  it("shows the title and a new folder button on the folder list", () => {
    const props = renderHeader();
    expect(screen.getByText("Recordings")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New folder" }));
    expect(props.onNewFolder).toHaveBeenCalledTimes(1);
  });

  it("does not show folder actions on the folder list", () => {
    renderHeader();
    expect(screen.queryByLabelText("Back to folders")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Delete folder")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Download folder")).not.toBeInTheDocument();
  });

  it("downloads the folder from inside it", () => {
    const props = renderHeader({ folderName: "Meetings" });
    fireEvent.click(screen.getByLabelText("Download folder"));
    expect(props.onDownloadFolder).toHaveBeenCalledTimes(1);
  });

  it("disables the download when told to", () => {
    const props = renderHeader({ folderName: "Meetings", downloadDisabled: true });
    const button = screen.getByLabelText("Download folder");
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(props.onDownloadFolder).not.toHaveBeenCalled();
  });

  it("still allows downloading while recording is locked", () => {
    renderHeader({ folderName: "Meetings", locked: true });
    expect(screen.getByLabelText("Download folder")).toBeEnabled();
  });

  it("shows the folder name with back and delete inside a folder", () => {
    const props = renderHeader({ folderName: "Meetings" });
    expect(screen.getByText("Meetings")).toBeInTheDocument();
    expect(screen.queryByText("Recordings")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Back to folders"));
    fireEvent.click(screen.getByLabelText("Delete folder"));
    expect(props.onBack).toHaveBeenCalledTimes(1);
    expect(props.onDeleteFolder).toHaveBeenCalledTimes(1);
  });

  it("does not offer a new folder button inside a folder", () => {
    renderHeader({ folderName: "Meetings" });
    expect(
      screen.queryByRole("button", { name: "New folder" }),
    ).not.toBeInTheDocument();
  });

  it("locks back and delete while busy", () => {
    const props = renderHeader({ folderName: "Meetings", locked: true });
    expect(screen.getByLabelText("Back to folders")).toBeDisabled();
    expect(screen.getByLabelText("Delete folder")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Back to folders"));
    expect(props.onBack).not.toHaveBeenCalled();
  });

  it("keeps finger sized buttons on touch screens of any width", () => {
    renderHeader({ folderName: "Meetings" });
    for (const label of ["Back to folders", "Download folder", "Delete folder"]) {
      const button = screen.getByLabelText(label);
      expect(button).toHaveClass("h-10", "w-10");
      expect(button.className).not.toMatch(/(^|\s)md:h-/);
      expect(button).toHaveClass("[@media(pointer:fine)]:h-8", "[@media(pointer:fine)]:w-8");
    }
  });

  it("keeps a finger sized new folder button on touch screens of any width", () => {
    renderHeader();
    const button = screen.getByRole("button", { name: "New folder" });
    expect(button).toHaveClass("h-10", "[@media(pointer:fine)]:h-6");
    expect(button.className).not.toMatch(/(^|\s)md:h-/);
  });

  it("only becomes compact for a precise pointer", () => {
    const { container } = render(
      <RecordHeader
        folderName={null}
        locked={false}
        downloadDisabled={false}
        onBack={vi.fn()}
        onNewFolder={vi.fn()}
        onDownloadFolder={vi.fn()}
        onDeleteFolder={vi.fn()}
      />,
    );
    expect(container.firstElementChild).toHaveClass("h-11", "[@media(pointer:fine)]:h-10");
  });

  it("leaves room for the mobile menu button", () => {
    const { container } = render(
      <RecordHeader
        folderName={null}
        locked={false}
        downloadDisabled={false}
        onBack={vi.fn()}
        onNewFolder={vi.fn()}
        onDownloadFolder={vi.fn()}
        onDeleteFolder={vi.fn()}
      />,
    );
    expect(container.firstElementChild).toHaveClass("pl-10");
  });
});
