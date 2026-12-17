import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  pushHistoryId,
  readHistoryId,
  readViewId,
  replaceHistoryId,
  writeViewId,
} from "../../lib/view-state";

describe("view state", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("remembers an id and forgets it again", () => {
    expect(readViewId("folder")).toBeNull();
    writeViewId("folder", 4);
    expect(readViewId("folder")).toBe(4);
    writeViewId("folder", null);
    expect(readViewId("folder")).toBeNull();
  });

  it("keeps separate keys apart", () => {
    writeViewId("a", 1);
    writeViewId("b", 2);
    expect([readViewId("a"), readViewId("b")]).toEqual([1, 2]);
  });

  it("ignores values that are not a positive whole number", () => {
    for (const value of ["abc", "0", "-3", "1.5", ""]) {
      sessionStorage.setItem("duhlupa-view:folder", value);
      expect(readViewId("folder")).toBeNull();
    }
  });

  it("does not throw when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readViewId("folder")).toBeNull();
    expect(() => writeViewId("folder", 2)).not.toThrow();
    vi.restoreAllMocks();
  });
});

describe("history markers", () => {
  beforeEach(() => {
    window.history.replaceState(null, "");
  });

  it("stores an id on a new history entry and reads it back", () => {
    const before = window.history.length;
    expect(readHistoryId("folder")).toBeNull();
    pushHistoryId("folder", 3);
    expect(readHistoryId("folder")).toBe(3);
    expect(window.history.length).toBe(before + 1);
  });

  it("keeps other markers and other state when one changes", () => {
    window.history.replaceState({ __NA: true }, "");
    pushHistoryId("folder", 3);
    pushHistoryId("viewer", 7);
    expect([readHistoryId("folder"), readHistoryId("viewer")]).toEqual([3, 7]);
    expect(window.history.state.__NA).toBe(true);
    replaceHistoryId("viewer", null);
    expect([readHistoryId("folder"), readHistoryId("viewer")]).toEqual([3, null]);
  });

  it("ignores markers that are not a positive whole number", () => {
    window.history.replaceState({ duhlupaView: { folder: "3", other: -1 } }, "");
    expect(readHistoryId("folder")).toBeNull();
    expect(readHistoryId("other")).toBeNull();
  });
});
