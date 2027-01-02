import { deflateRawSync } from "node:zlib";

export interface ZipArchiveEntryInput {
  path: string;
  content: Buffer | string;
  /**
   * "store" keeps already-compressed binaries (like PDFs/PNGs) intact without CPU overhead.
   * "deflate" compresses UTF-8 JSON/CSV files.
   */
  compression?: "deflate" | "store";
  modifiedAt?: Date;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC32_TABLE[(crc ^ buffer[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.min(Math.max(date.getFullYear(), 1980), 2107);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

export function sanitizeZipEntryPath(rawPath: string): string {
  const normalized = rawPath
    .replaceAll("\\", "/")
    .split("/")
    .map((segment) =>
      segment
        .trim()
        .replaceAll("..", "_")
        .replace(/[<>:"|?*\x00-\x1f]/g, "_")
    )
    .filter((segment) => segment.length > 0 && segment !== ".");
  return normalized.length > 0 ? normalized.join("/") : "file.bin";
}

/**
 * Pure Node.js standard PKZIP writer supporting UTF-8 filenames, Deflate, and Store modes.
 */
export function createZipArchive(entries: ZipArchiveEntryInput[]): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;
  const usedPaths = new Set<string>();

  for (const entry of entries) {
    let entryPath = sanitizeZipEntryPath(entry.path);
    if (usedPaths.has(entryPath)) {
      const dotIdx = entryPath.lastIndexOf(".");
      const stem = dotIdx > 0 ? entryPath.slice(0, dotIdx) : entryPath;
      const ext = dotIdx > 0 ? entryPath.slice(dotIdx) : "";
      let suffix = 2;
      while (usedPaths.has(`${stem}-${suffix}${ext}`)) {
        suffix += 1;
      }
      entryPath = `${stem}-${suffix}${ext}`;
    }
    usedPaths.add(entryPath);

    const nameBuffer = Buffer.from(entryPath, "utf8");
    const rawBuffer = Buffer.isBuffer(entry.content)
      ? entry.content
      : Buffer.from(entry.content, "utf8");
    const crc = computeCrc32(rawBuffer);

    const mode = entry.compression ?? "deflate";
    let method = 0; // STORE
    let payloadBuffer = rawBuffer;
    if (mode === "deflate" && rawBuffer.length > 0) {
      const deflated = deflateRawSync(rawBuffer);
      if (deflated.length < rawBuffer.length) {
        method = 8; // DEFLATE
        payloadBuffer = deflated;
      }
    }

    const { dosTime, dosDate } = toDosTimeDate(entry.modifiedAt ?? new Date());
    const flags = 0x0800; // UTF-8 filename flag

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // Version needed: 2.0
    localHeader.writeUInt16LE(flags, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payloadBuffer.length, 18);
    localHeader.writeUInt32LE(rawBuffer.length, 22);
    localHeader.writeUInt16LE(nameBuffer.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra len

    localChunks.push(localHeader, nameBuffer, payloadBuffer);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(flags, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payloadBuffer.length, 20);
    centralHeader.writeUInt32LE(rawBuffer.length, 24);
    centralHeader.writeUInt16LE(nameBuffer.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra len
    centralHeader.writeUInt16LE(0, 32); // Comment len
    centralHeader.writeUInt16LE(0, 34); // Disk start
    centralHeader.writeUInt16LE(0, 36); // Internal attrs
    centralHeader.writeUInt32LE(0, 38); // External attrs
    centralHeader.writeUInt32LE(offset, 42); // Local header offset

    centralChunks.push(centralHeader, nameBuffer);
    offset += localHeader.length + nameBuffer.length + payloadBuffer.length;
  }

  const centralDirectory = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4); // Disk number
  eocd.writeUInt16LE(0, 6); // Start disk
  eocd.writeUInt16LE(usedPaths.size, 8);
  eocd.writeUInt16LE(usedPaths.size, 10);
  eocd.writeUInt32LE(centralDirectory.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // Comment length

  return Buffer.concat([...localChunks, centralDirectory, eocd]);
}
