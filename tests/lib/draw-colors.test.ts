import { beforeEach, describe, expect, it } from "vitest";
import {
  addCustomColor,
  clearCustomColors,
  isHexColor,
  loadCustomColors,
  normalizeCustomColors,
  saveCustomColors,
} from "../../lib/draw-colors";

const presets = ["#f5f5f5", "#39bff3"];

describe("draw colors", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("accepts six digit hex colors only", () => {
    expect(isHexColor("#a1B2c3")).toBe(true);
    expect(isHexColor("#abc")).toBe(false);
    expect(isHexColor("a1b2c3")).toBe(false);
    expect(isHexColor("#12345g")).toBe(false);
    expect(isHexColor(42)).toBe(false);
  });

  it("adds a new custom color to the front in lower case", () => {
    expect(addCustomColor([], "#AABBCC", presets)).toEqual(["#aabbcc"]);
    expect(addCustomColor(["#111111"], "#222222", presets)).toEqual([
      "#222222",
      "#111111",
    ]);
  });

  it("moves an existing custom color to the front instead of duplicating it", () => {
    expect(addCustomColor(["#111111", "#222222"], "#222222", presets)).toEqual([
      "#222222",
      "#111111",
    ]);
  });

  it("ignores preset colors and invalid values", () => {
    const colors = ["#111111"];
    expect(addCustomColor(colors, "#F5F5F5", presets)).toBe(colors);
    expect(addCustomColor(colors, "red", presets)).toBe(colors);
  });

  it("keeps only the most recent custom colors", () => {
    let colors: string[] = [];
    for (let index = 0; index < 12; index += 1) {
      colors = addCustomColor(colors, `#0000${index.toString(16).padStart(2, "0")}`, presets);
    }
    expect(colors).toHaveLength(7);
    expect(colors[0]).toBe("#00000b");
  });

  it("saves and loads custom colors", () => {
    saveCustomColors(["#123456", "#abcdef"]);
    expect(loadCustomColors()).toEqual(["#123456", "#abcdef"]);
  });

  it("normalizes a list of colors", () => {
    expect(normalizeCustomColors(["#ABCDEF", "bad", 3, "#123456"])).toEqual([
      "#abcdef",
      "#123456",
    ]);
    expect(normalizeCustomColors("not a list")).toEqual([]);
    expect(normalizeCustomColors(undefined)).toEqual([]);
  });

  it("limits a normalized list to the most recent colors", () => {
    const many = Array.from(
      { length: 12 },
      (_, index) => `#0000${index.toString(16).padStart(2, "0")}`,
    );
    expect(normalizeCustomColors(many)).toHaveLength(7);
    expect(normalizeCustomColors(many)[0]).toBe("#000000");
  });

  it("clears the saved custom colors", () => {
    saveCustomColors(["#123456"]);
    clearCustomColors();
    expect(loadCustomColors()).toEqual([]);
    expect(localStorage.getItem("duhlupa-draw-colors")).toBeNull();
  });

  it("loads nothing when nothing was saved", () => {
    expect(loadCustomColors()).toEqual([]);
  });

  it("drops invalid saved entries and broken data", () => {
    localStorage.setItem(
      "duhlupa-draw-colors",
      JSON.stringify(["#123456", "nope", 5, "#ABCDEF"]),
    );
    expect(loadCustomColors()).toEqual(["#123456", "#abcdef"]);
    localStorage.setItem("duhlupa-draw-colors", "{not json");
    expect(loadCustomColors()).toEqual([]);
    localStorage.setItem("duhlupa-draw-colors", JSON.stringify({ a: 1 }));
    expect(loadCustomColors()).toEqual([]);
  });
});
