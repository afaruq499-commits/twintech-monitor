import path from "node:path";

export const MAX_EXCEL_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_EXCEL_ROWS = 5000;
export const MAX_UPLOAD_BYTES = 150 * 1024 * 1024; // 150 MB untuk berkas CAD/PLC proyek
export const MAX_IMAGE_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

const EXCEL_MIME_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/octet-stream",
  "text/csv",
  "application/csv",
  "text/plain",
  "",
]);

/**
 * Validasi file Excel/CSV unggahan berdasarkan ukuran, ekstensi, MIME, dan magic bytes.
 */
export function validateSpreadsheetBuffer(
  file: { name: string; type: string; size: number },
  buffer: Buffer,
  options: { allowCsv?: boolean; maxBytes?: number } = {}
): { ok: true; ext: ".xlsx" | ".xls" | ".csv" } | { ok: false; error: string } {
  const maxBytes = options.maxBytes ?? MAX_EXCEL_FILE_BYTES;
  const filename = (file.name || "").trim();
  const ext = path.extname(filename).toLowerCase();

  if (file.size <= 0 || buffer.length <= 0) {
    return { ok: false, error: "File unggahan kosong." };
  }
  if (file.size > maxBytes || buffer.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `Ukuran file terlalu besar (maksimal ${maxMb} MB).`,
    };
  }

  const allowedExts = options.allowCsv
    ? [".xlsx", ".xls", ".csv"]
    : [".xlsx", ".xls"];
  if (!allowedExts.includes(ext)) {
    return {
      ok: false,
      error: options.allowCsv
        ? "Format file harus .xlsx, .xls, atau .csv."
        : "Format file harus .xlsx atau .xls.",
    };
  }

  const mime = (file.type || "").toLowerCase().split(";")[0].trim();
  if (!EXCEL_MIME_TYPES.has(mime)) {
    return { ok: false, error: "Tipe MIME file Excel tidak valid." };
  }

  // Cek magic bytes
  if (ext === ".xlsx") {
    const isZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07);
    if (!isZip) {
      return {
        ok: false,
        error: "Isi file tidak sesuai format .xlsx yang valid (magic bytes mismatch).",
      };
    }
    return { ok: true, ext: ".xlsx" };
  }

  if (ext === ".xls") {
    const isOle2 =
      buffer.length >= 8 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0;
    // Toleransi beberapa file .xls XML Spreadsheet / HTML lama atau ZIP
    const isZip = buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
    if (!isOle2 && !isZip) {
      return {
        ok: false,
        error: "Isi file tidak sesuai format .xls yang valid.",
      };
    }
    return { ok: true, ext: ".xls" };
  }

  // .csv: pastikan bukan binary (tidak ada byte NUL 0x00)
  if (buffer.includes(0x00)) {
    return { ok: false, error: "File CSV mengandung byte biner yang tidak valid." };
  }
  return { ok: true, ext: ".csv" };
}

/**
 * Sanitasi sel string saat export Excel/CSV untuk mencegah Formula Injection
 * (=, +, -, @, tab, carriage return di awal nilai).
 * Catatan: tidak mengubah angka bertipe number atau nilai bertanda negatif numerik murni.
 */
export function sanitizeSpreadsheetText(value: string): string {
  if (!value) return value;
  const first = value.charAt(0);
  if (first === "=" || first === "+" || first === "@" || first === "\t" || first === "\r") {
    return `'${value}`;
  }
  if (first === "-" && !/^-\d+(\.\d+)?$/.test(value.trim())) {
    return `'${value}`;
  }
  return value;
}

export function sanitizeSpreadsheetNullable(
  value: string | null | undefined
): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return sanitizeSpreadsheetText(trimmed);
}

const IMAGE_MAGIC_CHECKERS: Record<string, (buf: Buffer) => boolean> = {
  ".png": (b) =>
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47,
  ".jpg": (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  ".jpeg": (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  ".gif": (b) => b.length >= 6 && b.subarray(0, 4).toString("ascii") === "GIF8",
  ".webp": (b) =>
    b.length >= 12 &&
    b.subarray(0, 4).toString("ascii") === "RIFF" &&
    b.subarray(8, 12).toString("ascii") === "WEBP",
  ".bmp": (b) => b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d,
  ".pdf": (b) => b.length >= 5 && b.subarray(0, 5).toString("ascii") === "%PDF-",
};

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".pdf",
  ".dwg",
  ".dxf",
  ".zip",
  ".rar",
  ".7z",
  ".json",
  ".kpr",
  ".vfx",
  ".gtx",
  ".gtn",
]);

export function validateGeneralUpload(
  filename: string,
  buffer: Buffer,
  options: { imageOnly?: boolean; maxBytes?: number } = {}
): { ok: true; ext: string } | { ok: false; error: string } {
  const maxBytes = options.maxBytes ?? MAX_UPLOAD_BYTES;
  if (buffer.length <= 0) {
    return { ok: false, error: "File unggahan kosong." };
  }
  if (buffer.length > maxBytes) {
    return {
      ok: false,
      error: `Ukuran file terlalu besar (maksimal ${Math.round(maxBytes / (1024 * 1024))} MB).`,
    };
  }

  const ext = path.extname(filename).toLowerCase();
  if (options.imageOnly) {
    const imgExts = [".png", ".jpg", ".jpeg", ".webp", ".bmp"];
    if (!imgExts.includes(ext)) {
      return {
        ok: false,
        error: "Berkas bukan format gambar PNG, JPG, WebP, atau BMP yang valid.",
      };
    }
  } else if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: `Ekstensi berkas "${ext || "(tanpa ekstensi)"}" tidak diizinkan untuk keamanan.`,
    };
  }

  const checker = IMAGE_MAGIC_CHECKERS[ext];
  if (checker && !checker(buffer)) {
    return {
      ok: false,
      error: `Isi file tidak cocok dengan format ${ext.toUpperCase()} yang valid.`,
    };
  }

  if (ext === ".zip") {
    const isZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b;
    if (!isZip) {
      return { ok: false, error: "File ZIP tidak valid." };
    }
  }

  return { ok: true, ext };
}

export function sanitizeUploadCategory(rawCategory: string | null | undefined): string {
  const clean = (rawCategory || "projects")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 40);
  return clean || "projects";
}

export function isPathInsideDir(rootDir: string, candidatePath: string): boolean {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedCandidate = path.resolve(candidatePath);
  return (
    resolvedCandidate === resolvedRoot ||
    resolvedCandidate.startsWith(`${resolvedRoot}${path.sep}`)
  );
}
