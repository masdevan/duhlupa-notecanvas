import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useHistoryId } from "../../components/use-history-id";
import { readHistoryId, writeViewId } from "../../lib/view-state";

function Harness({ persist = false }: { persist?: boolean }) {
  const { id, setId, restore } = useHistoryId("folder", persist);
  return (
    <div>
      <span data-testid="id">{String(id)}</span>
      <button onClick={() => setId(5)}>open</button>
      <button onClick={() => setId(6)}>switch</button>
      <button onClick={() => setId(null)}>close</button>
      <button onClick={() => setId((current) => (current === 5 ? null : current))}>
        close five
      </button>
      <button onClick={() => restore((candidate) => candidate === 4)}>restore</button>
    </div>
  );
}

const shownId = () => screen.getByTestId("id").textContent;

async function goBack() {
  await act(async () => {
    window.history.back();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

describe("useHistoryId", () => {
  it("adds a history entry when opening and shows it again on forward", async () => {
    render(<Harness />);
    const before = window.history.length;
    fireEvent.click(screen.getByText("open"));
    expect(shownId()).toBe("5");
    expect(window.history.length).toBe(before + 1);
    await goBack();
    expect(shownId()).toBe("null");
    await act(async () => {
      window.history.forward();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(shownId()).toBe("5");
  });

  it("steps back out with the browser back button", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("open"));
    await goBack();
    expect(shownId()).toBe("null");
    expect(readHistoryId("folder")).toBeNull();
  });

  it("closing from the page also steps the history back", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("open"));
    fireEvent.click(screen.getByText("close"));
    expect(shownId()).toBe("null");
    await waitFor(() => expect(readHistoryId("folder")).toBeNull());
  });

  it("switching to another id does not add an entry", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("open"));
    const length = window.history.length;
    fireEvent.click(screen.getByText("switch"));
    expect(shownId()).toBe("6");
    expect(readHistoryId("folder")).toBe(6);
    expect(window.history.length).toBe(length);
  });

  it("supports updater functions", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("open"));
    fireEvent.click(screen.getByText("close five"));
    expect(shownId()).toBe("null");
  });

  it("drops a stale marker on mount when it is not persisted", () => {
    window.history.replaceState({ duhlupaView: { folder: 5 } }, "");
    render(<Harness />);
    expect(readHistoryId("folder")).toBeNull();
    expect(shownId()).toBe("null");
  });

  it("restores from the history entry after a refresh", () => {
    window.history.replaceState({ duhlupaView: { folder: 4 } }, "");
    render(<Harness persist />);
    fireEvent.click(screen.getByText("restore"));
    expect(shownId()).toBe("4");
  });

  it("restores from session storage and puts the folder on its own entry", async () => {
    writeViewId("folder", 4);
    render(<Harness persist />);
    fireEvent.click(screen.getByText("restore"));
    expect(shownId()).toBe("4");
    expect(readHistoryId("folder")).toBe(4);
    await goBack();
    expect(shownId()).toBe("null");
  });

  it("forgets a restored id that no longer exists", () => {
    window.history.replaceState({ duhlupaView: { folder: 9 } }, "");
    writeViewId("folder", 8);
    render(<Harness persist />);
    fireEvent.click(screen.getByText("restore"));
    expect(shownId()).toBe("null");
    expect(readHistoryId("folder")).toBeNull();
  });
});
