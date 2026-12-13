export type WiringRotation = 0 | 90 | 180 | 270;

export type TerminalSide = "left" | "right" | "top" | "bottom";

export type WireSignalColor =
  | "black"
  | "red"
  | "blue"
  | "brown"
  | "green"
  | "orange";

export type WireLineStyle = "solid" | "dashed";

export type WireRoutingMode = "orthogonal" | "straight";

export type WireArrowEnd = "none" | "arrow";

export interface TerminalDefinition {
  id: string;
  label: string;
  /** Posisi relatif 0..width dari kiri atas simbol sebelum rotasi */
  rx: number;
  /** Posisi relatif 0..height dari kiri atas simbol sebelum rotasi */
  ry: number;
  side: TerminalSide;
}

export interface WiringPinLabel {
  id: string;
  /** Kode pin di dalam simbol (misal: X000, Y000, R300, A1, CH1) */
  pinCode: string;
  /** Nama / tag perangkat di luar pin (misal: PB START, PROXIMITY_1, SV-1) */
  deviceName: string;
  /** Tag kontak di kawat (misal: PX1, RSX0, CRY00, C-1) */
  contactTag?: string;
}

export interface WiringNode {
  id: string;
  symbolId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: WiringRotation;
  /** Kode tag perangkat utama (MC1, CPPLC, DCP1, SA1, G9SA-501) */
  tag: string;
  /** Spesifikasi / rating (2P 6A, FX5U-32MR, S8VK-C24024, SC3-03AAD10) */
  spec: string;
  /** Keterangan tambahan / lokasi (MTR CONV 1 380V 3P 50Hz, IP 192.168.1.5) */
  label: string;
  /** Daftar label per-channel / per-pin (khusus PLC I/O, Terminal, Rack, dsb.) */
  pins?: WiringPinLabel[];
  /** Warna garis khusus (default hitam CAD #0f172a) */
  color?: string;
}

export interface WirePoint {
  x: number;
  y: number;
}

export interface WiringWire {
  id: string;
  fromNodeId?: string;
  fromTerminalId?: string;
  fromPoint?: WirePoint;
  toNodeId?: string;
  toTerminalId?: string;
  toPoint?: WirePoint;
  /** Nomor kawat / warna kabel (R220PLC1, P24V1, N24V1, Biru, 1101) */
  wireNumber: string;
  signalColor: WireSignalColor;
  lineStyle: WireLineStyle;
  routing?: WireRoutingMode;
  arrowEnd: WireArrowEnd;
  /** Tampilkan titik sambung T-junction di awal/akhir kawat */
  showStartDot?: boolean;
  showEndDot?: boolean;
  /** Titik belokan manual (jika pengguna geser segmen kawat) */
  waypoints?: WirePoint[];
  strokeWidth?: number;
}

export interface WiringViewport {
  zoom: number;
  panX: number;
  panY: number;
}

export interface WiringSheet {
  id: string;
  sheetNo: string;
  title: string;
  subTitle: string;
  paperWidth: number;
  paperHeight: number;
  nodes: WiringNode[];
  wires: WiringWire[];
  viewport: WiringViewport;
}

export interface WiringTitleBlock {
  company: string;
  companySub: string;
  client: string;
  machineName: string;
  dwgNo: string;
  designedBy: string;
  drawnBy: string;
  checkedBy: string;
  scale: string;
  revisionMark: string;
  revisionDesc: string;
  revisionDate: string;
  revisionSign: string;
}

export interface WiringDocumentData {
  schemaKind: "twintech-wiring-v1";
  version: number;
  activeSheetId: string;
  titleBlock: WiringTitleBlock;
  sheets: WiringSheet[];
}

export type SymbolCategoryId =
  | "power"
  | "control"
  | "actuator"
  | "plc_drive"
  | "annotation";

export interface SymbolDefinition {
  id: string;
  name: string;
  shortName: string;
  category: SymbolCategoryId;
  description: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultTag: string;
  defaultSpec: string;
  defaultLabel: string;
  defaultPins?: WiringPinLabel[];
  resizableHeight?: boolean;
  resizableWidth?: boolean;
  /** Dapat disusun per-channel di panel kanan */
  supportsChannelEditor?: boolean;
}

export type CadPrimitive =
  | {
      kind: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke?: string;
      strokeWidth?: number;
      dashed?: boolean;
    }
  | {
      kind: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
      stroke?: string;
      fill?: string;
      strokeWidth?: number;
      dashed?: boolean;
    }
  | {
      kind: "circle";
      cx: number;
      cy: number;
      r: number;
      stroke?: string;
      fill?: string;
      strokeWidth?: number;
    }
  | {
      kind: "polygon";
      points: [number, number][];
      stroke?: string;
      fill?: string;
      strokeWidth?: number;
      closed?: boolean;
      dashed?: boolean;
    }
  | {
      kind: "text";
      x: number;
      y: number;
      text: string;
      fontSize: number;
      fontWeight?: "normal" | "bold";
      anchor?: "start" | "middle" | "end";
      color?: string;
      rotateDeg?: number;
    };

export interface WiringClipboardPayload {
  kind: "twintech-wiring-clipboard-v1";
  copiedAt: string;
  sourceProjectName?: string;
  nodes: WiringNode[];
  wires: WiringWire[];
}
