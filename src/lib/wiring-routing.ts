import type {
  CadPrimitive,
  TerminalSide,
  WirePoint,
  WireSignalColor,
  WiringClipboardPayload,
  WiringNode,
  WiringWire,
} from "./wiring-types";
import { getNodePrimitives, getNodeTerminals } from "./wiring-symbols";

export const WIRE_COLOR_HEX: Record<WireSignalColor, string> = {
  black: "#0f172a",
  red: "#dc2626",
  blue: "#2563eb",
  brown: "#92400e",
  green: "#16a34a",
  orange: "#ea580c",
};

export function getWireColorHex(color: WireSignalColor, monochrome = false): string {
  if (monochrome) return "#000000";
  return WIRE_COLOR_HEX[color] || "#0f172a";
}

export interface ResolvedWireEndpoints {
  start: WirePoint;
  end: WirePoint;
  startSide: TerminalSide;
  endSide: TerminalSide;
}

export function resolveWireEndpoints(
  wire: WiringWire,
  nodes: WiringNode[]
): ResolvedWireEndpoints | null {
  let start: WirePoint | undefined = wire.fromPoint;
  let startSide: TerminalSide = "right";
  if (wire.fromNodeId) {
    const node = nodes.find((n) => n.id === wire.fromNodeId);
    if (!node) return null;
    const term =
      getNodeTerminals(node).find((t) => t.id === wire.fromTerminalId) ||
      getNodeTerminals(node)[0];
    if (term) {
      start = { x: term.x, y: term.y };
      startSide = term.side;
    }
  }

  let end: WirePoint | undefined = wire.toPoint;
  let endSide: TerminalSide = "left";
  if (wire.toNodeId) {
    const node = nodes.find((n) => n.id === wire.toNodeId);
    if (!node) return null;
    const term =
      getNodeTerminals(node).find((t) => t.id === wire.toTerminalId) ||
      getNodeTerminals(node)[0];
    if (term) {
      end = { x: term.x, y: term.y };
      endSide = term.side;
    }
  }

  if (!start || !end) return null;
  return { start, end, startSide, endSide };
}

/**
 * Menghitung jalur kawat 90 derajat (ortogonal) ala AutoCAD Electrical.
 * Jika titik sejajar vertikal/horizontal (toleransi <= 3px), menghasilkan garis lurus bersih.
 */
export function computeOrthogonalWirePoints(
  wire: WiringWire,
  nodes: WiringNode[]
): {
  points: WirePoint[];
  labelPos: WirePoint;
  labelAnchor?: "start" | "middle" | "end";
  endpoints: ResolvedWireEndpoints;
} | null {
  const endpoints = resolveWireEndpoints(wire, nodes);
  if (!endpoints) return null;
  const { start, end, startSide, endSide } = endpoints;

  if (wire.routing === "straight" && (!wire.waypoints || wire.waypoints.length === 0)) {
    const horiz = Math.abs(end.y - start.y) <= Math.abs(end.x - start.x);
    return {
      points: [start, end],
      labelPos: horiz
        ? { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 - 5 }
        : { x: (start.x + end.x) / 2 + 5, y: (start.y + end.y) / 2 },
      labelAnchor: horiz ? "middle" : "start",
      endpoints,
    };
  }

  if (wire.waypoints && wire.waypoints.length > 0) {
    const pts = [start, ...wire.waypoints, end];
    const midIdx = Math.floor(pts.length / 2);
    const a = pts[Math.max(0, midIdx - 1)];
    const b = pts[midIdx];
    const horiz = Math.abs(b.y - a.y) <= Math.abs(b.x - a.x);
    return {
      points: pts,
      labelPos: horiz
        ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 5 }
        : { x: (a.x + b.x) / 2 + 5, y: (a.y + b.y) / 2 },
      labelAnchor: horiz ? "middle" : "start",
      endpoints,
    };
  }

  const dx = end.x - start.x;
  const dy = end.y - start.y;

  // Garis lurus jika hampir sejajar
  if (Math.abs(dy) <= 2) {
    const flatEnd = { x: end.x, y: start.y };
    return {
      points: [start, flatEnd],
      labelPos: { x: (start.x + flatEnd.x) / 2, y: start.y - 5 },
      labelAnchor: "middle",
      endpoints: { ...endpoints, end: flatEnd },
    };
  }
  if (Math.abs(dx) <= 2) {
    const flatEnd = { x: start.x, y: end.y };
    return {
      points: [start, flatEnd],
      labelPos: { x: start.x + 5, y: (start.y + flatEnd.y) / 2 },
      labelAnchor: "start",
      endpoints: { ...endpoints, end: flatEnd },
    };
  }

  const stub = 16;
  const isHorizStart = startSide === "left" || startSide === "right";
  const isHorizEnd = endSide === "left" || endSide === "right";

  let pts: WirePoint[] = [];

  if (isHorizStart && isHorizEnd) {
    const outX = startSide === "right" ? start.x + stub : start.x - stub;
    const inX = endSide === "right" ? end.x + stub : end.x - stub;
    if (
      (startSide === "right" && endSide === "left" && dx >= stub) ||
      (startSide === "left" && endSide === "right" && -dx >= stub)
    ) {
      const midX = Math.round((start.x + end.x) / 2 / 10) * 10;
      pts = [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
    } else if (startSide === endSide) {
      const outerX =
        startSide === "right" ? Math.max(outX, inX) : Math.min(outX, inX);
      pts = [start, { x: outerX, y: start.y }, { x: outerX, y: end.y }, end];
    } else {
      const midY = Math.round((start.y + end.y) / 2 / 10) * 10;
      pts = [
        start,
        { x: outX, y: start.y },
        { x: outX, y: midY },
        { x: inX, y: midY },
        { x: inX, y: end.y },
        end,
      ];
    }
  } else if (!isHorizStart && !isHorizEnd) {
    const midY = Math.round((start.y + end.y) / 2 / 10) * 10;
    pts = [start, { x: start.x, y: midY }, { x: end.x, y: midY }, end];
  } else if (isHorizStart && !isHorizEnd) {
    pts = [start, { x: end.x, y: start.y }, end];
  } else {
    pts = [start, { x: start.x, y: end.y }, end];
  }

  // Pilih segmen terpanjang untuk posisi label kawat agar rapi tidak menumpuk
  let bestLen = -1;
  let labelPos: WirePoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 - 5 };
  let labelAnchor: "start" | "middle" | "end" = "middle";
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen > bestLen) {
      bestLen = segLen;
      const horiz = Math.abs(b.y - a.y) < Math.abs(b.x - a.x);
      labelPos = {
        x: horiz ? (a.x + b.x) / 2 : (a.x + b.x) / 2 + 5,
        y: horiz ? (a.y + b.y) / 2 - 4.5 : (a.y + b.y) / 2,
      };
      labelAnchor = horiz ? "middle" : "start";
    }
  }

  return { points: pts, labelPos, labelAnchor, endpoints };
}

export function getWirePrimitives(
  wire: WiringWire,
  nodes: WiringNode[],
  monochrome = false
): CadPrimitive[] {
  const geom = computeOrthogonalWirePoints(wire, nodes);
  if (!geom) return [];

  const color = getWireColorHex(wire.signalColor, monochrome);
  const strokeWidth = wire.strokeWidth || 1.4;
  const out: CadPrimitive[] = [];

  for (let i = 0; i < geom.points.length - 1; i++) {
    const a = geom.points[i];
    const b = geom.points[i + 1];
    out.push({
      kind: "line",
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      stroke: color,
      strokeWidth,
      dashed: wire.lineStyle === "dashed",
    });
  }

  if (wire.showStartDot) {
    out.push({
      kind: "circle",
      cx: geom.points[0].x,
      cy: geom.points[0].y,
      r: 2.5,
      stroke: color,
      fill: color,
      strokeWidth: 1,
    });
  }
  if (wire.showEndDot) {
    const last = geom.points[geom.points.length - 1];
    out.push({
      kind: "circle",
      cx: last.x,
      cy: last.y,
      r: 2.5,
      stroke: color,
      fill: color,
      strokeWidth: 1,
    });
  }

  if (wire.arrowEnd === "arrow" && geom.points.length >= 2) {
    const prev = geom.points[geom.points.length - 2];
    const tip = geom.points[geom.points.length - 1];
    const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    const sz = 6.5;
    out.push({
      kind: "polygon",
      points: [
        [tip.x, tip.y],
        [tip.x - sz * Math.cos(ang - Math.PI / 7), tip.y - sz * Math.sin(ang - Math.PI / 7)],
        [tip.x - sz * Math.cos(ang + Math.PI / 7), tip.y - sz * Math.sin(ang + Math.PI / 7)],
      ],
      stroke: color,
      fill: color,
      strokeWidth: 1,
      closed: true,
    });
  }

  if (wire.wireNumber.trim()) {
    out.push({
      kind: "text",
      x: geom.labelPos.x,
      y: geom.labelPos.y,
      text: wire.wireNumber.trim(),
      fontSize: 6.8,
      fontWeight: "bold",
      anchor: geom.labelAnchor || "middle",
      color,
    });
  }

  return out;
}

// =====================================================================
// PRODUKTIVITAS: INCREMENT TAG, FIND & REPLACE, COPY-PASTE LINTAS PROYEK
// =====================================================================

/**
 * Menaikkan nomor akhiran label secara otomatis:
 * "SV-1" -> "SV-2", "PX09" -> "PX10", "CRY00" -> "CRY01", "PB" -> "PB2".
 */
export function incrementLabelTag(tag: string, step = 1): string {
  if (!tag) return "";
  const m = tag.match(/^(.*?)(\d+)$/);
  if (!m) return `${tag}${1 + step}`;
  const [, prefix, numStr] = m;
  const next = Math.max(0, parseInt(numStr, 10) + step);
  return `${prefix}${String(next).padStart(numStr.length, "0")}`;
}

export function duplicateNodeWithIncrement(node: WiringNode, offset = { x: 0, y: 50 }): WiringNode {
  const newId = `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    ...structuredClone(node),
    id: newId,
    x: Math.round((node.x + offset.x) / 10) * 10,
    y: Math.round((node.y + offset.y) / 10) * 10,
    tag: incrementLabelTag(node.tag, 1),
  };
}

/**
 * Mengganti kata / prefix label di seluruh komponen dan kawat dalam satu sheet sekaligus.
 */
export function batchReplaceLabels(
  nodes: WiringNode[],
  wires: WiringWire[],
  search: string,
  replacement: string
): { nodes: WiringNode[]; wires: WiringWire[]; matchCount: number } {
  if (!search) return { nodes, wires, matchCount: 0 };
  let matchCount = 0;
  const rep = (val: string) => {
    if (!val || !val.includes(search)) return val;
    matchCount += 1;
    return val.split(search).join(replacement);
  };

  const nextNodes = nodes.map((n) => ({
    ...n,
    tag: rep(n.tag),
    spec: rep(n.spec),
    label: rep(n.label),
    pins: n.pins?.map((p) => ({
      ...p,
      pinCode: rep(p.pinCode),
      deviceName: rep(p.deviceName),
      contactTag: p.contactTag ? rep(p.contactTag) : p.contactTag,
    })),
  }));

  const nextWires = wires.map((w) => ({
    ...w,
    wireNumber: rep(w.wireNumber),
  }));

  return { nodes: nextNodes, wires: nextWires, matchCount };
}

export function createClipboardPayload(
  selectedNodeIds: string[],
  allNodes: WiringNode[],
  allWires: WiringWire[],
  sourceProjectName?: string
): WiringClipboardPayload {
  const selSet = new Set(selectedNodeIds);
  const nodes = allNodes.filter((n) => selSet.has(n.id)).map((n) => structuredClone(n));
  // Ikutkan kawat yang ujungnya terhubung ke node pilihan (termasuk bus free-point)
  const wires = allWires
    .filter((w) => {
      const hasFrom = !w.fromNodeId || selSet.has(w.fromNodeId);
      const hasTo = !w.toNodeId || selSet.has(w.toNodeId);
      return hasFrom && hasTo && (Boolean(w.fromNodeId && selSet.has(w.fromNodeId)) || Boolean(w.toNodeId && selSet.has(w.toNodeId)));
    })
    .map((w) => structuredClone(w));

  return {
    kind: "twintech-wiring-clipboard-v1",
    copiedAt: new Date().toISOString(),
    sourceProjectName,
    nodes,
    wires,
  };
}

/**
 * Mengkloning & memetakan ID baru saat paste (Ctrl+V atau Impor Sheet dari proyek lain),
 * supaya bebas bentrok ID meskipun dipaste berkali-kali antar proyek.
 */
export function remapClipboardPayload(
  nodes: WiringNode[],
  wires: WiringWire[],
  offset = { x: 40, y: 40 }
): { nodes: WiringNode[]; wires: WiringWire[] } {
  const idMap = new Map<string, string>();
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const clonedNodes = nodes.map((n, idx) => {
    const newId = `wn-${stamp}-${idx}`;
    idMap.set(n.id, newId);
    return {
      ...structuredClone(n),
      id: newId,
      x: Math.round((n.x + offset.x) / 10) * 10,
      y: Math.round((n.y + offset.y) / 10) * 10,
    };
  });

  const clonedWires = wires.map((w, idx) => ({
    ...structuredClone(w),
    id: `ww-${stamp}-${idx}`,
    fromNodeId: w.fromNodeId ? idMap.get(w.fromNodeId) : undefined,
    toNodeId: w.toNodeId ? idMap.get(w.toNodeId) : undefined,
    fromPoint: w.fromPoint
      ? { x: w.fromPoint.x + offset.x, y: w.fromPoint.y + offset.y }
      : undefined,
    toPoint: w.toPoint
      ? { x: w.toPoint.x + offset.x, y: w.toPoint.y + offset.y }
      : undefined,
    waypoints: w.waypoints?.map((pt) => ({ x: pt.x + offset.x, y: pt.y + offset.y })),
  }));

  return { nodes: clonedNodes, wires: clonedWires };
}

// =====================================================================
// BOUNDING BOX UNTUK AUTO-FIT KE KERTAS PDF CAD
// =====================================================================

export interface SheetContentBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export function calculateContentBounds(
  nodes: WiringNode[],
  wires: WiringWire[]
): SheetContentBounds {
  if (nodes.length === 0 && wires.length === 0) {
    return { minX: 40, minY: 40, maxX: 900, maxY: 600, width: 860, height: 560 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.x - 45);
    minY = Math.min(minY, n.y - 20);
    maxX = Math.max(maxX, n.x + n.width + 65);
    maxY = Math.max(maxY, n.y + n.height + 22);
    // Ikutkan bounding text ekstra bila ada
    for (const p of getNodePrimitives(n)) {
      if (p.kind === "text") {
        minX = Math.min(minX, p.x - 40);
        maxX = Math.max(maxX, p.x + Math.max(40, p.text.length * 4));
      }
    }
  }

  for (const w of wires) {
    const geom = computeOrthogonalWirePoints(w, nodes);
    if (!geom) continue;
    for (const pt of geom.points) {
      minX = Math.min(minX, pt.x - 10);
      minY = Math.min(minY, pt.y - 12);
      maxX = Math.max(maxX, pt.x + 10);
      maxY = Math.max(maxY, pt.y + 12);
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 40, minY: 40, maxX: 900, maxY: 600, width: 860, height: 560 };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(120, maxX - minX),
    height: Math.max(120, maxY - minY),
  };
}
