import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import type { DraftOrderSnapshot } from "@/types/domain";

/**
 * Normalizes strings into WinAnsi-safe ASCII for pdf-lib StandardFonts.Helvetica
 * so medical units like µL or °C never throw encoding errors.
 */
export function toWinAnsiSafeText(input: string | null | undefined): string {
  if (!input) {
    return "";
  }
  return input
    .replaceAll("µ", "u")
    .replaceAll("μ", "u")
    .replaceAll("°", " deg ")
    .replaceAll("₹", "INR ")
    .replaceAll("–", "-")
    .replaceAll("—", "-")
    .replaceAll("’", "'")
    .replaceAll("‘", "'")
    .replaceAll("“", '"')
    .replaceAll("”", '"')
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const clean = toWinAnsiSafeText(text);
  if (!clean) {
    return [""];
  }
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

/**
 * Structural Draft Verification PDF Template.
 * NOTE: Deliberately minimal and clearly watermarked PENDING VERIFICATION;
 * final clinical PDF report design awaits the product owner's separate design reference.
 */
export async function renderDraftVerificationPdf(
  snapshot: DraftOrderSnapshot,
  meta: { reportVersion: number; generatedAtIso: string }
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4 portrait
  const pageHeight = 841.89;
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  const pages: ReturnType<typeof pdfDoc.addPage>[] = [];

  function drawWatermarkAndBanner(page: ReturnType<typeof pdfDoc.addPage>) {
    // Diagonal translucent draft watermark
    page.drawText("DRAFT - PENDING VERIFICATION", {
      x: 115,
      y: 250,
      size: 30,
      font: fontBold,
      color: rgb(0.92, 0.45, 0.45),
      opacity: 0.22,
      rotate: degrees(35),
    });

    // Top Warning Banner
    page.drawRectangle({
      x: margin,
      y: pageHeight - 48,
      width: contentWidth,
      height: 24,
      color: rgb(0.99, 0.91, 0.91),
      borderColor: rgb(0.88, 0.35, 0.35),
      borderWidth: 1,
    });
    page.drawText(
      "DRAFT REPORT - PENDING EXTERNAL PROFESSIONAL VERIFICATION - NOT FOR CLINICAL RELEASE",
      {
        x: margin + 12,
        y: pageHeight - 39,
        size: 8.5,
        font: fontBold,
        color: rgb(0.72, 0.12, 0.16),
      }
    );
  }

  function startNewPage() {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    pages.push(page);
    drawWatermarkAndBanner(page);
    return page;
  }

  let page = startNewPage();
  let y = pageHeight - 76;

  // Clinic & Order Header
  page.drawText(toWinAnsiSafeText(snapshot.clinicName), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.06, 0.12, 0.22),
  });
  y -= 16;

  if (snapshot.clinicAddress) {
    page.drawText(toWinAnsiSafeText(snapshot.clinicAddress), {
      x: margin,
      y,
      size: 9,
      font: fontRegular,
      color: rgb(0.32, 0.39, 0.48),
    });
    y -= 13;
  }
  if (snapshot.clinicContact) {
    page.drawText(`Contact: ${toWinAnsiSafeText(snapshot.clinicContact)}`, {
      x: margin,
      y,
      size: 9,
      font: fontRegular,
      color: rgb(0.32, 0.39, 0.48),
    });
    y -= 16;
  } else {
    y -= 6;
  }

  // Divider
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.8, 0.86, 0.92),
  });
  y -= 18;

  // Patient & Order Details Grid
  page.drawRectangle({
    x: margin,
    y: y - 54,
    width: contentWidth,
    height: 64,
    color: rgb(0.96, 0.98, 1),
    borderColor: rgb(0.85, 0.91, 0.96),
    borderWidth: 1,
  });

  page.drawText(
    `Patient: ${toWinAnsiSafeText(snapshot.patientName)} (${toWinAnsiSafeText(snapshot.patientCode)})`,
    { x: margin + 10, y: y - 10, size: 9.5, font: fontBold, color: rgb(0.1, 0.15, 0.25) }
  );
  page.drawText(`Order #: ${toWinAnsiSafeText(snapshot.orderNumber)}`, {
    x: margin + 310,
    y: y - 10,
    size: 9.5,
    font: fontBold,
    color: rgb(0.1, 0.15, 0.25),
  });

  const ageGender = [
    snapshot.patientAgeYears !== null ? `${snapshot.patientAgeYears} yrs` : null,
    snapshot.patientGender ? snapshot.patientGender.replaceAll("_", " ") : null,
  ]
    .filter(Boolean)
    .join(" / ");

  page.drawText(`Age / Gender: ${toWinAnsiSafeText(ageGender || "Not specified")}`, {
    x: margin + 10,
    y: y - 26,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.28, 0.35, 0.45),
  });
  page.drawText(`Order Date: ${toWinAnsiSafeText(snapshot.orderDate)}`, {
    x: margin + 310,
    y: y - 26,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.28, 0.35, 0.45),
  });

  page.drawText(
    `Ref. Doctor: ${toWinAnsiSafeText(snapshot.referringDoctor || "Self / Not specified")}`,
    {
      x: margin + 10,
      y: y - 42,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.28, 0.35, 0.45),
    }
  );
  page.drawText(`Draft Version: v${meta.reportVersion}`, {
    x: margin + 310,
    y: y - 42,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.28, 0.35, 0.45),
  });

  y -= 78;

  // Test Sections
  for (const test of snapshot.tests) {
    if (y < 140) {
      page = startNewPage();
      y = pageHeight - 76;
    }

    page.drawText(toWinAnsiSafeText(test.testName), {
      x: margin,
      y,
      size: 11,
      font: fontBold,
      color: rgb(0.02, 0.4, 0.65),
    });
    y -= 16;

    // Table Header
    page.drawRectangle({
      x: margin,
      y: y - 4,
      width: contentWidth,
      height: 18,
      color: rgb(0.93, 0.96, 0.99),
    });

    const colParam = margin + 6;
    const colValue = margin + 195;
    const colUnit = margin + 285;
    const colRange = margin + 365;

    page.drawText("Parameter", { x: colParam, y: y + 1, size: 8.5, font: fontBold, color: rgb(0.15, 0.22, 0.32) });
    page.drawText("Result", { x: colValue, y: y + 1, size: 8.5, font: fontBold, color: rgb(0.15, 0.22, 0.32) });
    page.drawText("Unit", { x: colUnit, y: y + 1, size: 8.5, font: fontBold, color: rgb(0.15, 0.22, 0.32) });
    page.drawText("Reference Range", { x: colRange, y: y + 1, size: 8.5, font: fontBold, color: rgb(0.15, 0.22, 0.32) });
    y -= 18;

    if (test.parameters.length === 0) {
      page.drawText("No parameter values entered yet.", {
        x: colParam,
        y,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.45, 0.5, 0.58),
      });
      y -= 16;
    } else {
      for (const param of test.parameters) {
        if (y < 95) {
          page = startNewPage();
          y = pageHeight - 76;
        }

        page.drawText(toWinAnsiSafeText(param.parameterName).slice(0, 34), {
          x: colParam,
          y,
          size: 9,
          font: fontRegular,
          color: rgb(0.1, 0.14, 0.22),
        });
        page.drawText(toWinAnsiSafeText(param.resultValue).slice(0, 18), {
          x: colValue,
          y,
          size: 9,
          font: fontBold,
          color: rgb(0.05, 0.1, 0.2),
        });
        page.drawText(toWinAnsiSafeText(param.unit || "-").slice(0, 14), {
          x: colUnit,
          y,
          size: 8.5,
          font: fontRegular,
          color: rgb(0.3, 0.36, 0.45),
        });
        page.drawText(
          toWinAnsiSafeText(param.referenceRange || "-").slice(0, 28),
          {
            x: colRange,
            y,
            size: 8.5,
            font: fontRegular,
            color: rgb(0.3, 0.36, 0.45),
          }
        );
        y -= 15;

        if (param.comment) {
          const commentLines = wrapTextLines(`Note: ${param.comment}`, 92);
          for (const line of commentLines) {
            if (y < 90) {
              page = startNewPage();
              y = pageHeight - 76;
            }
            page.drawText(line, {
              x: colParam + 10,
              y,
              size: 7.8,
              font: fontRegular,
              color: rgb(0.4, 0.46, 0.54),
            });
            y -= 11;
          }
        }
      }
    }

    if (test.testComment) {
      for (const line of wrapTextLines(`Test Comment: ${test.testComment}`, 95)) {
        if (y < 90) {
          page = startNewPage();
          y = pageHeight - 76;
        }
        page.drawText(line, {
          x: margin + 6,
          y,
          size: 8,
          font: fontRegular,
          color: rgb(0.32, 0.38, 0.48),
        });
        y -= 12;
      }
    }

    y -= 12;
  }

  // Review / Verification Box at bottom
  if (y < 110) {
    page = startNewPage();
    y = pageHeight - 76;
  }
  page.drawRectangle({
    x: margin,
    y: 54,
    width: contentWidth,
    height: 46,
    color: rgb(0.98, 0.99, 1),
    borderColor: rgb(0.8, 0.86, 0.92),
    borderWidth: 1,
  });
  page.drawText(
    "For Qualified Pathologist / External Reviewer Sign-Off Only (Unverified Draft)",
    {
      x: margin + 10,
      y: 84,
      size: 8.5,
      font: fontBold,
      color: rgb(0.2, 0.28, 0.38),
    }
  );
  page.drawText(
    "LabSync does not perform automated medical diagnosis. Upload signed final PDF after review.",
    {
      x: margin + 10,
      y: 68,
      size: 8,
      font: fontRegular,
      color: rgb(0.4, 0.46, 0.54),
    }
  );

  // Page Footers
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    p.drawText(
      `Generated ${toWinAnsiSafeText(meta.generatedAtIso)} | Draft v${meta.reportVersion} | Page ${idx + 1} of ${totalPages}`,
      {
        x: margin,
        y: 26,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.45, 0.52, 0.6),
      }
    );
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
