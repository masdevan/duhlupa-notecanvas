import { beforeEach, describe, expect, it, vi } from "vitest";
import { readViewId, writeViewId } from "../../lib/view-state";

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
