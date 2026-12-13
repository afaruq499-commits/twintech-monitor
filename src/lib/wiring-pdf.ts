import { wiringDocumentSchema, deserializeWiringDocument } from "./wiring-schema";
import {
  buildSheetFramePrimitives,
  CAD_SHEET_H,
  CAD_SHEET_W,
  computeSheetAutoFit,
} from "./wiring-sheet-frame";
import { getWirePrimitives } from "./wiring-routing";
import { getNodePrimitives } from "./wiring-symbols";
import type { CadPrimitive, WiringDocumentData, WiringSheet } from "./wiring-types";

export interface WiringExportOptions {
  monochrome?: boolean;
  autoFit?: boolean;
  includeTitleBlock?: boolean;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function collectSheetDrawingPrimitives(
  sheet: WiringSheet,
  monochrome: boolean
): CadPrimitive[] {
  const out: CadPrimitive[] = [];
  for (const w of sheet.wires) {
    out.push(...getWirePrimitives(w, sheet.nodes, monochrome));
  }
  for (const n of sheet.nodes) {
    out.push(...getNodePrimitives(n, monochrome));
  }
  return out;
}

function primitiveToSvg(p: CadPrimitive): string {
  switch (p.kind) {
    case "line": {
      const dash = p.dashed ? ` stroke-dasharray="4 3"` : "";
      return `<line x1="${p.x1.toFixed(2)}" y1="${p.y1.toFixed(2)}" x2="${p.x2.toFixed(2)}" y2="${p.y2.toFixed(2)}" stroke="${p.stroke || "#000000"}" stroke-width="${p.strokeWidth ?? 1.2}" stroke-linecap="round"${dash} />`;
    }
    case "rect": {
      const dash = p.dashed ? ` stroke-dasharray="5 3"` : "";
      const fill = p.fill && p.fill !== "none" ? p.fill : "none";
      const stroke = p.stroke && p.stroke !== "none" ? p.stroke : "none";
      return `<rect x="${p.x.toFixed(2)}" y="${p.y.toFixed(2)}" width="${p.width.toFixed(2)}" height="${p.height.toFixed(2)}" fill="${fill}" stroke="${stroke}" stroke-width="${p.strokeWidth ?? 1.2}"${dash} />`;
    }
    case "circle": {
      const fill = p.fill && p.fill !== "none" ? p.fill : "none";
      const stroke = p.stroke && p.stroke !== "none" ? p.stroke : "none";
      return `<circle cx="${p.cx.toFixed(2)}" cy="${p.cy.toFixed(2)}" r="${p.r.toFixed(2)}" fill="${fill}" stroke="${stroke}" stroke-width="${p.strokeWidth ?? 1.2}" />`;
    }
    case "polygon": {
      const pts = p.points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
      const fill = p.fill && p.fill !== "none" ? p.fill : "none";
      const stroke = p.stroke && p.stroke !== "none" ? p.stroke : "none";
      const dash = p.dashed ? ` stroke-dasharray="4 3"` : "";
      return p.closed === false
        ? `<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="${p.strokeWidth ?? 1.2}" stroke-linejoin="round" stroke-linecap="round"${dash} />`
        : `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${p.strokeWidth ?? 1.2}" stroke-linejoin="round"${dash} />`;
    }
    case "text": {
      const anchor = p.anchor || "start";
      const weight = p.fontWeight === "bold" ? "700" : "400";
      const rot = p.rotateDeg ? ` transform="rotate(${p.rotateDeg} ${p.x.toFixed(2)} ${p.y.toFixed(2)})"` : "";
      return `<text x="${p.x.toFixed(2)}" y="${p.y.toFixed(2)}" font-family="'Courier New', Helvetica, Arial, sans-serif" font-size="${p.fontSize}" font-weight="${weight}" text-anchor="${anchor}" fill="${p.color || "#000000"}"${rot}>${escapeXml(p.text)}</text>`;
    }
  }
}

/**
 * Menghasilkan markup SVG lengkap 1 sheet beserta Etiket Twintech (standar kertas 1188 x 840).
 */
export function generateWiringSheetSvg(
  doc: WiringDocumentData,
  sheetIndex: number,
  options: WiringExportOptions = {}
): string {
  const monochrome = options.monochrome ?? true;
  const autoFit = options.autoFit ?? true;
  const includeTitleBlock = options.includeTitleBlock ?? true;

  const sheet = doc.sheets[sheetIndex] || doc.sheets[0];
  const framePrims = includeTitleBlock
    ? buildSheetFramePrimitives(sheet, doc.titleBlock, doc.sheets.length)
    : [];
  const drawPrims = collectSheetDrawingPrimitives(sheet, monochrome);
  const fit = computeSheetAutoFit(sheet, autoFit);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CAD_SHEET_W} ${CAD_SHEET_H}" width="${CAD_SHEET_W}" height="${CAD_SHEET_H}">`,
    `<rect x="0" y="0" width="${CAD_SHEET_W}" height="${CAD_SHEET_H}" fill="#ffffff" />`,
    framePrims.map(primitiveToSvg).join("\n"),
    `<g transform="translate(${fit.tx.toFixed(2)}, ${fit.ty.toFixed(2)}) scale(${fit.scale.toFixed(4)})">`,
    drawPrims.map(primitiveToSvg).join("\n"),
    `</g>`,
    `</svg>`,
  ].join("\n");
}

// =====================================================================
// PURE TYPESCRIPT MULTI-PAGE VECTOR PDF GENERATOR (%PDF-1.4)
// =====================================================================

function hexToRgbTuple(hex: string | undefined): [number, number, number] {
  if (!hex || hex === "none" || !hex.startsWith("#")) return [0, 0, 0];
  const raw = hex.slice(1);
  if (raw.length === 3) {
    const r = parseInt(raw[0] + raw[0], 16) / 255;
    const g = parseInt(raw[1] + raw[1], 16) / 255;
    const b = parseInt(raw[2] + raw[2], 16) / 255;
    return [r, g, b];
  }
  if (raw.length === 6) {
    const r = parseInt(raw.slice(0, 2), 16) / 255;
    const g = parseInt(raw.slice(2, 4), 16) / 255;
    const b = parseInt(raw.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return [0, 0, 0];
}

function encodeWinAnsiString(text: string): string {
  // Normalisasi karakter teknis umum agar aman dicetak font PDF Helvetica/WinAnsi
  const normalized = text
    .replace(/\u2192/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/\u2014|\u2013/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/\u00d8/g, "Dia.")
    .replace(/[^\x20-\x7e\u00a0-\u00ff]/g, " ");

  let out = "";
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === "\\" || ch === "(" || ch === ")") {
      out += "\\" + ch;
    } else {
      out += ch;
    }
  }
  return out;
}

function approxHelveticaWidth(text: string, fontSize: number, bold: boolean): number {
  const avgRatio = bold ? 0.57 : 0.53;
  return text.length * fontSize * avgRatio;
}

function emitPrimitiveToPdfStream(
  p: CadPrimitive,
  scale: number,
  tx: number,
  ty: number
): string {
  const fx = (x: number) => (x * scale + tx).toFixed(2);
  const fy = (y: number) => (CAD_SHEET_H - (y * scale + ty)).toFixed(2);
  const fz = (v: number) => Math.max(0.45, v * scale).toFixed(2);

  switch (p.kind) {
    case "line": {
      const [r, g, b] = hexToRgbTuple(p.stroke || "#000000");
      const dashCmd = p.dashed ? "[4 3] 0 d " : "[] 0 d ";
      return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${fz(p.strokeWidth ?? 1.2)} w ${dashCmd}${fx(p.x1)} ${fy(p.y1)} m ${fx(p.x2)} ${fy(p.y2)} l S`;
    }
    case "rect": {
      const hasStroke = Boolean(p.stroke && p.stroke !== "none");
      const hasFill = Boolean(p.fill && p.fill !== "none");
      const [sr, sg, sb] = hexToRgbTuple(p.stroke);
      const [fr, fg, fb] = hexToRgbTuple(p.fill);
      const x = p.x * scale + tx;
      const w = p.width * scale;
      const h = p.height * scale;
      // Di PDF, rect y adalah sudut kiri bawah
      const yBottom = CAD_SHEET_H - (p.y * scale + ty + h);
      const dashCmd = p.dashed ? "[5 3] 0 d " : "[] 0 d ";
      const op = hasFill && hasStroke ? "B" : hasFill ? "f" : "S";
      return [
        hasStroke ? `${sr.toFixed(3)} ${sg.toFixed(3)} ${sb.toFixed(3)} RG ${fz(p.strokeWidth ?? 1.2)} w ${dashCmd}` : "",
        hasFill ? `${fr.toFixed(3)} ${fg.toFixed(3)} ${fb.toFixed(3)} rg ` : "",
        `${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${op}`,
      ].join("");
    }
    case "circle": {
      const cx = p.cx * scale + tx;
      const cy = CAD_SHEET_H - (p.cy * scale + ty);
      const r = p.r * scale;
      const k = 0.5522847498 * r;
      const hasStroke = Boolean(p.stroke && p.stroke !== "none");
      const hasFill = Boolean(p.fill && p.fill !== "none");
      const [sr, sg, sb] = hexToRgbTuple(p.stroke);
      const [fr, fg, fb] = hexToRgbTuple(p.fill);
      const op = hasFill && hasStroke ? "B" : hasFill ? "f" : "S";
      return [
        hasStroke ? `${sr.toFixed(3)} ${sg.toFixed(3)} ${sb.toFixed(3)} RG ${fz(p.strokeWidth ?? 1.2)} w [] 0 d ` : "",
        hasFill ? `${fr.toFixed(3)} ${fg.toFixed(3)} ${fb.toFixed(3)} rg ` : "",
        `${(cx + r).toFixed(2)} ${cy.toFixed(2)} m `,
        `${(cx + r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c `,
        `${(cx - k).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c `,
        `${(cx - r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c `,
        `${(cx + k).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c ${op}`,
      ].join("");
    }
    case "polygon": {
      if (p.points.length < 2) return "";
      const hasStroke = Boolean(p.stroke && p.stroke !== "none");
      const hasFill = p.closed !== false && Boolean(p.fill && p.fill !== "none");
      const [sr, sg, sb] = hexToRgbTuple(p.stroke);
      const [fr, fg, fb] = hexToRgbTuple(p.fill);
      const dashCmd = p.dashed ? "[4 3] 0 d " : "[] 0 d ";
      const pathParts = p.points.map(([px, py], i) => `${fx(px)} ${fy(py)} ${i === 0 ? "m" : "l"}`).join(" ");
      const closeAndOp = p.closed === false ? "S" : hasFill && hasStroke ? "h B" : hasFill ? "h f" : "h S";
      return [
        hasStroke ? `${sr.toFixed(3)} ${sg.toFixed(3)} ${sb.toFixed(3)} RG ${fz(p.strokeWidth ?? 1.2)} w ${dashCmd}` : "",
        hasFill ? `${fr.toFixed(3)} ${fg.toFixed(3)} ${fb.toFixed(3)} rg ` : "",
        `${pathParts} ${closeAndOp}`,
      ].join("");
    }
    case "text": {
      const txt = p.text.trim();
      if (!txt) return "";
      const bold = p.fontWeight === "bold";
      const fontRef = bold ? "/F2" : "/F1";
      const fSize = Math.max(4.5, p.fontSize * scale);
      const w = approxHelveticaWidth(txt, fSize, bold);
      let x = p.x * scale + tx;
      if (p.anchor === "middle") x -= w / 2;
      else if (p.anchor === "end") x -= w;
      const y = CAD_SHEET_H - (p.y * scale + ty);
      const [r, g, b] = hexToRgbTuple(p.color || "#000000");
      return `BT ${fontRef} ${fSize.toFixed(2)} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${encodeWinAnsiString(txt)}) Tj ET`;
    }
  }
}

/**
 * Menghasilkan file PDF Vektor multi-halaman asli (A3 Landscape 1188x840 pt)
 * dengan standar frame & Etiket PT. Twintech Precision.
 * 100% client-side/offline, tanpa popup blocker dan tajam di semua level zoom.
 */
export function exportWiringDocumentToPdfBytes(
  doc: WiringDocumentData,
  options: WiringExportOptions = {}
): Uint8Array {
  const monochrome = options.monochrome ?? true;
  const autoFit = options.autoFit ?? true;
  const includeTitleBlock = options.includeTitleBlock ?? true;

  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length; // 1-based PDF object ID
  };

  // Font standar PDF Type1 (terpasang di semua PDF viewer)
  const fontRegularId = addObj(
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`
  );
  const fontBoldId = addObj(
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`
  );

  // Placeholder ID #3 untuk Catalog, #4 untuk Pages
  const catalogId = addObj("");
  const pagesId = addObj("");
  const pageIds: number[] = [];

  for (const sheet of doc.sheets) {
    const framePrims = includeTitleBlock
      ? buildSheetFramePrimitives(sheet, doc.titleBlock, doc.sheets.length)
      : [];
    const drawPrims = collectSheetDrawingPrimitives(sheet, monochrome);
    const fit = computeSheetAutoFit(sheet, autoFit);

    const streamLines: string[] = [
      "1 J 1 j", // round cap & round join agar sudut CAD rapi
      ...framePrims.map((p) => emitPrimitiveToPdfStream(p, 1, 0, 0)),
      ...drawPrims.map((p) => emitPrimitiveToPdfStream(p, fit.scale, fit.tx, fit.ty)),
    ].filter(Boolean);

    const streamBody = streamLines.join("\n");
    const contentId = addObj(
      `<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${CAD_SHEET_W} ${CAD_SHEET_H}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  // Rakitan biner PDF + tabel xref byte-accurate
  const chunks: string[] = ["%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"];
  const offsets: number[] = [0];
  let byteCursor = chunks[0].length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteCursor);
    const entry = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    chunks.push(entry);
    byteCursor += entry.length;
  }

  const xrefOffset = byteCursor;
  const xrefLines = [
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`,
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, "0")} 00000 n \n`),
  ];
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(...xrefLines, trailer);

  const rawLatin = chunks.join("");
  const bytes = new Uint8Array(rawLatin.length);
  for (let i = 0; i < rawLatin.length; i++) {
    bytes[i] = rawLatin.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadWiringPdf(
  doc: WiringDocumentData,
  filename: string,
  options: WiringExportOptions = {}
): Uint8Array {
  const bytes = exportWiringDocumentToPdfBytes(doc, options);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: "application/pdf" });
  triggerFileDownload(blob, filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
  return bytes;
}

export function downloadWiringSvg(
  doc: WiringDocumentData,
  sheetIndex: number,
  filename: string,
  options: WiringExportOptions = {}
): void {
  const svg = generateWiringSheetSvg(doc, sheetIndex, options);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  triggerFileDownload(blob, filename.endsWith(".svg") ? filename : `${filename}.svg`);
}

export function downloadWiringJson(doc: WiringDocumentData, filename: string): void {
  const valid = wiringDocumentSchema.parse(doc);
  const blob = new Blob([JSON.stringify(valid, null, 2)], { type: "application/json;charset=utf-8" });
  triggerFileDownload(blob, filename.endsWith(".json") ? filename : `${filename}.wiring.json`);
}

export function importWiringJson(jsonText: string): WiringDocumentData {
  const parsed = JSON.parse(jsonText);
  const checked = wiringDocumentSchema.safeParse(parsed);
  if (checked.success) return checked.data;
  // Fallback kompatibel bila dokumen diedit manual
  if (parsed && Array.isArray(parsed.sheets)) {
    return deserializeWiringDocument(jsonText);
  }
  throw new Error("Format file JSON diagram wiring tidak valid.");
}
