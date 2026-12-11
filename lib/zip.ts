export type ZipEntry = {
  name: string;
  data: Uint8Array;
  modifiedAt?: number;
};

const LOCAL_HEADER_SIZE = 30;
const CENTRAL_HEADER_SIZE = 46;
const END_RECORD_SIZE = 22;
const LOCAL_SIGNATURE = 0x04034b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const END_SIGNATURE = 0x06054b50;
const VERSION_NEEDED = 20;
const UTF8_FLAG = 0x0800;
const MAX_ENTRIES = 0xffff;
const MAX_SIZE = 0xffffffff;
const MIN_DOS_YEAR = 1980;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(timestamp: number): { time: number; date: number } {
  const moment = new Date(timestamp);
  const year = Math.max(moment.getFullYear(), MIN_DOS_YEAR);
  return {
    time:
      (moment.getHours() << 11) |
      (moment.getMinutes() << 5) |
      (moment.getSeconds() >> 1),
    date:
      ((year - MIN_DOS_YEAR) << 9) |
      ((moment.getMonth() + 1) << 5) |
      moment.getDate(),
  };
}

export function createZip(entries: ZipEntry[], now = Date.now()): Blob {
  if (entries.length > MAX_ENTRIES) {
    throw new RangeError("Too many files for a zip archive");
  }
  const encoder = new TextEncoder();
  const prepared = entries.map((entry) => ({
    nameBytes: encoder.encode(entry.name),
    data: entry.data,
    checksum: crc32(entry.data),
    ...toDosDateTime(entry.modifiedAt ?? now),
  }));
  const localSize = prepared.reduce(
    (sum, entry) =>
      sum + LOCAL_HEADER_SIZE + entry.nameBytes.length + entry.data.length,
    0,
  );
  const centralSize = prepared.reduce(
    (sum, entry) => sum + CENTRAL_HEADER_SIZE + entry.nameBytes.length,
    0,
  );
  const totalSize = localSize + centralSize + END_RECORD_SIZE;
  if (totalSize > MAX_SIZE) {
    throw new RangeError("The zip archive would be too large");
  }

  const buffer = new ArrayBuffer(totalSize);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const offsets: number[] = [];
  let cursor = 0;

  for (const entry of prepared) {
    offsets.push(cursor);
    view.setUint32(cursor, LOCAL_SIGNATURE, true);
    view.setUint16(cursor + 4, VERSION_NEEDED, true);
    view.setUint16(cursor + 6, UTF8_FLAG, true);
    view.setUint16(cursor + 8, 0, true);
    view.setUint16(cursor + 10, entry.time, true);
    view.setUint16(cursor + 12, entry.date, true);
    view.setUint32(cursor + 14, entry.checksum, true);
    view.setUint32(cursor + 18, entry.data.length, true);
    view.setUint32(cursor + 22, entry.data.length, true);
    view.setUint16(cursor + 26, entry.nameBytes.length, true);
    view.setUint16(cursor + 28, 0, true);
    cursor += LOCAL_HEADER_SIZE;
    bytes.set(entry.nameBytes, cursor);
    cursor += entry.nameBytes.length;
    bytes.set(entry.data, cursor);
    cursor += entry.data.length;
  }

  const centralStart = cursor;
  prepared.forEach((entry, index) => {
    view.setUint32(cursor, CENTRAL_SIGNATURE, true);
    view.setUint16(cursor + 4, VERSION_NEEDED, true);
    view.setUint16(cursor + 6, VERSION_NEEDED, true);
    view.setUint16(cursor + 8, UTF8_FLAG, true);
    view.setUint16(cursor + 10, 0, true);
    view.setUint16(cursor + 12, entry.time, true);
    view.setUint16(cursor + 14, entry.date, true);
    view.setUint32(cursor + 16, entry.checksum, true);
    view.setUint32(cursor + 20, entry.data.length, true);
    view.setUint32(cursor + 24, entry.data.length, true);
    view.setUint16(cursor + 28, entry.nameBytes.length, true);
    view.setUint16(cursor + 30, 0, true);
    view.setUint16(cursor + 32, 0, true);
    view.setUint16(cursor + 34, 0, true);
    view.setUint16(cursor + 36, 0, true);
    view.setUint32(cursor + 38, 0, true);
    view.setUint32(cursor + 42, offsets[index], true);
    cursor += CENTRAL_HEADER_SIZE;
    bytes.set(entry.nameBytes, cursor);
    cursor += entry.nameBytes.length;
  });

  view.setUint32(cursor, END_SIGNATURE, true);
  view.setUint16(cursor + 4, 0, true);
  view.setUint16(cursor + 6, 0, true);
  view.setUint16(cursor + 8, prepared.length, true);
  view.setUint16(cursor + 10, prepared.length, true);
  view.setUint32(cursor + 12, centralSize, true);
  view.setUint32(cursor + 16, centralStart, true);
  view.setUint16(cursor + 20, 0, true);

  return new Blob([buffer], { type: "application/zip" });
}
