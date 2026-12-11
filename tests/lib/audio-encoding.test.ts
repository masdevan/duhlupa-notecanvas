import { describe, expect, it } from "vitest";
import {
  arrayBufferToBase64,
  base64ToArrayBuffer,
  isArrayBuffer,
  readBlobAsArrayBuffer,
} from "../../lib/audio-encoding";

function bytesOf(buffer: ArrayBuffer): number[] {
  return Array.from(new Uint8Array(buffer));
}

describe("audio encoding", () => {
  it("encodes a buffer to base64", () => {
    const buffer = new Uint8Array([104, 105]).buffer;
    expect(arrayBufferToBase64(buffer)).toBe("aGk=");
  });

  it("decodes base64 to a buffer", () => {
    expect(bytesOf(base64ToArrayBuffer("aGk="))).toEqual([104, 105]);
  });

  it("round trips every byte value", () => {
    const original = new Uint8Array(256).map((_, index) => index);
    const result = base64ToArrayBuffer(arrayBufferToBase64(original.buffer));
    expect(bytesOf(result)).toEqual(Array.from(original));
  });

  it("round trips a buffer larger than one chunk", () => {
    const original = new Uint8Array(100_000).map((_, index) => index % 251);
    const result = base64ToArrayBuffer(arrayBufferToBase64(original.buffer));
    expect(result.byteLength).toBe(100_000);
    expect(new Uint8Array(result)[99_999]).toBe(99_999 % 251);
    expect(new Uint8Array(result)[32_768]).toBe(32_768 % 251);
  });

  it("handles an empty buffer", () => {
    expect(arrayBufferToBase64(new ArrayBuffer(0))).toBe("");
    expect(base64ToArrayBuffer("").byteLength).toBe(0);
  });

  it("reads a blob into a buffer", async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" });
    expect(bytesOf(await readBlobAsArrayBuffer(blob))).toEqual([1, 2, 3]);
  });

  it("reads a blob through a file reader when arrayBuffer is missing", async () => {
    const blob = new Blob([new Uint8Array([9, 8])]);
    Object.defineProperty(blob, "arrayBuffer", { value: undefined });
    expect(bytesOf(await readBlobAsArrayBuffer(blob))).toEqual([9, 8]);
  });

  it("recognizes array buffers only", () => {
    expect(isArrayBuffer(new ArrayBuffer(4))).toBe(true);
    expect(isArrayBuffer(new Uint8Array(4))).toBe(false);
    expect(isArrayBuffer("abc")).toBe(false);
    expect(isArrayBuffer(null)).toBe(false);
    expect(isArrayBuffer({ byteLength: 4 })).toBe(false);
  });
});
