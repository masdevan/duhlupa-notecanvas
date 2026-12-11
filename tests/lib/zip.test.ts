import { describe, expect, it } from "vitest";
import { readBlobAsArrayBuffer } from "../../lib/audio-encoding";
import { crc32, createZip } from "../../lib/zip";

type ParsedEntry = {
  name: string;
  data: number[];
  crc: number;
  method: number;
  flags: number;
  compressedSize: number;
  size: number;
  time: number;
  date: number;
  offset: number;
};

async function parseZip(blob: Blob) {
  const buffer = await readBlobAsArrayBuffer(blob);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const endOffset = buffer.byteLength - 22;
  expect(view.getUint32(endOffset, true)).toBe(0x06054b50);
  const count = view.getUint16(endOffset + 10, true);
  const centralSize = view.getUint32(endOffset + 12, true);
  const centralStart = view.getUint32(endOffset + 16, true);
  const decoder = new TextDecoder();
  const entries: ParsedEntry[] = [];
  let cursor = centralStart;
  for (let index = 0; index < count; index += 1) {
    expect(view.getUint32(cursor, true)).toBe(0x02014b50);
    const nameLength = view.getUint16(cursor + 28, true);
    const offset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    expect(view.getUint32(offset, true)).toBe(0x04034b50);
    const localNameLength = view.getUint16(offset + 26, true);
    const localExtraLength = view.getUint16(offset + 28, true);
    const dataStart = offset + 30 + localNameLength + localExtraLength;
    const size = view.getUint32(cursor + 24, true);
    entries.push({
      name,
      data: Array.from(bytes.subarray(dataStart, dataStart + size)),
      crc: view.getUint32(cursor + 16, true),
      method: view.getUint16(cursor + 10, true),
      flags: view.getUint16(cursor + 8, true),
      compressedSize: view.getUint32(cursor + 20, true),
      size,
      time: view.getUint16(cursor + 12, true),
      date: view.getUint16(cursor + 14, true),
      offset,
    });
    cursor += 46 + nameLength;
  }
  return { entries, count, centralSize, centralStart, total: buffer.byteLength };
}

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

describe("zip", () => {
  describe("crc32", () => {
    it("matches the standard check values", () => {
      expect(crc32(bytesOf(""))).toBe(0);
      expect(crc32(bytesOf("123456789"))).toBe(0xcbf43926);
      expect(crc32(bytesOf("a"))).toBe(0xe8b7be43);
    });

    it("always returns an unsigned number", () => {
      expect(crc32(new Uint8Array([255, 255, 255, 255]))).toBeGreaterThanOrEqual(0);
    });

    it("changes when the data changes", () => {
      expect(crc32(bytesOf("abc"))).not.toBe(crc32(bytesOf("abd")));
    });
  });

  describe("createZip", () => {
    it("is a zip blob", () => {
      expect(createZip([]).type).toBe("application/zip");
    });

    it("makes a valid empty archive", async () => {
      const zip = await parseZip(createZip([]));
      expect(zip.count).toBe(0);
      expect(zip.total).toBe(22);
      expect(zip.centralSize).toBe(0);
    });

    it("stores every file with its name and content", async () => {
      const zip = await parseZip(
        createZip([
          { name: "one.mp3", data: new Uint8Array([1, 2, 3]) },
          { name: "two.mp3", data: new Uint8Array([9, 8, 7, 6]) },
        ]),
      );
      expect(zip.entries.map((entry) => entry.name)).toEqual(["one.mp3", "two.mp3"]);
      expect(zip.entries[0].data).toEqual([1, 2, 3]);
      expect(zip.entries[1].data).toEqual([9, 8, 7, 6]);
    });

    it("writes the checksum and sizes of every file", async () => {
      const data = bytesOf("123456789");
      const [entry] = (await parseZip(createZip([{ name: "a.txt", data }]))).entries;
      expect(entry.crc).toBe(0xcbf43926);
      expect(entry.size).toBe(9);
      expect(entry.compressedSize).toBe(9);
    });

    it("stores without compression", async () => {
      const [entry] = (
        await parseZip(createZip([{ name: "a.bin", data: new Uint8Array(100) }]))
      ).entries;
      expect(entry.method).toBe(0);
    });

    it("marks file names as UTF-8 and keeps special characters", async () => {
      const name = "Rekaman é 日本 😀.mp3";
      const [entry] = (
        await parseZip(createZip([{ name, data: new Uint8Array([1]) }]))
      ).entries;
      expect(entry.flags & 0x0800).toBe(0x0800);
      expect(entry.name).toBe(name);
    });

    it("handles an empty file", async () => {
      const [entry] = (
        await parseZip(createZip([{ name: "empty.mp3", data: new Uint8Array(0) }]))
      ).entries;
      expect(entry.size).toBe(0);
      expect(entry.crc).toBe(0);
      expect(entry.data).toEqual([]);
    });

    it("keeps large content intact", async () => {
      const data = new Uint8Array(200_000).map((_, index) => index % 251);
      const [entry] = (await parseZip(createZip([{ name: "big.bin", data }]))).entries;
      expect(entry.size).toBe(200_000);
      expect(entry.data[199_999]).toBe(199_999 % 251);
      expect(entry.crc).toBe(crc32(data));
    });

    it("points each central record at its own local header", async () => {
      const zip = await parseZip(
        createZip([
          { name: "a", data: new Uint8Array([1]) },
          { name: "bb", data: new Uint8Array([2, 2]) },
          { name: "ccc", data: new Uint8Array([3, 3, 3]) },
        ]),
      );
      expect(zip.entries[0].offset).toBe(0);
      expect(zip.entries[1].offset).toBe(30 + 1 + 1);
      expect(zip.entries[2].offset).toBe(30 + 1 + 1 + 30 + 2 + 2);
    });

    it("places the central directory right after the files", async () => {
      const zip = await parseZip(
        createZip([{ name: "a", data: new Uint8Array([1, 2]) }]),
      );
      expect(zip.centralStart).toBe(30 + 1 + 2);
      expect(zip.centralSize).toBe(46 + 1);
      expect(zip.total).toBe(zip.centralStart + zip.centralSize + 22);
    });

    it("writes the modification time in dos format", async () => {
      const moment = new Date(2026, 11, 11, 22, 48, 30).getTime();
      const [entry] = (
        await parseZip(
          createZip([{ name: "a", data: new Uint8Array(1), modifiedAt: moment }]),
        )
      ).entries;
      expect(entry.date).toBe(((2026 - 1980) << 9) | (12 << 5) | 11);
      expect(entry.time).toBe((22 << 11) | (48 << 5) | 15);
    });

    it("uses the given current time for files without their own", async () => {
      const now = new Date(2027, 0, 2, 3, 4, 6).getTime();
      const [entry] = (
        await parseZip(createZip([{ name: "a", data: new Uint8Array(1) }], now))
      ).entries;
      expect(entry.date).toBe(((2027 - 1980) << 9) | (1 << 5) | 2);
      expect(entry.time).toBe((3 << 11) | (4 << 5) | 3);
    });

    it("does not use a year before the dos epoch", async () => {
      const [entry] = (
        await parseZip(
          createZip([
            { name: "a", data: new Uint8Array(1), modifiedAt: new Date(1970, 0, 1).getTime() },
          ]),
        )
      ).entries;
      expect(entry.date >> 9).toBe(0);
    });

    it("does not change the data it was given", () => {
      const data = new Uint8Array([5, 6, 7]);
      createZip([{ name: "a", data }]);
      expect(Array.from(data)).toEqual([5, 6, 7]);
    });

    it("refuses more files than a zip can hold", () => {
      const entries = Array.from({ length: 65_536 }, (_, index) => ({
        name: String(index),
        data: new Uint8Array(0),
      }));
      expect(() => createZip(entries)).toThrow(RangeError);
    });
  });
});
