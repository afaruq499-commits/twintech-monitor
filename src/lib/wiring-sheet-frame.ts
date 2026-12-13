import type { CadPrimitive, WiringSheet, WiringTitleBlock } from "./wiring-types";
import { calculateContentBounds } from "./wiring-routing";

export const CAD_SHEET_W = 1188;
export const CAD_SHEET_H = 840;

// Area gambar aman di dalam frame (di atas Etiket title block)
export const CAD_DRAW_AREA = {
  x: 42,
  y: 42,
  width: CAD_SHEET_W - 84,
  height: 675,
};

/**
 * Menghasilkan frame & Etiket CAD standar PT. Twintech Precision
 * persis mengikuti format pada ketiga PDF referensi pengguna.
 */
export function buildSheetFramePrimitives(
  sheet: WiringSheet,
  tb: WiringTitleBlock,
  totalSheets: number
): CadPrimitive[] {
  const out: CadPrimitive[] = [];
  const W = CAD_SHEET_W;
  const H = CAD_SHEET_H;
  const ink = "#000000";

  // Border luar & dalam
  out.push({ kind: "rect", x: 14, y: 14, width: W - 28, height: H - 28, stroke: ink, fill: "none", strokeWidth: 0.9 });
  out.push({ kind: "rect", x: 28, y: 28, width: W - 56, height: H - 56, stroke: ink, fill: "none", strokeWidth: 1.7 });

  // Penanda zona kolom 0..9 di margin atas
  const colW = (W - 56) / 10;
  for (let i = 0; i < 10; i++) {
    const tx = 28 + i * colW + colW / 2;
    if (i > 0) {
      out.push({ kind: "line", x1: 28 + i * colW, y1: 14, x2: 28 + i * colW, y2: 28, stroke: ink, strokeWidth: 0.8 });
    }
    out.push({ kind: "text", x: tx, y: 24, text: String(i), fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
  }

  // Penanda zona baris A..F di margin kiri
  const rowH = (H - 56) / 6;
  const letters = ["A", "B", "C", "D", "E", "F"];
  for (let i = 0; i < 6; i++) {
    const ty = 28 + i * rowH + rowH / 2 + 2.5;
    if (i > 0) {
      out.push({ kind: "line", x1: 14, y1: 28 + i * rowH, x2: 28, y2: 28 + i * rowH, stroke: ink, strokeWidth: 0.8 });
    }
    out.push({ kind: "text", x: 21, y: ty, text: letters[i], fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
  }

  // ==================== ETIKET / TITLE BLOCK (KANAN BAWAH) ====================
  // Persis mengikuti standar gambar 3: Tabel Revisi (Kiri), Client+Meta (Tengah),
  // Title di Kanan Atas & Company+DWG No di Kanan Bawah.
  const bx = 335;
  const by = 716;
  const bw = W - 28 - bx; // 825px
  const bh = H - 28 - by; // 96px

  out.push({ kind: "rect", x: bx, y: by, width: bw, height: bh, stroke: ink, fill: "#ffffff", strokeWidth: 1.5 });

  // 1. KIRI: Tabel Revisi (x=335..555, w=220) -> 5 baris segitiga + 1 header bawah
  const revW = 220;
  out.push({ kind: "line", x1: bx + revW, y1: by, x2: bx + revW, y2: by + bh, stroke: ink, strokeWidth: 1.2 });

  const revRowH = bh / 6;
  const revCols = [bx + 32, bx + 142, bx + 186];
  revCols.forEach((rx) => {
    out.push({ kind: "line", x1: rx, y1: by, x2: rx, y2: by + bh, stroke: ink, strokeWidth: 0.7 });
  });
  for (let r = 1; r <= 5; r++) {
    const ry = by + r * revRowH;
    out.push({ kind: "line", x1: bx, y1: ry, x2: bx + revW, y2: ry, stroke: ink, strokeWidth: 0.7 });
  }

  // Segitiga Mark di 5 baris atas
  for (let r = 0; r < 5; r++) {
    const cyTri = by + r * revRowH + revRowH / 2;
    const tx = bx + 16;
    out.push({
      kind: "polygon",
      points: [[tx, cyTri - 5], [tx - 6, cyTri + 5], [tx + 6, cyTri + 5]],
      stroke: ink,
      fill: "none",
      strokeWidth: 0.9,
      closed: true,
    });
  }

  // Entri revisi aktif pada baris ke-5
  if (tb.revisionDesc || tb.revisionDate || tb.revisionSign) {
    const ryTxt = by + 4 * revRowH + 11.5;
    out.push({ kind: "text", x: bx + 38, y: ryTxt, text: tb.revisionDesc || "", fontSize: 6.2, color: ink });
    out.push({ kind: "text", x: bx + 164, y: ryTxt, text: tb.revisionDate || "", fontSize: 6.2, anchor: "middle", color: ink });
    out.push({ kind: "text", x: bx + 203, y: ryTxt, text: tb.revisionSign || "", fontSize: 6.2, anchor: "middle", color: ink });
  }

  // Header bawah tabel revisi
  const revFootY = by + 5 * revRowH + 11.5;
  out.push({ kind: "text", x: bx + 16, y: revFootY, text: "MARK", fontSize: 6, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: bx + 87, y: revFootY, text: "REVISION", fontSize: 6, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: bx + 164, y: revFootY, text: "DATE", fontSize: 6, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: bx + 203, y: revFootY, text: "SIGN", fontSize: 6, fontWeight: "bold", anchor: "middle", color: ink });

  // 2. TENGAH: Client & Machine (Atas) + Sheet/Designed/Drawn/Checked/Scale (Bawah)
  const midX = bx + revW;
  const midW = 285;
  out.push({ kind: "line", x1: midX + midW, y1: by, x2: midX + midW, y2: by + bh, stroke: ink, strokeWidth: 1.2 });

  const midSplitY = by + 48;
  out.push({ kind: "line", x1: midX, y1: midSplitY, x2: midX + midW, y2: midSplitY, stroke: ink, strokeWidth: 1.0 });

  out.push({ kind: "text", x: midX + 5, y: by + 10, text: "CLIENT", fontSize: 6, fontWeight: "bold", color: ink });
  const clientTxt = tb.client || "PT. CUSTOMER";
  out.push({ kind: "text", x: midX + midW / 2, y: by + 23, text: clientTxt, fontSize: 9.5, fontWeight: "bold", anchor: "middle", color: ink });
  // Garis bawah nama client persis seperti gambar 3
  const ulHalf = Math.min(midW / 2 - 14, Math.max(55, clientTxt.length * 3.1));
  out.push({ kind: "line", x1: midX + midW / 2 - ulHalf, y1: by + 27, x2: midX + midW / 2 + ulHalf, y2: by + 27, stroke: ink, strokeWidth: 0.8 });
  out.push({ kind: "text", x: midX + midW / 2, y: by + 40, text: (tb.machineName || "").toUpperCase(), fontSize: 8.5, anchor: "middle", color: ink });

  // 5 Kolom bawah tengah
  const subW = midW / 5;
  const hdrY = midSplitY + 14;
  out.push({ kind: "line", x1: midX, y1: hdrY, x2: midX + midW, y2: hdrY, stroke: ink, strokeWidth: 0.7 });

  const colMeta = [
    { lbl: "SHEET No.", topVal: `${sheet.sheetNo || "1"}/${totalSheets}`, botVal: "", split: false },
    { lbl: "DESIGNED BY", topVal: tb.designedBy || "-", botVal: "-", split: true },
    { lbl: "DRAWN BY", topVal: tb.drawnBy || "FR", botVal: tb.revisionDate || "", split: true },
    { lbl: "CHECKED BY", topVal: tb.checkedBy || "IV", botVal: "", split: true },
    { lbl: "SCALE", topVal: tb.scale || "NTSC", botVal: "", split: false },
  ];

  const subMidY = hdrY + (by + bh - hdrY) / 2;
  colMeta.forEach((col, i) => {
    const sx = midX + i * subW;
    if (i > 0) {
      out.push({ kind: "line", x1: sx, y1: midSplitY, x2: sx, y2: by + bh, stroke: ink, strokeWidth: 0.7 });
    }
    out.push({ kind: "text", x: sx + subW / 2, y: midSplitY + 9.5, text: col.lbl, fontSize: 5.2, fontWeight: "bold", anchor: "middle", color: ink });
    if (col.split) {
      out.push({ kind: "line", x1: sx, y1: subMidY, x2: sx + subW, y2: subMidY, stroke: ink, strokeWidth: 0.6 });
      out.push({ kind: "text", x: sx + subW / 2, y: hdrY + 11.5, text: col.topVal, fontSize: 6.8, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: sx + subW / 2, y: subMidY + 11.5, text: col.botVal, fontSize: 6.2, anchor: "middle", color: ink });
    } else {
      out.push({ kind: "text", x: sx + subW / 2, y: hdrY + 21, text: col.topVal, fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
    }
  });

  // 3. KANAN: Atas = TITLE, Bawah = PT. TWINTECH PRECISION (kiri) + DWG. No. (kanan)
  const rightX = midX + midW;
  const rightW = bx + bw - rightX; // 320px
  const rightSplitY = by + 48;
  out.push({ kind: "line", x1: rightX, y1: rightSplitY, x2: bx + bw, y2: rightSplitY, stroke: ink, strokeWidth: 1.0 });

  out.push({ kind: "text", x: rightX + 5, y: by + 10, text: "TITLE", fontSize: 6, fontWeight: "bold", color: ink });
  out.push({ kind: "text", x: rightX + rightW / 2, y: by + 24, text: (sheet.title || "OPERATIONAL PANEL LAYOUT").toUpperCase(), fontSize: 9, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: rightX + rightW / 2, y: by + 39, text: (sheet.subTitle || "GENERAL ARRANGEMENT").toUpperCase(), fontSize: 8, anchor: "middle", color: ink });

  const dwgSplitX = rightX + Math.round(rightW * 0.48);
  out.push({ kind: "line", x1: dwgSplitX, y1: rightSplitY, x2: dwgSplitX, y2: by + bh, stroke: ink, strokeWidth: 1.0 });

  // Kiri Bawah Kanan: PT. TWINTECH PRECISION / Automation Company
  out.push({ kind: "text", x: rightX + (dwgSplitX - rightX) / 2, y: rightSplitY + 21, text: tb.company || "PT. TWINTECH PRECISION", fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: rightX + (dwgSplitX - rightX) / 2, y: rightSplitY + 34, text: tb.companySub || "Automation Company", fontSize: 7, anchor: "middle", color: ink });

  // Kanan Bawah Kanan: DWG. No.
  out.push({ kind: "text", x: dwgSplitX + 5, y: rightSplitY + 10, text: "DWG. No.", fontSize: 6, fontWeight: "bold", color: ink });
  out.push({ kind: "text", x: dwgSplitX + (bx + bw - dwgSplitX) / 2, y: rightSplitY + 33, text: tb.dwgNo || "26-TWP-001", fontSize: 11.5, fontWeight: "bold", anchor: "middle", color: ink });

  return out;
}

export function computeSheetAutoFit(
  sheet: WiringSheet,
  autoFit = true
): { scale: number; tx: number; ty: number } {
  if (!autoFit || (sheet.nodes.length === 0 && sheet.wires.length === 0)) {
    return { scale: 1, tx: 0, ty: 0 };
  }

  const bounds = calculateContentBounds(sheet.nodes, sheet.wires);
  const pad = 22;
  const availW = CAD_DRAW_AREA.width - pad * 2;
  const availH = CAD_DRAW_AREA.height - pad * 2;

  const scaleX = availW / bounds.width;
  const scaleY = availH / bounds.height;
  const scale = Math.min(1.18, Math.max(0.35, Math.min(scaleX, scaleY)));

  const scaledW = bounds.width * scale;
  const scaledH = bounds.height * scale;

  const tx = CAD_DRAW_AREA.x + pad + (availW - scaledW) / 2 - bounds.minX * scale;
  const ty = CAD_DRAW_AREA.y + pad + (availH - scaledH) / 2 - bounds.minY * scale;

  return { scale, tx, ty };
}
