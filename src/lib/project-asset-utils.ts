export const PROJECT_ASSET_TYPES = [
  "wiring_pdf",
  "plc_program",
  "hmi_program",
  "flowchart",
  "panel_layout",
  "plc_addresses",
] as const;

export type ProjectAssetType = (typeof PROJECT_ASSET_TYPES)[number];

export function isValidProjectAssetType(
  value: string | null
): value is ProjectAssetType {
  if (!value) return false;
  return (PROJECT_ASSET_TYPES as readonly string[]).includes(value);
}

export function decodeDataUri(
  dataUri: string
): { mimeType: string; buffer: Buffer } | null {
  if (!dataUri.startsWith("data:")) return null;
  const commaIdx = dataUri.indexOf(",");
  if (commaIdx === -1) return null;

  const header = dataUri.slice(5, commaIdx);
  const payload = dataUri.slice(commaIdx + 1);
  const parts = header
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
  const isBase64 = parts.some((part) => part.toLowerCase() === "base64");
  const rawMime =
    parts.length > 0 && parts[0].includes("/")
      ? parts[0].toLowerCase()
      : "application/octet-stream";

  try {
    const buffer = isBase64
      ? Buffer.from(payload, "base64")
      : Buffer.from(decodeURIComponent(payload), "utf8");
    return { mimeType: rawMime, buffer };
  } catch {
    return null;
  }
}

export function inferMimeTypeFromFileName(
  fileName?: string | null,
  fallback?: string
): string {
  const ext = fileName?.trim().toLowerCase().split(".").pop() ?? "";
  switch (ext) {
    case "pdf":
      return "application/pdf";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "svg":
      return "image/svg+xml";
    case "zip":
      return "application/zip";
    case "dwg":
      return "application/acad";
    case "dxf":
      return "application/dxf";
    default:
      return fallback && fallback.trim()
        ? fallback.trim()
        : "application/octet-stream";
  }
}

export function buildContentDisposition(
  fileName: string,
  mode: "inline" | "attachment"
): string {
  const sanitized = fileName
    .replace(/[\r\n"\\]/g, " ")
    .replace(/[/]+/g, "_")
    .replace(/\s+/g, " ")
    .trim();
  const safeName = sanitized || "download";
  const asciiSafe =
    safeName
      .replace(/[^\x20-\x7E]/g, "_")
      .replace(/["\\;]/g, "_")
      .trim() || "download";

  return `${mode}; filename="${asciiSafe}"; filename*=UTF-8''${encodeURIComponent(safeName)}`;
}

export function isSafeRedirectUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//") && !trimmed.startsWith("/\\");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
