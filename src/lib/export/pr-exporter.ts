import ExcelJS from "exceljs";
import {
  sanitizeSpreadsheetNullable,
  sanitizeSpreadsheetText,
} from "@/lib/file-security";

export type PrNoteCategory =
  | "NEW PROJECT"
  | "INVENTORY"
  | "EXPENSES"
  | "NON INVENTORY";

export interface ExportPrHeaderInfo {
  department?: string | null;
  noteCategory?: PrNoteCategory | null;
  prepared?: string | null;
  checked?: string | null;
  purchasing?: string | null;
  approved?: string | null;
  tanggalPr?: string | null; // YYYY-MM-DD opsional
}

export interface ExportPrFooterInfo {
  partsName?: string | null;
  partsNumber?: string | null;
  jobNumber?: string | null;
  customer?: string | null;
}

export interface ExportPrItemInput {
  kelompok: string;
  noPr?: string | null;
  partType: string;
  partName: string;
  supplier?: string | null;
  qty: number;
  unit?: string | null;
  catatanPr?: string | null;
  tanggalPakai?: string | null; // YYYY-MM-DD
  hargaSatuan?: number | null;
  total?: number | null;
}

export interface ExportPrWorkbookInput {
  header?: ExportPrHeaderInfo;
  footer?: ExportPrFooterInfo;
  items: ExportPrItemInput[];
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

function applyBoxBorder(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number
) {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      ws.getCell(r, c).border = {
        top: r === r1 ? { style: "thin" } : undefined,
        bottom: r === r2 ? { style: "thin" } : undefined,
        left: c === c1 ? { style: "thin" } : undefined,
        right: c === c2 ? { style: "thin" } : undefined,
      };
    }
  }
}

function applyAllThinBorders(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number
) {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      ws.getCell(r, c).border = THIN_BORDER;
    }
  }
}

/**
 * Membangun nama file PR standar sesuai konvensi File 1:
 * PURCHASE REQUISITION - <NAMA PROYEK> (<MM-DD-YY>).xlsx
 */
export function buildPrExportFilename(
  projectName: string,
  isoDate?: string | null
): string {
  const cleanName =
    projectName
      .trim()
      .toUpperCase()
      .replace(/[\\/*?:[\]"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() || "PROJECT";

  let datePart = "";
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const [yyyy, mm, dd] = isoDate.split("-");
    datePart = ` (${mm}-${dd}-${yyyy.slice(2)})`;
  } else {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const yy = String(now.getFullYear()).slice(2);
    datePart = ` (${mm}-${dd}-${yy})`;
  }

  return `PURCHASE REQUISITION - ${cleanName}${datePart}.xlsx`;
}

/**
 * Mengekspor daftar komponen ke buffer Excel (.xlsx) sesuai template standar
 * PURCHASE REQUISITION (12 kolom A..L, minimal 56 baris bernomor) dan
 * tetap 100% kompatibel untuk di-import kembali melalui parser PR.
 */
const MIN_PR_DATA_ROWS = 56;

export async function exportPrToBuffer(
  input: ExportPrWorkbookInput
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1", {
    pageSetup: {
      paperSize: 9, // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.5,
        right: 0.5,
        top: 0.6,
        bottom: 0.6,
        header: 0.3,
        footer: 0.3,
      },
    },
  });

  // Lebar kolom A..L (12 kolom sesuai template resmi PR)
  const colWidths = [
    4.5, // A: NO.
    34.66, // B: PART TYPE (1)
    17.33, // C: PART TYPE (2)
    12.66, // D: PARTS NAME (1)
    4.44, // E: PARTS NAME (2)
    21.33, // F: PARTS NAME (3)
    15, // G: DESCRIPTION (Merek / Supplier)
    8, // H: QTY
    8, // I: Unit
    11, // J: NOTE (1)
    35, // K: NOTE (2)
    14, // L: DATE OF USE
  ];
  colWidths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  for (let r = 1; r <= 8; r++) {
    ws.getRow(r).height = r === 8 ? 18 : 16;
  }

  // ==================== BARIS 1-2: JUDUL UTAMA ====================
  ws.mergeCells("A1:L2");
  applyBoxBorder(ws, 1, 1, 2, 12);
  const titleCell = ws.getCell("A1");
  titleCell.value = "PURCHASE REQUISITION";
  titleCell.font = { name: "Arial", size: 18, bold: true };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };

  // ==================== BARIS 3: HEADER KOTAK TANDA TANGAN ====================
  ws.mergeCells("A3:B3");
  ws.mergeCells("C3:F3");
  ws.mergeCells("H3:J3");

  const headerBoxes: { addr: string; label: string; r1: number; c1: number; r2: number; c2: number }[] = [
    { addr: "A3", label: "DEPARTMENT", r1: 3, c1: 1, r2: 3, c2: 2 },
    { addr: "C3", label: "NOTE", r1: 3, c1: 3, r2: 3, c2: 6 },
    { addr: "G3", label: "PREPARED", r1: 3, c1: 7, r2: 3, c2: 7 },
    { addr: "H3", label: "CHECKED", r1: 3, c1: 8, r2: 3, c2: 10 },
    { addr: "K3", label: "PURCHASING", r1: 3, c1: 11, r2: 3, c2: 11 },
    { addr: "L3", label: "APPROVED", r1: 3, c1: 12, r2: 3, c2: 12 },
  ];

  for (const hb of headerBoxes) {
    applyBoxBorder(ws, hb.r1, hb.c1, hb.r2, hb.c2);
    const cell = ws.getCell(hb.addr);
    cell.value = hb.label;
    cell.font = { name: "Arial", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  // ==================== BARIS 4-7: ISI DEPARTMENT, NOTE, TANDA TANGAN ====================
  const hdr = input.header ?? {};
  const activeNoteCategory = hdr.noteCategory ?? "NEW PROJECT";

  // DEPARTMENT (A4:B7)
  ws.mergeCells("A4:B7");
  applyBoxBorder(ws, 4, 1, 7, 2);
  const deptCell = ws.getCell("A4");
  deptCell.value = sanitizeSpreadsheetText(
    (hdr.department ?? "ENGINEERING").trim() || "ENGINEERING"
  );
  deptCell.font = { name: "Arial", size: 10, bold: true };
  deptCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };

  // 4 Kotak Kategori NOTE
  const noteBoxes: {
    merge: string;
    addr: string;
    label: PrNoteCategory;
    r1: number;
    c1: number;
    r2: number;
    c2: number;
  }[] = [
    { merge: "C4:E5", addr: "C4", label: "NEW PROJECT", r1: 4, c1: 3, r2: 5, c2: 5 },
    { merge: "F4:F5", addr: "F4", label: "INVENTORY", r1: 4, c1: 6, r2: 5, c2: 6 },
    { merge: "C6:E7", addr: "C6", label: "EXPENSES", r1: 6, c1: 3, r2: 7, c2: 5 },
    { merge: "F6:F7", addr: "F6", label: "NON INVENTORY", r1: 6, c1: 6, r2: 7, c2: 6 },
  ];

  for (const nb of noteBoxes) {
    ws.mergeCells(nb.merge);
    applyBoxBorder(ws, nb.r1, nb.c1, nb.r2, nb.c2);
    const c = ws.getCell(nb.addr);
    c.value = nb.label;
    c.font = { name: "Arial", size: 10, bold: true };
    c.alignment = { horizontal: "center", vertical: "middle" };
    if (activeNoteCategory === nb.label) {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFF2CC" },
      };
    }
  }

  // Kotak Tanda Tangan (Baris 4-6) & Sub-kotak Tanggal (Baris 7)
  ws.mergeCells("G4:G6");
  applyBoxBorder(ws, 4, 7, 6, 7);
  ws.getCell("G4").value = sanitizeSpreadsheetNullable(hdr.prepared);
  ws.getCell("G4").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("G4").alignment = { horizontal: "center", vertical: "middle", wrapText: true };

  ws.mergeCells("H4:J6");
  applyBoxBorder(ws, 4, 8, 6, 10);
  ws.getCell("H4").value = sanitizeSpreadsheetNullable(hdr.checked);
  ws.getCell("H4").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("H4").alignment = { horizontal: "center", vertical: "middle", wrapText: true };

  ws.mergeCells("K4:K6");
  applyBoxBorder(ws, 4, 11, 6, 11);
  ws.getCell("K4").value = sanitizeSpreadsheetNullable(hdr.purchasing);
  ws.getCell("K4").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("K4").alignment = { horizontal: "center", vertical: "middle", wrapText: true };

  ws.mergeCells("L4:L6");
  applyBoxBorder(ws, 4, 12, 6, 12);
  ws.getCell("L4").value = sanitizeSpreadsheetNullable(hdr.approved);
  ws.getCell("L4").font = { name: "Arial", size: 10, bold: true };
  ws.getCell("L4").alignment = { horizontal: "center", vertical: "middle", wrapText: true };

  // Baris 7 (sub-kotak tanda tangan & tanggal PR)
  ws.mergeCells("H7:J7");
  applyBoxBorder(ws, 7, 7, 7, 7);
  applyBoxBorder(ws, 7, 8, 7, 10);
  applyBoxBorder(ws, 7, 11, 7, 11);
  applyBoxBorder(ws, 7, 12, 7, 12);
  if (hdr.tanggalPr) {
    const g7 = ws.getCell("G7");
    if (/^\d{4}-\d{2}-\d{2}$/.test(hdr.tanggalPr.trim())) {
      g7.value = new Date(`${hdr.tanggalPr.trim()}T00:00:00.000Z`);
      g7.numFmt = "yyyy-mm-dd";
    } else {
      g7.value = hdr.tanggalPr;
    }
    g7.font = { name: "Arial", size: 9 };
    g7.alignment = { horizontal: "center", vertical: "middle" };
  }

  // ==================== BARIS 8: HEADER TABEL KOMPONEN (A..L) ====================
  ws.mergeCells("B8:C8");
  ws.mergeCells("D8:F8");
  ws.mergeCells("J8:K8");
  applyAllThinBorders(ws, 8, 1, 8, 12);

  const tableHeaders: { addr: string; text: string }[] = [
    { addr: "A8", text: "NO." },
    { addr: "B8", text: "PART TYPE" },
    { addr: "D8", text: "PARTS NAME" },
    { addr: "G8", text: "DESCRIPTION" },
    { addr: "H8", text: "QTY" },
    { addr: "I8", text: "Unit" },
    { addr: "J8", text: "NOTE" },
    { addr: "L8", text: "DATE OF USE" },
  ];

  for (const th of tableHeaders) {
    const c = ws.getCell(th.addr);
    c.value = th.text;
    c.font = { name: "Arial", size: 10, bold: true };
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
  }

  // ==================== BARIS 9+: DATA KOMPONEN + BARIS KOSONG BERNOMOR ====================
  // Urutkan per kelompok berdasarkan urutan kemunculan pertama tanpa memutus penomoran tabel
  const groupOrder: string[] = [];
  const groupedMap = new Map<string, ExportPrItemInput[]>();
  for (const item of input.items) {
    const grp = (item.kelompok || "Panel Utama").trim() || "Panel Utama";
    if (!groupedMap.has(grp)) {
      groupOrder.push(grp);
      groupedMap.set(grp, []);
    }
    groupedMap.get(grp)!.push(item);
  }

  const orderedRows: { item: ExportPrItemInput; grpName: string; isFirstInGroup: boolean }[] = [];
  for (const grpName of groupOrder) {
    const grpItems = groupedMap.get(grpName) ?? [];
    grpItems.forEach((item, idxInGrp) => {
      orderedRows.push({
        item,
        grpName,
        isFirstInGroup: idxInGrp === 0,
      });
    });
  }

  let currentRow = 9;
  const totalTableRows = Math.max(orderedRows.length, MIN_PR_DATA_ROWS);

  for (let i = 0; i < totalTableRows; i++) {
    const r = currentRow++;
    const seqNo = i + 1;
    const entry = orderedRows[i];

    ws.mergeCells(`B${r}:C${r}`);
    ws.mergeCells(`D${r}:F${r}`);
    ws.mergeCells(`J${r}:K${r}`);
    applyAllThinBorders(ws, r, 1, r, 12);

    // A: NO. (berurutan 1..N dan dilanjut baris kosong sampai minimal 56)
    const noCell = ws.getCell(r, 1);
    noCell.value = seqNo;
    noCell.font = { name: "Arial", size: 10 };
    noCell.alignment = { horizontal: "center", vertical: "middle" };

    if (!entry) {
      ws.getRow(r).height = 16;
      continue;
    }

    const { item, grpName, isFirstInGroup } = entry;
    const needsTallerRow =
      item.partType.trim().length > 40 ||
      item.partName.trim().length > 34 ||
      (item.catatanPr?.trim().length ?? 0) > 40;
    ws.getRow(r).height = needsTallerRow ? 24 : 18;

    // Simpan nama kelompok di note sel kolom A baris pertama kelompok agar round-trip import akurat
    if (isFirstInGroup) {
      noCell.note = `Kelompok: ${grpName}`;
    }

    // B:C PART TYPE
    const typeCell = ws.getCell(r, 2);
    typeCell.value = sanitizeSpreadsheetText(item.partType.trim());
    typeCell.font = { name: "Arial", size: 10 };
    typeCell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };

    // D:F PARTS NAME
    const nameCell = ws.getCell(r, 4);
    nameCell.value = sanitizeSpreadsheetText(item.partName.trim());
    nameCell.font = { name: "Arial", size: 10 };
    nameCell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };

    // G: DESCRIPTION (Merek / Supplier)
    const descCell = ws.getCell(r, 7);
    descCell.value = sanitizeSpreadsheetNullable(item.supplier);
    descCell.font = { name: "Arial", size: 10 };
    descCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };

    // H: QTY
    const qtyVal = Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 1;
    const qtyCell = ws.getCell(r, 8);
    qtyCell.value = qtyVal;
    qtyCell.font = { name: "Arial", size: 10 };
    qtyCell.alignment = { horizontal: "center", vertical: "middle" };

    // I: Unit
    const unitCell = ws.getCell(r, 9);
    unitCell.value = sanitizeSpreadsheetText(item.unit?.trim() || "Pcs");
    unitCell.font = { name: "Arial", size: 10 };
    unitCell.alignment = { horizontal: "center", vertical: "middle" };

    // J:K NOTE
    const noteCell = ws.getCell(r, 10);
    noteCell.value = sanitizeSpreadsheetNullable(item.catatanPr);
    noteCell.font = { name: "Arial", size: 10 };
    noteCell.alignment = {
      horizontal: "left",
      vertical: "middle",
      wrapText: true,
    };

    // L: DATE OF USE
    const dateCell = ws.getCell(r, 12);
    if (item.tanggalPakai && /^\d{4}-\d{2}-\d{2}$/.test(item.tanggalPakai)) {
      dateCell.value = new Date(`${item.tanggalPakai}T00:00:00.000Z`);
      dateCell.numFmt = "yyyy-mm-dd";
    } else {
      dateCell.value = null;
    }
    dateCell.font = { name: "Arial", size: 10 };
    dateCell.alignment = { horizontal: "center", vertical: "middle" };
  }

  // ==================== FOOTER: PARTS NAME, PARTS NUMBER, JOB NUMBER, CUSTOMER ====================
  const ftr = input.footer ?? {};
  const footerStart = currentRow;
  const footerRows: { label: string; value: string | null }[] = [
    { label: " PARTS NAME", value: sanitizeSpreadsheetNullable(ftr.partsName) },
    { label: " PARTS NUMBER", value: sanitizeSpreadsheetNullable(ftr.partsNumber) },
    { label: " JOB NUMBER", value: sanitizeSpreadsheetNullable(ftr.jobNumber) },
    { label: " CUSTOMER", value: sanitizeSpreadsheetNullable(ftr.customer) },
  ];

  footerRows.forEach((fr, idx) => {
    const r = footerStart + idx;
    ws.getRow(r).height = 16;
    ws.mergeCells(`A${r}:C${r}`);
    ws.mergeCells(`D${r}:G${r}`);
    applyBoxBorder(ws, r, 1, r, 3);
    applyBoxBorder(ws, r, 4, r, 7);

    const lblCell = ws.getCell(r, 1);
    lblCell.value = fr.label;
    lblCell.font = { name: "Arial", size: 10, bold: true };
    lblCell.alignment = { horizontal: "left", vertical: "middle" };

    const valCell = ws.getCell(r, 4);
    valCell.value = fr.value;
    valCell.font = { name: "Arial", size: 10 };
    valCell.alignment = { horizontal: "left", vertical: "middle" };
  });

  // Kotak kanan footer H..L
  ws.mergeCells(`H${footerStart}:L${footerStart + 3}`);
  applyBoxBorder(ws, footerStart, 8, footerStart + 3, 12);

  ws.pageSetup.printArea = `A1:L${footerStart + 3}`;

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
