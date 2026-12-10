import { z } from "zod";
import type {
  WiringDocumentData,
  WiringTitleBlock,
  WiringSheet,
} from "./wiring-types";

export const WIRING_SCHEMA_KIND = "twintech-wiring-v1" as const;

export const wirePointSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const wiringPinLabelSchema = z.object({
  id: z.string().min(1),
  pinCode: z.string().max(40),
  deviceName: z.string().max(120),
  contactTag: z.string().max(60).optional(),
});

export const wiringNodeSchema = z.object({
  id: z.string().min(1),
  symbolId: z.string().min(1),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).default(0),
  tag: z.string().max(120).default(""),
  spec: z.string().max(200).default(""),
  label: z.string().max(300).default(""),
  pins: z.array(wiringPinLabelSchema).optional(),
  color: z.string().max(30).optional(),
});

export const wiringWireSchema = z.object({
  id: z.string().min(1),
  fromNodeId: z.string().optional(),
  fromTerminalId: z.string().optional(),
  fromPoint: wirePointSchema.optional(),
  toNodeId: z.string().optional(),
  toTerminalId: z.string().optional(),
  toPoint: wirePointSchema.optional(),
  wireNumber: z.string().max(120).default(""),
  signalColor: z
    .enum(["black", "red", "blue", "brown", "green", "orange"])
    .default("black"),
  lineStyle: z.enum(["solid", "dashed"]).default("solid"),
  routing: z.enum(["orthogonal", "straight"]).optional(),
  arrowEnd: z.enum(["none", "arrow"]).default("none"),
  showStartDot: z.boolean().optional(),
  showEndDot: z.boolean().optional(),
  waypoints: z.array(wirePointSchema).optional(),
  strokeWidth: z.number().positive().optional(),
});

export const wiringViewportSchema = z.object({
  zoom: z.number().positive().default(1),
  panX: z.number().default(30),
  panY: z.number().default(20),
});

export const wiringSheetSchema = z.object({
  id: z.string().min(1),
  sheetNo: z.string().max(20).default("1"),
  title: z.string().min(1).max(200),
  subTitle: z.string().max(200).default("GENERAL ARRANGEMENT"),
  paperWidth: z.number().positive().default(1188),
  paperHeight: z.number().positive().default(840),
  nodes: z.array(wiringNodeSchema).default([]),
  wires: z.array(wiringWireSchema).default([]),
  viewport: wiringViewportSchema.default({ zoom: 1, panX: 30, panY: 20 }),
});

export const wiringTitleBlockSchema = z.object({
  company: z.string().max(120).default("PT. TWINTECH PRECISION"),
  companySub: z.string().max(120).default("Automation Company"),
  client: z.string().max(200).default("PT. CUSTOMER"),
  machineName: z.string().max(200).default("CONTROL PANEL MACHINE"),
  dwgNo: z.string().max(80).default("26-TWP-001"),
  designedBy: z.string().max(40).default("-"),
  drawnBy: z.string().max(40).default("ENG"),
  checkedBy: z.string().max(40).default("IV"),
  scale: z.string().max(30).default("NTSC"),
  revisionMark: z.string().max(20).default("0"),
  revisionDesc: z.string().max(120).default("ISSUED APPROVAL"),
  revisionDate: z.string().max(30).default(""),
  revisionSign: z.string().max(40).default(""),
});

export const wiringDocumentSchema = z.object({
  schemaKind: z.literal(WIRING_SCHEMA_KIND).default(WIRING_SCHEMA_KIND),
  version: z.number().int().positive().default(1),
  activeSheetId: z.string().min(1),
  titleBlock: wiringTitleBlockSchema,
  sheets: z.array(wiringSheetSchema).min(1),
});

export const createWiringDiagramInputSchema = z.object({
  nama: z.string().trim().min(1, "Nama diagram wiring wajib diisi").max(300),
  deskripsi: z.string().max(2000).optional().nullable(),
  projectId: z.string().max(100).optional().nullable(),
  templateId: z.string().max(80).optional(),
  cloneFromDiagramId: z.string().max(100).optional(),
  autoFromProjectIo: z.boolean().optional(),
  data: wiringDocumentSchema.optional(),
});

export const updateWiringDiagramInputSchema = z.object({
  nama: z.string().trim().min(1).max(300).optional(),
  deskripsi: z.string().max(2000).optional().nullable(),
  projectId: z.string().max(100).optional().nullable(),
  data: wiringDocumentSchema.optional(),
});

export const renameWiringDiagramInputSchema = z.object({
  nama: z.string().trim().min(1, "Nama diagram wajib diisi").max(300),
  projectId: z.string().max(100).optional().nullable(),
});

export function formatTodayDottedDate(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
}

export function createDefaultTitleBlock(partial?: Partial<WiringTitleBlock>): WiringTitleBlock {
  return {
    company: partial?.company || "PT. TWINTECH PRECISION",
    companySub: partial?.companySub || "Automation Company",
    client: partial?.client || "PT. CUSTOMER",
    machineName: partial?.machineName || "CONTROL PANEL SYSTEM",
    dwgNo: partial?.dwgNo || "26-TWP-001",
    designedBy: partial?.designedBy || "-",
    drawnBy: partial?.drawnBy || "ENG",
    checkedBy: partial?.checkedBy || "IV",
    scale: partial?.scale || "NTSC",
    revisionMark: partial?.revisionMark || "0",
    revisionDesc: partial?.revisionDesc || "ISSUED APPROVAL",
    revisionDate: partial?.revisionDate || formatTodayDottedDate(),
    revisionSign: partial?.revisionSign || "",
  };
}

export function createEmptySheet(sheetNo = "1", title = "POWER & CONTROL WIRING"): WiringSheet {
  return {
    id: `sheet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sheetNo,
    title,
    subTitle: "GENERAL ARRANGEMENT",
    paperWidth: 1188,
    paperHeight: 840,
    nodes: [],
    wires: [],
    viewport: { zoom: 0.92, panX: 30, panY: 20 },
  };
}

export function createDefaultWiringDocument(partialTitle?: Partial<WiringTitleBlock>): WiringDocumentData {
  const sheet = createEmptySheet("1", "OPERATIONAL PANEL LAYOUT");
  return {
    schemaKind: WIRING_SCHEMA_KIND,
    version: 1,
    activeSheetId: sheet.id,
    titleBlock: createDefaultTitleBlock(partialTitle),
    sheets: [sheet],
  };
}

export function isWiringDocumentJson(jsonStr: string | null | undefined): boolean {
  if (!jsonStr || typeof jsonStr !== "string") return false;
  return jsonStr.includes(`"schemaKind":"${WIRING_SCHEMA_KIND}"`) || jsonStr.includes(`"schemaKind": "${WIRING_SCHEMA_KIND}"`);
}

export function serializeWiringDocument(doc: WiringDocumentData): string {
  const validated = wiringDocumentSchema.parse({
    ...doc,
    schemaKind: WIRING_SCHEMA_KIND,
  });
  return JSON.stringify(validated);
}

export function deserializeWiringDocument(jsonStr: string | null | undefined): WiringDocumentData {
  if (!jsonStr) return createDefaultWiringDocument();
  try {
    const raw = JSON.parse(jsonStr);
    const parsed = wiringDocumentSchema.safeParse(raw);
    if (parsed.success) {
      return parsed.data;
    }
  } catch {
    // fallback
  }
  return createDefaultWiringDocument();
}

export function countDocumentStats(doc: WiringDocumentData): {
  sheetCount: number;
  nodeCount: number;
  wireCount: number;
} {
  let nodeCount = 0;
  let wireCount = 0;
  for (const s of doc.sheets) {
    nodeCount += s.nodes.length;
    wireCount += s.wires.length;
  }
  return {
    sheetCount: doc.sheets.length,
    nodeCount,
    wireCount,
  };
}
