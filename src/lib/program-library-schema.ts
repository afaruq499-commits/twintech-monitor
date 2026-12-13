import { z } from "zod";
import {
  PROGRAM_LIBRARY_META_KIND,
  PROGRAM_LIBRARY_PAYLOAD_KIND,
  type FbPinDefinition,
  type PlcPlatformId,
  type ProgramCategoryId,
  type ProgramLibraryMeta,
  type ProgramLibraryPayload,
} from "./program-library-types";

export const MAX_PROGRAM_BINARY_BYTES = 4 * 1024 * 1024; // 4 MB aman di bawah limit Vercel Serverless 4.5 MB

export const PROGRAM_CATEGORIES: ReadonlyArray<{
  id: ProgramCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "servo_motion",
    label: "Servo & Motion Axis",
    shortLabel: "Servo / Motion",
    description: "FB pengendalian servo Misumi, Oriental Motor AZ, MR-J4, pulse & RS-485.",
  },
  {
    id: "pneumatic",
    label: "Pneumatic & Silinder",
    shortLabel: "Pneumatic",
    description: "FB silinder solenoid 2-reed, jam alarm, dan gripper manual/auto.",
  },
  {
    id: "comm_sensor",
    label: "Komunikasi & Sensor",
    shortLabel: "Komunikasi",
    description: "Handshake Keyence Vision/Laser, barcode scanner, dan Modbus RTU.",
  },
  {
    id: "safety_standard",
    label: "Safety & Standard Sequencer",
    shortLabel: "Safety & Cycle",
    description: "Safety G9SA, tower lamp/buzzer manager, dan template auto-cycle step.",
  },
  {
    id: "hmi_project",
    label: "Project Utuh & HMI",
    shortLabel: "HMI / Full",
    description: "Template project lengkap PLC/HMI siap pakai untuk lini mesin standar.",
  },
];

export const PLC_PLATFORMS: ReadonlyArray<{
  id: PlcPlatformId;
  label: string;
  shortLabel: string;
  badgeClass: string;
  extensions: string[];
}> = [
  {
    id: "mitsubishi_gx3",
    label: "Mitsubishi GX Works3 (iQ-F / FX5U / iQ-R)",
    shortLabel: "GX Works3",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-300",
    extensions: [".gx3", ".sul", ".msl", ".csv"],
  },
  {
    id: "mitsubishi_gx2",
    label: "Mitsubishi GX Works2 (FX3U / Q-Series)",
    shortLabel: "GX Works2",
    badgeClass: "bg-red-50 text-red-700 border-red-300",
    extensions: [".gx2", ".gxw", ".asw"],
  },
  {
    id: "keyence_kv",
    label: "Keyence KV STUDIO (KV-8000 / KV-Nano)",
    shortLabel: "KV STUDIO",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
    extensions: [".kvp", ".kvs", ".kvd", ".kvr", ".kvz"],
  },
  {
    id: "panasonic_fpwin",
    label: "Panasonic Control FPWIN Pro / GR",
    shortLabel: "FPWIN",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-300",
    extensions: [".p7", ".pro", ".kpr", ".fp", ".fpe"],
  },
  {
    id: "omron_sysmac",
    label: "Omron Sysmac Studio / CX-Programmer",
    shortLabel: "Omron",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-300",
    extensions: [".smc2", ".cxp", ".slb"],
  },
  {
    id: "fatek_winpro",
    label: "Fatek WinProladder / UpperLogic",
    shortLabel: "Fatek",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
    extensions: [".fkg", ".pms", ".pro"],
  },
  {
    id: "siemens_tia",
    label: "Siemens TIA Portal (S7-1200 / S7-1500)",
    shortLabel: "TIA Portal",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-300",
    extensions: [".scl", ".ap16", ".ap17", ".ap18", ".zap16"],
  },
  {
    id: "universal_iec",
    label: "IEC 61131-3 Universal (ST / PLCopen XML)",
    shortLabel: "Universal IEC",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-300",
    extensions: [".st", ".xml", ".zip"],
  },
];

export const PLC_PLATFORM_MAP: Record<PlcPlatformId, (typeof PLC_PLATFORMS)[number]> =
  Object.fromEntries(PLC_PLATFORMS.map((p) => [p.id, p])) as Record<
    PlcPlatformId,
    (typeof PLC_PLATFORMS)[number]
  >;

export const PROGRAM_CATEGORY_MAP: Record<
  ProgramCategoryId,
  (typeof PROGRAM_CATEGORIES)[number]
> = Object.fromEntries(PROGRAM_CATEGORIES.map((c) => [c.id, c])) as Record<
  ProgramCategoryId,
  (typeof PROGRAM_CATEGORIES)[number]
>;

export function detectPlcPlatformFromFileName(fileName: string): PlcPlatformId {
  const lower = fileName.toLowerCase();
  const ext = lower.includes(".") ? `.${lower.split(".").pop() || ""}` : "";
  switch (ext) {
    case ".gx3":
    case ".sul":
    case ".msl":
      return "mitsubishi_gx3";
    case ".gx2":
    case ".gxw":
      return "mitsubishi_gx2";
    case ".kvp":
    case ".kvs":
    case ".kvd":
    case ".kvr":
    case ".kbp":
    case ".kvz":
    case ".kv":
      return "keyence_kv";
    case ".kpr":
    case ".p7":
    case ".p6":
    case ".fp":
    case ".fpw":
    case ".fpe":
      return "panasonic_fpwin";
    case ".cxp":
    case ".smc2":
    case ".slb":
      return "omron_sysmac";
    case ".fkg":
    case ".pms":
    case ".fbs":
    case ".ldf":
      return "fatek_winpro";
    case ".scl":
    case ".ap15":
    case ".ap16":
    case ".ap17":
    case ".ap18":
    case ".ap19":
    case ".zap16":
    case ".zap17":
      return "siemens_tia";
    default:
      if (lower.includes("kv") || lower.includes("keyence")) return "keyence_kv";
      if (lower.includes("fpwin") || lower.includes("panasonic")) return "panasonic_fpwin";
      if (lower.includes("gx2")) return "mitsubishi_gx2";
      if (lower.includes("gx3") || lower.includes("fx5") || lower.includes("misumi")) {
        return "mitsubishi_gx3";
      }
      return "universal_iec";
  }
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const fbPinSchema = z.object({
  name: z.string().trim().min(1, "Nama pin FB wajib diisi.").max(64),
  direction: z.enum(["INPUT", "OUTPUT", "IN_OUT"]),
  dataType: z.string().trim().min(1, "Tipe data pin wajib diisi.").max(40),
  defaultValue: z.string().trim().max(40).optional(),
  description: z.string().trim().max(240).default(""),
});

export const programLibraryMetaInputSchema = z.object({
  builtinSlug: z.string().trim().max(80).optional(),
  category: z.enum([
    "servo_motion",
    "pneumatic",
    "comm_sensor",
    "safety_standard",
    "hmi_project",
  ]),
  plcPlatform: z.enum([
    "mitsubishi_gx3",
    "mitsubishi_gx2",
    "keyence_kv",
    "panasonic_fpwin",
    "omron_sysmac",
    "fatek_winpro",
    "siemens_tia",
    "universal_iec",
  ]),
  deviceBrand: z.string().trim().min(1, "Merek perangkat wajib diisi.").max(80),
  deviceModel: z.string().trim().min(1, "Tipe/model perangkat wajib diisi.").max(140),
  protocol: z.string().trim().max(100).default("Standard I/O"),
  fbName: z.string().trim().min(1, "Nama Function Block wajib diisi.").max(80),
  fbVersion: z.string().trim().max(30).default("v1.0"),
  summary: z.string().trim().min(1, "Ringkasan fungsi wajib diisi.").max(600),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  importSteps: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  parameterNotes: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  pins: z.array(fbPinSchema).max(60).default([]),
  codeSnippet: z.string().max(60000).default(""),
  externalUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "Tautan eksternal harus diawali http:// atau https://"
    ),
});

export type ProgramLibraryMetaInput = z.infer<typeof programLibraryMetaInputSchema>;

export function serializeProgramMeta(meta: ProgramLibraryMeta): string {
  return JSON.stringify({
    ...meta,
    schemaKind: PROGRAM_LIBRARY_META_KIND,
  });
}

export function isProgramLibraryMetaJson(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return raw.includes(`"schemaKind":"${PROGRAM_LIBRARY_META_KIND}"`);
}

export function deserializeProgramMeta(raw: string | null | undefined): ProgramLibraryMeta | null {
  if (!raw || !isProgramLibraryMetaJson(raw)) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ProgramLibraryMeta>;
    if (parsed.schemaKind !== PROGRAM_LIBRARY_META_KIND) return null;
    const validated = programLibraryMetaInputSchema.safeParse({
      builtinSlug: parsed.builtinSlug,
      category: parsed.category ?? "servo_motion",
      plcPlatform: parsed.plcPlatform ?? "universal_iec",
      deviceBrand: parsed.deviceBrand ?? "Universal",
      deviceModel: parsed.deviceModel ?? "-",
      protocol: parsed.protocol ?? "Standard I/O",
      fbName: parsed.fbName ?? "FB_Custom",
      fbVersion: parsed.fbVersion ?? "v1.0",
      summary: parsed.summary ?? "-",
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
      importSteps: Array.isArray(parsed.importSteps) ? parsed.importSteps : [],
      parameterNotes: Array.isArray(parsed.parameterNotes) ? parsed.parameterNotes : [],
      pins: Array.isArray(parsed.pins) ? parsed.pins : [],
      codeSnippet: typeof parsed.codeSnippet === "string" ? parsed.codeSnippet : "",
      externalUrl: parsed.externalUrl || undefined,
    });
    if (!validated.success) return null;
    return {
      schemaKind: PROGRAM_LIBRARY_META_KIND,
      ...validated.data,
      hasBinaryPayload: Boolean(parsed.hasBinaryPayload),
      fileName: typeof parsed.fileName === "string" ? parsed.fileName : undefined,
      fileSize: typeof parsed.fileSize === "number" ? parsed.fileSize : undefined,
      mimeType: typeof parsed.mimeType === "string" ? parsed.mimeType : undefined,
    };
  } catch {
    return null;
  }
}

export function serializeProgramPayload(payload: ProgramLibraryPayload): string {
  return JSON.stringify({
    ...payload,
    schemaKind: PROGRAM_LIBRARY_PAYLOAD_KIND,
  });
}

export function isProgramLibraryPayloadJson(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return raw.includes(`"schemaKind":"${PROGRAM_LIBRARY_PAYLOAD_KIND}"`);
}

export function deserializeProgramPayload(
  raw: string | null | undefined
): ProgramLibraryPayload | null {
  if (!raw || !isProgramLibraryPayloadJson(raw)) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ProgramLibraryPayload>;
    if (parsed.schemaKind !== PROGRAM_LIBRARY_PAYLOAD_KIND) return null;
    return {
      schemaKind: PROGRAM_LIBRARY_PAYLOAD_KIND,
      fileName: typeof parsed.fileName === "string" ? parsed.fileName : undefined,
      fileSize: typeof parsed.fileSize === "number" ? parsed.fileSize : undefined,
      mimeType: typeof parsed.mimeType === "string" ? parsed.mimeType : undefined,
      fileBase64: typeof parsed.fileBase64 === "string" ? parsed.fileBase64 : undefined,
    };
  } catch {
    return null;
  }
}

export function sanitizeIdentifier(name: string, fallback = "FB_Template"): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!cleaned) return fallback;
  return /^[0-9]/.test(cleaned) ? `FB_${cleaned}` : cleaned;
}

export function sanitizeDownloadBaseName(name: string, fallback = "Program_FB"): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || fallback;
}

function formatPinDeclaration(pin: FbPinDefinition): string {
  const initPart = pin.defaultValue ? ` := ${pin.defaultValue}` : "";
  const comment = pin.description ? ` (* ${pin.description.replace(/\*\)/g, "* )")} *)` : "";
  return `  ${pin.name} : ${pin.dataType}${initPart};${comment}`;
}

export function generateStructuredTextFile(title: string, meta: ProgramLibraryMeta): string {
  const fbIdent = sanitizeIdentifier(meta.fbName, "FB_Template");
  const rawBody = meta.codeSnippet.trim();

  // Jika kode sudah berisi deklarasi FUNCTION_BLOCK utuh, tambahkan header informasi di atasnya
  if (/^\s*FUNCTION_BLOCK\b/im.test(rawBody)) {
    return [
      `(* ============================================================================`,
      ` * PT. Twintech Precision - PLC Program & Function Block Library`,
      ` * Judul      : ${title}`,
      ` * Perangkat  : ${meta.deviceBrand} - ${meta.deviceModel}`,
      ` * Protokol   : ${meta.protocol}`,
      ` * Platform   : ${PLC_PLATFORM_MAP[meta.plcPlatform]?.label || meta.plcPlatform}`,
      ` * Versi      : ${meta.fbVersion}`,
      ` * ============================================================================ *)`,
      "",
      rawBody,
      "",
    ].join("\r\n");
  }

  const inputs = meta.pins.filter((p) => p.direction === "INPUT");
  const outputs = meta.pins.filter((p) => p.direction === "OUTPUT");
  const inOuts = meta.pins.filter((p) => p.direction === "IN_OUT");

  const lines: string[] = [
    `(* ============================================================================`,
    ` * PT. Twintech Precision - PLC Program & Function Block Library`,
    ` * Judul      : ${title}`,
    ` * FB Name    : ${fbIdent} (${meta.fbVersion})`,
    ` * Perangkat  : ${meta.deviceBrand} - ${meta.deviceModel}`,
    ` * Protokol   : ${meta.protocol}`,
    ` * Platform   : ${PLC_PLATFORM_MAP[meta.plcPlatform]?.label || meta.plcPlatform}`,
    ` * ============================================================================ *)`,
    "",
    `FUNCTION_BLOCK ${fbIdent}`,
  ];

  if (inputs.length > 0) {
    lines.push("VAR_INPUT");
    for (const p of inputs) lines.push(formatPinDeclaration(p));
    lines.push("END_VAR");
  }

  if (outputs.length > 0) {
    lines.push("VAR_OUTPUT");
    for (const p of outputs) lines.push(formatPinDeclaration(p));
    lines.push("END_VAR");
  }

  if (inOuts.length > 0) {
    lines.push("VAR_IN_OUT");
    for (const p of inOuts) lines.push(formatPinDeclaration(p));
    lines.push("END_VAR");
  }

  lines.push("");
  if (rawBody) {
    lines.push(rawBody);
  } else {
    lines.push("(* Tambahkan logika ladder/ST Anda di sini *)");
  }
  lines.push("", "END_FUNCTION_BLOCK", "");

  return lines.join("\r\n");
}

function escapeCsvCell(val: string): string {
  const safe = val.replace(/"/g, '""');
  return `"${safe}"`;
}

export function generateGxWorksLabelCsv(title: string, meta: ProgramLibraryMeta): string {
  const header = [
    "Class",
    "Label Name",
    "Data Type",
    "Constant",
    "Initial Value",
    "Assign (Device/Label)",
    "Comment",
  ];

  const rows: string[] = [
    `"PT. Twintech Precision - FB Local Labels: ${title.replace(/"/g, '""')} (${meta.fbName})"`,
    header.map(escapeCsvCell).join(","),
  ];

  const classMap: Record<FbPinDefinition["direction"], string> = {
    INPUT: "VAR_INPUT",
    OUTPUT: "VAR_OUTPUT",
    IN_OUT: "VAR_IN_OUT",
  };

  for (const pin of meta.pins) {
    rows.push(
      [
        classMap[pin.direction],
        pin.name,
        pin.dataType,
        "",
        pin.defaultValue || "",
        "",
        pin.description,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return `\uFEFF${rows.join("\r\n")}\r\n`;
}

function escapeXmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function mapIecDataTypeXml(dataType: string): string {
  const upper = dataType.trim().toUpperCase();
  switch (upper) {
    case "BOOL":
    case "BIT":
      return "<BOOL />";
    case "INT":
      return "<INT />";
    case "DINT":
      return "<DINT />";
    case "WORD":
      return "<WORD />";
    case "DWORD":
      return "<DWORD />";
    case "REAL":
      return "<REAL />";
    case "TIME":
      return "<TIME />";
    case "STRING":
      return "<string />";
    default:
      return `<derived name="${escapeXmlText(dataType.trim() || "INT")}" />`;
  }
}

function renderXmlVarBlock(tagName: string, pins: FbPinDefinition[]): string {
  if (pins.length === 0) return "";
  const items = pins
    .map((pin) => {
      const initXml = pin.defaultValue
        ? `\n            <initialValue><simpleValue value="${escapeXmlText(pin.defaultValue)}" /></initialValue>`
        : "";
      const docXml = pin.description
        ? `\n            <documentation><xhtml xmlns="http://www.w3.org/1999/xhtml">${escapeXmlText(pin.description)}</xhtml></documentation>`
        : "";
      return [
        `          <variable name="${escapeXmlText(pin.name)}">`,
        `            <type>${mapIecDataTypeXml(pin.dataType)}</type>${initXml}${docXml}`,
        `          </variable>`,
      ].join("\n");
    })
    .join("\n");

  return `        <${tagName}>\n${items}\n        </${tagName}>`;
}

function extractStBodyForXml(meta: ProgramLibraryMeta): string {
  const raw = meta.codeSnippet.trim();
  if (!raw) return "(* Tambahkan logika FB di sini *)";

  // Jika kode sudah mengandung FUNCTION_BLOCK ... VAR ... END_VAR ... END_FUNCTION_BLOCK, ambil bagian body ST
  const withoutHeader = raw
    .replace(/^\s*FUNCTION_BLOCK\b[^\r\n]*/i, "")
    .replace(/\bEND_FUNCTION_BLOCK\s*$/i, "");
  const lastEndVar = withoutHeader.lastIndexOf("END_VAR");
  if (lastEndVar >= 0) {
    const body = withoutHeader.slice(lastEndVar + "END_VAR".length).trim();
    if (body) return body;
  }
  return raw;
}

export function generatePlcOpenXml(title: string, meta: ProgramLibraryMeta): string {
  const fbIdent = sanitizeIdentifier(meta.fbName, "FB_Template");
  const inputs = meta.pins.filter((p) => p.direction === "INPUT");
  const outputs = meta.pins.filter((p) => p.direction === "OUTPUT");
  const inOuts = meta.pins.filter((p) => p.direction === "IN_OUT");

  const varSections = [
    renderXmlVarBlock("inputVars", inputs),
    renderXmlVarBlock("outputVars", outputs),
    renderXmlVarBlock("inOutVars", inOuts),
  ]
    .filter(Boolean)
    .join("\n");

  const stBody = extractStBodyForXml(meta);

  return [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<project xmlns="http://www.plcopen.org/xml/tc6_0201">`,
    `  <fileHeader companyName="PT. Twintech Precision" productName="Twintech PLC Library" productVersion="1.0" creationDateTime="2026-12-13T00:00:00" />`,
    `  <contentHeader name="${escapeXmlText(title)}">`,
    `    <coordinateInfo>`,
    `      <fbd><scaling x="1" y="1" /></fbd>`,
    `      <ld><scaling x="1" y="1" /></ld>`,
    `      <sfc><scaling x="1" y="1" /></sfc>`,
    `    </coordinateInfo>`,
    `  </contentHeader>`,
    `  <types>`,
    `    <dataTypes />`,
    `    <pous>`,
    `      <pou name="${escapeXmlText(fbIdent)}" pouType="functionBlock">`,
    `        <interface>`,
    varSections,
    `        </interface>`,
    `        <body>`,
    `          <ST>`,
    `            <xhtml xmlns="http://www.w3.org/1999/xhtml">${escapeXmlText(stBody)}</xhtml>`,
    `          </ST>`,
    `        </body>`,
    `        <documentation>`,
    `          <xhtml xmlns="http://www.w3.org/1999/xhtml">${escapeXmlText(`${meta.deviceBrand} ${meta.deviceModel} - ${meta.summary}`)}</xhtml>`,
    `        </documentation>`,
    `      </pou>`,
    `    </pous>`,
    `  </types>`,
    `  <instances>`,
    `    <configurations />`,
    `  </instances>`,
    `</project>`,
    "",
  ].join("\n");
}
