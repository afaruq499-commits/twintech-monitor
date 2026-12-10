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
  // Lebar total blok etiket: x=335..1160 (total 825px), tinggi y=724..812 (88px)
  const bx = 335;
  const by = 724;
  const bw = W - 28 - bx;
  const bh = H - 28 - by;

  out.push({ kind: "rect", x: bx, y: by, width: bw, height: bh, stroke: ink, fill: "#ffffff", strokeWidth: 1.4 });

  // Bagian 1 (Kiri): Tabel Revisi (x=335..565, w=230)
  const revW = 230;
  out.push({ kind: "line", x1: bx + revW, y1: by, x2: bx + revW, y2: by + bh, stroke: ink, strokeWidth: 1.1 });

  // 4 baris tabel revisi: 3 baris entri + 1 header bawah
  const revRowH = bh / 4;
  const revCols = [bx + 36, bx + 150, bx + 195];
  revCols.forEach((rx) => {
    out.push({ kind: "line", x1: rx, y1: by, x2: rx, y2: by + bh, stroke: ink, strokeWidth: 0.7 });
  });
  for (let r = 1; r <= 3; r++) {
    const ry = by + r * revRowH;
    out.push({ kind: "line", x1: bx, y1: ry, x2: bx + revW, y2: ry, stroke: ink, strokeWidth: 0.7 });
  }
  // Segitiga revisi & baris aktif (baris ke-3 dari atas)
  const activeRevY = by + 2 * revRowH + 14;
  out.push({ kind: "text", x: bx + 18, y: activeRevY, text: tb.revisionMark || "0", fontSize: 7, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: bx + 42, y: activeRevY, text: tb.revisionDesc || "ISSUED APPROVAL", fontSize: 6.5, color: ink });
  out.push({ kind: "text", x: bx + 172, y: activeRevY, text: tb.revisionDate || "", fontSize: 6.5, anchor: "middle", color: ink });
  out.push({ kind: "text", x: bx + 212, y: activeRevY, text: tb.revisionSign || "", fontSize: 6.5, anchor: "middle", color: ink });

  // Header bawah tabel revisi
  const revFootY = by + 3 * revRowH + 14;
  out.push({ kind: "text", x: bx + 18, y: revFootY, text: "MARK", fontSize: 6.5, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: bx + 93, y: revFootY, text: "REVISION", fontSize: 6.5, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: bx + 172, y: revFootY, text: "DATE", fontSize: 6.5, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: bx + 212, y: revFootY, text: "SIGN", fontSize: 6.5, fontWeight: "bold", anchor: "middle", color: ink });

  // Bagian 2 (Tengah): Client, Machine, Sheet/Drawn/Checked/Scale (x=565..820, w=255)
  const midX = bx + revW;
  const midW = 255;
  out.push({ kind: "line", x1: midX + midW, y1: by, x2: midX + midW, y2: by + bh, stroke: ink, strokeWidth: 1.1 });
  // Baris pemisah Client/Machine vs Sheet/Drawn/Checked/Scale
  const midSplitY = by + 44;
  out.push({ kind: "line", x1: midX, y1: midSplitY, x2: midX + midW, y2: midSplitY, stroke: ink, strokeWidth: 0.9 });

  out.push({ kind: "text", x: midX + 5, y: by + 11, text: "CLIENT", fontSize: 6.2, fontWeight: "bold", color: ink });
  out.push({ kind: "text", x: midX + midW / 2, y: by + 23, text: (tb.client || "").toUpperCase(), fontSize: 9.5, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: midX + midW / 2, y: by + 37, text: (tb.machineName || "").toUpperCase(), fontSize: 8.5, anchor: "middle", color: ink });

  // Sub-kotak Sheet No | Designed By | Drawn By | Checked By | Scale
  const subLabels = ["SHEET No.", "DESIGNED", "DRAWN BY", "CHECKED", "SCALE"];
  const subVals = [
    `${sheet.sheetNo || "1"}/${totalSheets}`,
    tb.designedBy || "-",
    tb.drawnBy || "ENG",
    tb.checkedBy || "IV",
    tb.scale || "NTSC",
  ];
  const subW = midW / 5;
  out.push({ kind: "line", x1: midX, y1: midSplitY + 14, x2: midX + midW, y2: midSplitY + 14, stroke: ink, strokeWidth: 0.7 });
  subLabels.forEach((lbl, i) => {
    const sx = midX + i * subW;
    if (i > 0) {
      out.push({ kind: "line", x1: sx, y1: midSplitY, x2: sx, y2: by + bh, stroke: ink, strokeWidth: 0.7 });
    }
    out.push({ kind: "text", x: sx + subW / 2, y: midSplitY + 10, text: lbl, fontSize: 5.5, fontWeight: "bold", anchor: "middle", color: ink });
    out.push({ kind: "text", x: sx + subW / 2, y: midSplitY + 32, text: subVals[i], fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
  });

  // Bagian 3 (Company Logo Box): x=820..955 (w=135)
  const compX = midX + midW;
  const compW = 135;
  out.push({ kind: "line", x1: compX + compW, y1: by, x2: compX + compW, y2: by + bh, stroke: ink, strokeWidth: 1.1 });
  out.push({ kind: "text", x: compX + compW / 2, y: by + 40, text: tb.company || "PT. TWINTECH PRECISION", fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: compX + compW / 2, y: by + 54, text: tb.companySub || "Automation Company", fontSize: 7, anchor: "middle", color: ink });

  // Bagian 4 (Kanan): TITLE & DWG No. (x=955..1160)
  const rightX = compX + compW;
  const rightW = bx + bw - rightX;
  const titleSplitY = by + 44;
  out.push({ kind: "line", x1: rightX, y1: titleSplitY, x2: bx + bw, y2: titleSplitY, stroke: ink, strokeWidth: 0.9 });

  out.push({ kind: "text", x: rightX + 5, y: by + 11, text: "TITLE", fontSize: 6.2, fontWeight: "bold", color: ink });
  out.push({ kind: "text", x: rightX + rightW / 2, y: by + 24, text: (sheet.title || "WIRING DIAGRAM").toUpperCase(), fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
  out.push({ kind: "text", x: rightX + rightW / 2, y: by + 37, text: (sheet.subTitle || "GENERAL ARRANGEMENT").toUpperCase(), fontSize: 7.2, anchor: "middle", color: ink });

  out.push({ kind: "text", x: rightX + 5, y: titleSplitY + 11, text: "DWG. No.", fontSize: 6.2, fontWeight: "bold", color: ink });
  out.push({ kind: "text", x: rightX + rightW / 2, y: titleSplitY + 32, text: tb.dwgNo || "26-TWP-001", fontSize: 11, fontWeight: "bold", anchor: "middle", color: ink });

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
