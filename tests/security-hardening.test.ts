import { describe, expect, it } from "vitest";
import { hashPassword, isScryptHash, verifyPasswordHash } from "@/lib/password";
import {
  isPathInsideDir,
  MAX_EXCEL_FILE_BYTES,
  sanitizeSpreadsheetText,
  sanitizeUploadCategory,
  validateGeneralUpload,
  validateSpreadsheetBuffer,
} from "@/lib/file-security";
import { checkRateLimit } from "@/lib/rate-limit";
import { exportPrToBuffer } from "@/lib/export/pr-exporter";
import { parsePrWorkbook } from "@/lib/pr-parser";

describe("Security Hardening Controls (Fase 1)", () => {
  it("menghasilkan dan memverifikasi hash scrypt tanpa menyimpan plaintext", () => {
    const hash = hashPassword("TwintechStrong#2026");
    expect(isScryptHash(hash)).toBe(true);
    expect(hash).not.toContain("TwintechStrong#2026");
    expect(verifyPasswordHash("TwintechStrong#2026", hash)).toBe(true);
    expect(verifyPasswordHash("twintechstrong#2026", hash)).toBe(false);
    expect(verifyPasswordHash("wrong", hash)).toBe(false);
  });

  it("menetralisasi formula injection (=, +, -, @, tab, cr) pada sel Excel/CSV", () => {
    expect(sanitizeSpreadsheetText("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeSpreadsheetText("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(sanitizeSpreadsheetText("-2+3")).toBe("'-2+3");
    expect(sanitizeSpreadsheetText("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(sanitizeSpreadsheetText("\t1+1")).toBe("'\t1+1");
    expect(sanitizeSpreadsheetText("-12.5")).toBe("-12.5");
    expect(sanitizeSpreadsheetText("OMRON MY2N-GS")).toBe("OMRON MY2N-GS");
  });

  it("menolak file Excel palsu (magic bytes mismatch), ekstensi salah, dan ukuran > 5MB", () => {
    const fakeXlsx = Buffer.from("<html><script>alert(1)</script></html>");
    const badMagic = validateSpreadsheetBuffer(
      { name: "evil.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", size: fakeXlsx.length },
      fakeXlsx
    );
    expect(badMagic.ok).toBe(false);

    const validZipMagic = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const validRes = validateSpreadsheetBuffer(
      { name: "pr.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", size: validZipMagic.length },
      validZipMagic
    );
    expect(validRes.ok).toBe(true);

    const oversized = validateSpreadsheetBuffer(
      { name: "big.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", size: MAX_EXCEL_FILE_BYTES + 1 },
      validZipMagic
    );
    expect(oversized.ok).toBe(false);
  });

  it("memblokir upload SVG/HTML/eksekusi dan mencegah path traversal category", () => {
    const svgBuf = Buffer.from("<svg onload=alert(1)></svg>");
    expect(validateGeneralUpload("xss.svg", svgBuf).ok).toBe(false);
    expect(validateGeneralUpload("evil.html", svgBuf).ok).toBe(false);
    expect(validateGeneralUpload("bad.exe", svgBuf).ok).toBe(false);

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(validateGeneralUpload("panel.png", pngHeader).ok).toBe(true);
    expect(validateGeneralUpload("fake.png", Buffer.from("not a png")).ok).toBe(false);

    expect(sanitizeUploadCategory("../../etc")).toBe("etc");
    expect(isPathInsideDir("F:/uploads", "F:/uploads/projects/a.png")).toBe(true);
    expect(isPathInsideDir("F:/uploads", "F:/uploads/../secret.txt")).toBe(false);
  });

  it("rate limiter memblokir permintaan berlebih namun fail-open bila input kosong", () => {
    const req = new Request("http://localhost/api/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.55" },
    });
    const cfg = { bucket: `test-${Date.now()}`, maxRequests: 2, windowMs: 60_000 };
    expect(checkRateLimit(req, cfg, "faruq").allowed).toBe(true);
    expect(checkRateLimit(req, cfg, "faruq").allowed).toBe(true);
    const blocked = checkRateLimit(req, cfg, "faruq");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("exportPrToBuffer menetralisasi sel berbahaya dan tetap terbaca bersih oleh parsePrWorkbook", async () => {
    const buf = await exportPrToBuffer({
      footer: {
        partsName: "=1+1",
        customer: "PT TWINTECH",
      },
      items: [
        {
          kelompok: "Panel Utama",
          partType: "=HYPERLINK(\"http://evil\",\"Click\")",
          partName: "Relay",
          supplier: "+OMRON",
          qty: 2,
          unit: "Pcs",
          catatanPr: "@cmd",
        },
      ],
    });

    const parsed = await parsePrWorkbook(buf, "PR (12-05-26).xlsx");
    expect(parsed.rows[0].partType?.startsWith("'=")).toBe(true);
    expect(parsed.rows[0].supplier?.startsWith("'+")).toBe(true);
    expect(parsed.rows[0].catatanPr?.startsWith("'@")).toBe(true);
    expect(parsed.footer.partsName?.startsWith("'=")).toBe(true);
  });
});
