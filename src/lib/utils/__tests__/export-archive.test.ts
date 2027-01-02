import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { escapeCsvCell, toSafeCsv } from "../csv";
import {
  computeCrc32,
  createZipArchive,
  sanitizeZipEntryPath,
} from "../zip";

function parseZipEntriesForVerification(zipBuffer: Buffer) {
  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = zipBuffer.length - 22; i >= 0; i--) {
    if (zipBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  expect(eocdOffset).toBeGreaterThan(-1);

  const entryCount = zipBuffer.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  const parsed: { name: string; content: Buffer; crc32: number }[] = [];
  let ptr = centralDirOffset;
  for (let i = 0; i < entryCount; i++) {
    expect(zipBuffer.readUInt32LE(ptr)).toBe(0x02014b50);
    const method = zipBuffer.readUInt16LE(ptr + 10);
    const crc = zipBuffer.readUInt32LE(ptr + 16);
    const compSize = zipBuffer.readUInt32LE(ptr + 20);
    const nameLen = zipBuffer.readUInt16LE(ptr + 28);
    const extraLen = zipBuffer.readUInt16LE(ptr + 30);
    const commentLen = zipBuffer.readUInt16LE(ptr + 32);
    const localOffset = zipBuffer.readUInt32LE(ptr + 42);

    const name = zipBuffer
      .subarray(ptr + 46, ptr + 46 + nameLen)
      .toString("utf8");

    expect(zipBuffer.readUInt32LE(localOffset)).toBe(0x04034b50);
    const localNameLen = zipBuffer.readUInt16LE(localOffset + 26);
    const localExtraLen = zipBuffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = zipBuffer.subarray(dataStart, dataStart + compSize);

    const content = method === 8 ? inflateRawSync(rawSlice) : Buffer.from(rawSlice);
    expect(computeCrc32(content)).toBe(crc);
    parsed.push({ name, content, crc32: crc });

    ptr += 46 + nameLen + extraLen + commentLen;
  }

  return parsed;
}

describe("CSV export sanitization", () => {
  it("escapes spreadsheet formula injection prefixes and quotes commas", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+919876543210")).toBe("'+919876543210");
    expect(escapeCsvCell("-100")).toBe("'-100");
    expect(escapeCsvCell("@evil")).toBe("'@evil");
    expect(escapeCsvCell('HbA1c, "High"')).toBe('"HbA1c, ""High"""');
    expect(escapeCsvCell(null)).toBe("");
  });

  it("serializes structured rows safely with CRLF line endings", () => {
    const csv = toSafeCsv(
      ["name", "formula", "note"],
      [{ name: "Ramesh, M", formula: "=1+1", note: "OK" }]
    );
    expect(csv).toBe('name,formula,note\r\n"Ramesh, M",\'=1+1,OK');
  });
});

describe("PKZIP archive builder", () => {
  it("sanitizes path traversal attempts cleanly", () => {
    expect(sanitizeZipEntryPath("../../etc/passwd")).toBe("_/_/etc/passwd");
    expect(sanitizeZipEntryPath("pdfs\\drafts\\ORD-01.pdf")).toBe(
      "pdfs/drafts/ORD-01.pdf"
    );
  });

  it("creates a valid ZIP preserving UTF-8 JSON/CSV and binary PDFs bit-for-bit", () => {
    const jsonPayload = JSON.stringify({ clinic: "Arogya Lab", count: 42 });
    const csvPayload = "id,name\r\n1,Asha\r\n";
    const pdfPayload = Buffer.from("%PDF-1.7\n%\xFF\xFE\xFDbinary-report-bytes\n%%EOF", "binary");

    const zipBuffer = createZipArchive([
      { path: "README-manifest.json", content: jsonPayload, compression: "deflate" },
      { path: "csv/patients.csv", content: csvPayload, compression: "deflate" },
      { path: "pdfs/verified/ORD-1.pdf", content: pdfPayload, compression: "store" },
      { path: "pdfs/verified/ORD-1.pdf", content: pdfPayload, compression: "store" },
    ]);

    const entries = parseZipEntriesForVerification(zipBuffer);
    expect(entries.map((e) => e.name)).toEqual([
      "README-manifest.json",
      "csv/patients.csv",
      "pdfs/verified/ORD-1.pdf",
      "pdfs/verified/ORD-1-2.pdf",
    ]);
    expect(entries[0]?.content.toString("utf8")).toBe(jsonPayload);
    expect(entries[1]?.content.toString("utf8")).toBe(csvPayload);
    expect(entries[2]?.content.equals(pdfPayload)).toBe(true);
  });
});
