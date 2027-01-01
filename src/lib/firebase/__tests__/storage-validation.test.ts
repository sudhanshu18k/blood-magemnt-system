import { describe, expect, it } from "vitest";
import {
  buildClinicLogoStoragePath,
  buildDraftReportStoragePath,
  buildVerifiedReportStoragePath,
  detectImageMimeFromBytes,
  isPdfMagicBytes,
} from "../storage";

describe("magic-byte media inspection", () => {
  it("detects PNG, JPEG, and WebP signatures", () => {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const jpg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const webp = Buffer.from("RIFF1234WEBPdata", "ascii");

    expect(detectImageMimeFromBytes(png)).toBe("image/png");
    expect(detectImageMimeFromBytes(jpg)).toBe("image/jpeg");
    expect(detectImageMimeFromBytes(webp)).toBe("image/webp");
  });

  it("rejects disguised SVG/HTML payloads masquerading as logos", () => {
    const svg = Buffer.from("<svg><script>alert(1)</script></svg>", "utf8");
    expect(detectImageMimeFromBytes(svg)).toBeNull();
  });

  it("detects valid PDF header and rejects fake PDFs", () => {
    expect(isPdfMagicBytes(Buffer.from("%PDF-1.7\n...", "ascii"))).toBe(true);
    expect(isPdfMagicBytes(Buffer.from("<html>fake</html>", "ascii"))).toBe(
      false
    );
  });
});

describe("tenant-scoped storage path builders", () => {
  it("constructs isolated draft, verified, and branding paths", () => {
    const logo = buildClinicLogoStoragePath("clinic_123", "image/png");
    const draft = buildDraftReportStoragePath("clinic_123", "ord_1", "rep_1");
    const verified = buildVerifiedReportStoragePath(
      "clinic_123",
      "ord_1",
      "rep_2"
    );

    expect(logo).toMatch(/^clinics\/clinic_123\/branding\/logo-.*\.png$/);
    expect(draft).toBe("clinics/clinic_123/reports/drafts/ord_1/rep_1.pdf");
    expect(verified).toBe(
      "clinics/clinic_123/reports/verified/ord_1/rep_2.pdf"
    );
  });

  it("rejects path traversal segments", () => {
    expect(() =>
      buildDraftReportStoragePath("../other-clinic", "ord_1", "rep_1")
    ).toThrow();
    expect(() =>
      buildVerifiedReportStoragePath("clinic_123", "ord/../../x", "rep_1")
    ).toThrow();
  });
});
