import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import {
  downloadBlob,
  makeUniqueFileNames,
  sanitizeFileName,
} from "../../lib/download";

describe("download", () => {
  describe("sanitizeFileName", () => {
    it("keeps a normal name", () => {
      expect(sanitizeFileName("Recording 2026-12-11 22:49".replace(":", "."))).toBe(
        "Recording 2026-12-11 22.49",
      );
    });

    it("replaces characters that are not allowed in file names", () => {
      expect(sanitizeFileName('a/b\\c:d*e?f"g<h>i|j')).toBe("a-b-c-d-e-f-g-h-i-j");
    });

    it("removes control characters", () => {
      expect(sanitizeFileName("a\u0000b\u001fc")).toBe("a-b-c");
    });

    it("collapses and trims spaces", () => {
      expect(sanitizeFileName("   my   voice   note  ")).toBe("my voice note");
    });

    it("removes leading dots and trailing dots or spaces", () => {
      expect(sanitizeFileName("..hidden")).toBe("hidden");
      expect(sanitizeFileName("name. . ")).toBe("name");
    });

    it("limits the length", () => {
      expect(sanitizeFileName("a".repeat(300))).toHaveLength(100);
    });

    it("does not leave a trailing space after cutting", () => {
      const name = `${"a".repeat(99)} bcd`;
      expect(sanitizeFileName(name).endsWith(" ")).toBe(false);
    });

    it("falls back when nothing usable is left", () => {
      expect(sanitizeFileName("   ")).toBe("file");
      expect(sanitizeFileName("...")).toBe("file");
      expect(sanitizeFileName("", "Untitled")).toBe("Untitled");
    });

    it("keeps non latin characters", () => {
      expect(sanitizeFileName("Rekaman é 日本")).toBe("Rekaman é 日本");
    });
  });

  describe("makeUniqueFileNames", () => {
    it("adds the extension", () => {
      expect(makeUniqueFileNames(["a", "b"], "mp3")).toEqual(["a.mp3", "b.mp3"]);
    });

    it("numbers repeated names", () => {
      expect(makeUniqueFileNames(["Take", "Take", "Take"], "mp3")).toEqual([
        "Take.mp3",
        "Take (2).mp3",
        "Take (3).mp3",
      ]);
    });

    it("compares names without caring about case", () => {
      expect(makeUniqueFileNames(["Take", "take"], "mp3")).toEqual([
        "Take.mp3",
        "take (2).mp3",
      ]);
    });

    it("treats names that only differ by unsafe characters as the same", () => {
      expect(makeUniqueFileNames(["a/b", "a:b"], "mp3")).toEqual([
        "a-b.mp3",
        "a-b (2).mp3",
      ]);
    });

    it("uses one extension per name when given a list", () => {
      expect(makeUniqueFileNames(["a", "b", "a"], ["mp4", "webm", "mp4"])).toEqual([
        "a.mp4",
        "b.webm",
        "a (2).mp4",
      ]);
    });

    it("keeps the original order", () => {
      expect(makeUniqueFileNames(["z", "a", "z"], "zip")).toEqual([
        "z.zip",
        "a.zip",
        "z (2).zip",
      ]);
    });

    it("returns nothing for no names", () => {
      expect(makeUniqueFileNames([], "mp3")).toEqual([]);
    });
  });

  describe("downloadBlob", () => {
    let createObjectURL: Mock<(obj: Blob | MediaSource) => string>;
    let revokeObjectURL: Mock<(url: string) => void>;
    let originalCreate: typeof URL.createObjectURL;
    let originalRevoke: typeof URL.revokeObjectURL;

    beforeEach(() => {
      vi.useFakeTimers();
      originalCreate = URL.createObjectURL;
      originalRevoke = URL.revokeObjectURL;
      createObjectURL = vi.fn<(obj: Blob | MediaSource) => string>(
        () => "blob:file",
      );
      revokeObjectURL = vi.fn<(url: string) => void>();
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = revokeObjectURL;
    });

    afterEach(() => {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it("clicks a link that downloads the file under the given name", () => {
      const clicks: { href: string; download: string }[] = [];
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        clicks.push({ href: this.href, download: this.download });
      });
      const blob = new Blob(["x"]);
      downloadBlob(blob, "voice.mp3");
      expect(createObjectURL).toHaveBeenCalledWith(blob);
      expect(clicks).toEqual([{ href: "blob:file", download: "voice.mp3" }]);
    });

    it("removes the temporary link from the page", () => {
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      downloadBlob(new Blob(["x"]), "a.mp3");
      expect(document.querySelector("a[download]")).toBeNull();
    });

    it("releases the object url after a short delay", () => {
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      downloadBlob(new Blob(["x"]), "a.mp3");
      expect(revokeObjectURL).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1000);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:file");
    });
  });
});
