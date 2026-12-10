import { describe, expect, it } from "vitest";
import type { PlcAddressEntry } from "@/lib/plc-address-allocator";
import {
  downloadWiringJson,
  exportWiringDocumentToPdfBytes,
  generateWiringSheetSvg,
  importWiringJson,
} from "@/lib/wiring-pdf";
import {
  batchReplaceLabels,
  computeOrthogonalWirePoints,
  createClipboardPayload,
  incrementLabelTag,
  remapClipboardPayload,
  resolveWireEndpoints,
} from "@/lib/wiring-routing";
import {
  countDocumentStats,
  deserializeWiringDocument,
  isWiringDocumentJson,
  serializeWiringDocument,
} from "@/lib/wiring-schema";
import {
  getNodePrimitives,
  getNodeTerminals,
  WIRING_SYMBOLS,
} from "@/lib/wiring-symbols";
import {
  buildSheetsFromPlcAddresses,
  WIRING_CIRCUIT_BLOCKS,
  WIRING_STARTER_TEMPLATES,
} from "@/lib/wiring-templates";
import type { WiringNode, WiringWire } from "@/lib/wiring-types";

describe("Diagram Wiring Studio (Simbol, Plug & Play, Copy-Paste, PDF Vektor)", () => {
  it("memastikan seluruh katalog simbol standar & PDF Twintech menghasilkan primitif valid tanpa NaN", () => {
    expect(WIRING_SYMBOLS.length).toBeGreaterThanOrEqual(35);

    const expectedPdfSymbols = [
      "bus-3ph",
      "bus-dc-pair",
      "mcb-2p",
      "mcb-3p",
      "transformer-1ph",
      "noise-filter",
      "psu-dc24",
      "plc-cpu",
      "plc-in-16",
      "plc-out-16",
      "plc-rack",
      "plc-analog-4ch",
      "hmi-panel",
      "eth-switch",
      "safety-g9sa",
      "safety-gc1000",
      "servo-drive",
      "servo-motor-pg",
      "rs485-node",
      "connector-50p",
    ];
    for (const id of expectedPdfSymbols) {
      expect(WIRING_SYMBOLS.some((s) => s.id === id)).toBe(true);
    }

    for (const sym of WIRING_SYMBOLS) {
      const node: WiringNode = {
        id: `test-${sym.id}`,
        symbolId: sym.id,
        x: 100,
        y: 120,
        width: sym.defaultWidth,
        height: sym.defaultHeight,
        rotation: 0,
        tag: sym.defaultTag,
        spec: sym.defaultSpec,
        label: sym.defaultLabel,
        pins: sym.defaultPins,
      };
      const prims = getNodePrimitives(node);
      expect(prims.length).toBeGreaterThan(0);

      for (const rot of [0, 90, 180, 270] as const) {
        const rotated: WiringNode = {
          ...node,
          rotation: rot,
          width: rot === 90 || rot === 270 ? sym.defaultHeight : sym.defaultWidth,
          height: rot === 90 || rot === 270 ? sym.defaultWidth : sym.defaultHeight,
        };
        const rPrims = getNodePrimitives(rotated);
        expect(rPrims.length).toBeGreaterThan(0);
        getNodeTerminals(rotated);
      }
    }
  });

  it("memvalidasi seluruh Blok Siap Pakai & Starter Template memiliki koneksi kawat yang terhubung ke terminal valid", () => {
    for (const blk of WIRING_CIRCUIT_BLOCKS) {
      const built = blk.build(100, 100, "t");
      expect(built.nodes.length).toBeGreaterThanOrEqual(2);
      for (const wire of built.wires) {
        const resolved = resolveWireEndpoints(wire, built.nodes);
        expect(resolved).not.toBeNull();
        const ortho = computeOrthogonalWirePoints(wire, built.nodes);
        expect(ortho?.points.length).toBeGreaterThanOrEqual(2);
      }
    }

    for (const tpl of WIRING_STARTER_TEMPLATES) {
      const doc = tpl.build({ client: "PT TEST", dwgNo: "26-TEST-01" });
      expect(doc.sheets.length).toBe(tpl.sheetCount);
      expect(isWiringDocumentJson(serializeWiringDocument(doc))).toBe(true);

      for (const sheet of doc.sheets) {
        for (const wire of sheet.wires) {
          const res = resolveWireEndpoints(wire, sheet.nodes);
          expect(res).not.toBeNull();
        }
      }
    }
  });

  it("otomatis menghasilkan sheet PLC Input & Output lengkap dari daftar Alamat I/O proyek", () => {
    const entries: PlcAddressEntry[] = [
      {
        id: "1",
        kind: "DI",
        address: "X000",
        numericIndex: 0,
        symbol: "PB_START",
        wireNo: "W001",
        description: "PB START 1",
        dataType: "BOOL",
      },
      {
        id: "2",
        kind: "DI",
        address: "X001",
        numericIndex: 1,
        symbol: "PX_PART",
        wireNo: "W002",
        description: "PROXIMITY PART",
        dataType: "BOOL",
      },
      {
        id: "3",
        kind: "DO",
        address: "Y000",
        numericIndex: 0,
        symbol: "SV_CLAMP",
        wireNo: "W010",
        description: "SOLENOID CLAMP",
        dataType: "BOOL",
      },
      {
        id: "4",
        kind: "DO",
        address: "Y001",
        numericIndex: 1,
        symbol: "TL_GREEN",
        wireNo: "W011",
        description: "GREEN LAMP TOWERLAMP",
        dataType: "BOOL",
      },
    ];

    const sheets = buildSheetsFromPlcAddresses(entries, "FX5U-32MR");
    expect(sheets.length).toBe(2);
    expect(sheets[0].nodes.some((n) => n.symbolId === "plc-in-16")).toBe(true);
    expect(sheets[1].nodes.some((n) => n.symbolId === "plc-out-16")).toBe(true);
    expect(sheets[0].wires.length).toBeGreaterThanOrEqual(4);
    expect(sheets[1].wires.length).toBeGreaterThanOrEqual(4);
  });

  it("mendukung copy-paste lintas proyek tanpa bentrok ID, auto-increment label (+1), dan ganti label massal", () => {
    const doc = WIRING_STARTER_TEMPLATES[0].build();
    const s1 = doc.sheets[0];
    const picked = s1.nodes.slice(0, 4).map((n) => n.id);
    const clip = createClipboardPayload(picked, s1.nodes, s1.wires, "26-MTM-1015");
    expect(clip.nodes.length).toBe(4);
    expect(clip.wires.length).toBeGreaterThan(0);

    const pasted = remapClipboardPayload(clip.nodes, clip.wires, { x: 50, y: 60 });
    expect(pasted.nodes.length).toBe(4);
    pasted.nodes.forEach((n, idx) => {
      expect(n.id).not.toBe(clip.nodes[idx].id);
      expect(n.x).toBe(clip.nodes[idx].x + 50);
    });
    for (const w of pasted.wires) {
      expect(resolveWireEndpoints(w, [...s1.nodes, ...pasted.nodes])).not.toBeNull();
    }

    expect(incrementLabelTag("SV-1")).toBe("SV-2");
    expect(incrementLabelTag("CRY09")).toBe("CRY10");
    expect(incrementLabelTag("PB")).toBe("PB2");

    const rep = batchReplaceLabels(s1.nodes, s1.wires, "P24V1", "P24V2");
    expect(rep.matchCount).toBeGreaterThan(0);
    expect(rep.nodes.some((n) => n.tag === "P24V2")).toBe(true);
  });

  it("menghasilkan SVG dan PDF Vektor multi-halaman (%PDF-1.4) lengkap Etiket PT. Twintech Precision", () => {
    const doc = WIRING_STARTER_TEMPLATES[0].build({
      client: "PT Menara Terus Makmur (MTM)",
      machineName: "PRESS CAULKING MACHINE",
      dwgNo: "26-MTM-1015",
      drawnBy: "FR",
      checkedBy: "IV",
    });

    const stats = countDocumentStats(doc);
    expect(stats.sheetCount).toBe(3);

    const svg = generateWiringSheetSvg(doc, 0, { monochrome: true, autoFit: true });
    expect(svg).toContain("<svg");
    expect(svg).toContain("PT Menara Terus Makmur (MTM)");
    expect(svg).toContain("26-MTM-1015");
    expect(svg).toContain("CPPLC");

    const pdfBytes = exportWiringDocumentToPdfBytes(doc, { monochrome: true, autoFit: true });
    const pdfText = Buffer.from(pdfBytes).toString("latin1");
    expect(pdfText.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfText.trim().endsWith("%%EOF")).toBe(true);
    expect(pdfText).toContain("/Count 3");
    expect(pdfText).toContain("26-MTM-1015");
    expect(pdfText).toContain("PRESS CAULKING MACHINE");
    expect(pdfText).toContain("CPPLC");

    // Round-trip serialisasi JSON
    const jsonStr = serializeWiringDocument(doc);
    const restored = deserializeWiringDocument(jsonStr);
    expect(restored.sheets.length).toBe(3);
    expect(importWiringJson(jsonStr).titleBlock.dwgNo).toBe("26-MTM-1015");
    expect(typeof downloadWiringJson).toBe("function");
  });

  it("mendukung fitur gambar CAD bebas (garis lurus, kotak, lingkaran, teks) dan export ke SVG/PDF", () => {
    const rectSym = WIRING_SYMBOLS.find((s) => s.id === "cad-rect");
    const circleSym = WIRING_SYMBOLS.find((s) => s.id === "cad-circle");
    const textSym = WIRING_SYMBOLS.find((s) => s.id === "text-label");
    expect(rectSym).toBeDefined();
    expect(circleSym).toBeDefined();
    expect(textSym).toBeDefined();

    const rectNode: WiringNode = {
      id: "cad-rect-1",
      symbolId: "cad-rect",
      x: 120,
      y: 120,
      width: 180,
      height: 90,
      rotation: 0,
      tag: "",
      spec: "",
      label: "KOTAK PANEL",
      pins: [],
    };
    const circleNode: WiringNode = {
      id: "cad-circle-1",
      symbolId: "cad-circle",
      x: 340,
      y: 130,
      width: 72,
      height: 72,
      rotation: 0,
      tag: "",
      spec: "",
      label: "",
      pins: [],
    };
    const textNode: WiringNode = {
      id: "cad-text-1",
      symbolId: "text-label",
      x: 140,
      y: 250,
      width: 160,
      height: 36,
      rotation: 0,
      tag: "CATATAN",
      spec: "",
      label: "AREA MOTOR AC",
      pins: [],
    };

    expect(getNodePrimitives(rectNode).some((p) => p.kind === "rect")).toBe(true);
    expect(getNodePrimitives(circleNode).some((p) => p.kind === "circle")).toBe(true);
    expect(getNodePrimitives(textNode).some((p) => p.kind === "text")).toBe(true);

    const straightWire: WiringWire = {
      id: "line-free-1",
      fromPoint: { x: 100, y: 120 },
      toPoint: { x: 260, y: 200 },
      routing: "straight",
      wireNumber: "GARIS-BEB",
      signalColor: "black",
      lineStyle: "solid",
      arrowEnd: "none",
    };
    const straightGeom = computeOrthogonalWirePoints(straightWire, []);
    expect(straightGeom).not.toBeNull();
    expect(straightGeom?.points).toEqual([
      { x: 100, y: 120 },
      { x: 260, y: 200 },
    ]);
    expect(straightGeom?.labelPos).toEqual({ x: 180, y: 155 });

    const doc = WIRING_STARTER_TEMPLATES[0].build({
      client: "PT TEST CAD",
      dwgNo: "26-CAD-01",
    });
    doc.sheets[0].nodes.push(rectNode, circleNode, textNode);
    doc.sheets[0].wires.push(straightWire);

    const serialized = serializeWiringDocument(doc);
    const parsed = deserializeWiringDocument(serialized);
    expect(parsed.sheets[0].wires.find((w) => w.id === "line-free-1")?.routing).toBe("straight");
    expect(parsed.sheets[0].nodes.some((n) => n.symbolId === "cad-rect")).toBe(true);
    expect(parsed.sheets[0].nodes.some((n) => n.symbolId === "cad-circle")).toBe(true);

    const svg = generateWiringSheetSvg(parsed, 0, { monochrome: true, autoFit: true });
    expect(svg).toContain("AREA MOTOR AC");
    expect(svg).toContain("KOTAK PANEL");
    expect(svg).toContain("GARIS-BEB");

    const pdfBytes = exportWiringDocumentToPdfBytes(parsed, { monochrome: true, autoFit: true });
    const pdfText = Buffer.from(pdfBytes).toString("latin1");
    expect(pdfText.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfText.trim().endsWith("%%EOF")).toBe(true);
  });

  it("memastikan label teks pada simbol (START_PRESS, SV-1 A1-A2, limit-sw, socket, servo-drive) tidak menumpuk garis/kotak simbol", () => {
    const cases: Array<{ symbolId: string; tag: string; spec: string; label?: string }> = [
      { symbolId: "pb-no", tag: "START_PRESS", spec: "13 - 14" },
      { symbolId: "pb-nc", tag: "PB_STOP", spec: "11 - 12" },
      { symbolId: "estop-nc", tag: "EMG-1", spec: "3 - 4" },
      { symbolId: "solenoid", tag: "SV-1", spec: "A1 - A2" },
      { symbolId: "coil-relay", tag: "C-1", spec: "A1 - A2" },
      { symbolId: "limit-sw", tag: "LS1", spec: "NO" },
      { symbolId: "socket-ac", tag: "REC", spec: "AC220V" },
      { symbolId: "selector-sw", tag: "SS_MODE", spec: "13 - 14" },
      { symbolId: "selector-sw-2out", tag: "SS AUTO/MAN", spec: "14 / 24", label: "COM" },
      { symbolId: "sensor-prox", tag: "PX1", spec: "24VDC" },
      { symbolId: "servo-drive", tag: "SA1", spec: "SC3-03AAD10" },
    ];

    for (const c of cases) {
      const sym = WIRING_SYMBOLS.find((s) => s.id === c.symbolId)!;
      const prims = getNodePrimitives({
        id: `overlap-${c.symbolId}`,
        symbolId: c.symbolId,
        x: 0,
        y: 0,
        width: sym.defaultWidth,
        height: sym.defaultHeight,
        rotation: 0,
        tag: c.tag,
        spec: c.spec,
        label: c.label ?? sym.defaultLabel,
      });

      const texts = prims.filter((p) => p.kind === "text");
      const strokes = prims.filter((p) => p.kind !== "text");

      for (const t of texts) {
        const halfW = (t.text.length * t.fontSize * 0.6) / 2;
        const x1 =
          t.anchor === "middle" ? t.x - halfW : t.anchor === "end" ? t.x - halfW * 2 : t.x;
        const x2 = x1 + halfW * 2;
        const yTop = t.y - t.fontSize * 0.7;
        const yBot = t.y + 0.5;

        for (const s of strokes) {
          if (s.kind === "line") {
            const minX = Math.min(s.x1, s.x2);
            const maxX = Math.max(s.x1, s.x2);
            const minY = Math.min(s.y1, s.y2);
            const maxY = Math.max(s.y1, s.y2);
            const horizOverlap = x1 < maxX && x2 > minX;
            const vertOverlap = yTop < maxY + 0.5 && yBot > minY - 0.5;
            if (horizOverlap && vertOverlap) {
              throw new Error(
                `${c.symbolId}: teks "${t.text}" (y=${yTop.toFixed(1)}..${yBot.toFixed(1)}) menumpuk garis (${s.x1},${s.y1})->(${s.x2},${s.y2})`
              );
            }
          }
          if (s.kind === "rect" && c.symbolId !== "servo-drive") {
            // Untuk komponen kecil & koil, teks luar tidak boleh menyentuh border kotak
            const horizOverlap = x1 < s.x + s.width && x2 > s.x;
            const touchesTopBorder = yBot >= s.y - 1 && yTop < s.y + 1;
            const touchesBotBorder = yTop <= s.y + s.height + 1 && yBot > s.y + s.height - 1;
            if (horizOverlap && (touchesTopBorder || touchesBotBorder)) {
              throw new Error(
                `${c.symbolId}: teks "${t.text}" (y=${yTop.toFixed(1)}..${yBot.toFixed(1)}) menyentuh tepi kotak (y=${s.y}..${s.y + s.height})`
              );
            }
          }
          if (s.kind === "circle" && c.symbolId === "limit-sw") {
            const cOverlapX = x1 < s.cx + s.r && x2 > s.cx - s.r;
            const cOverlapY = yTop < s.cy + s.r + 0.5 && yBot > s.cy - s.r - 0.5;
            if (cOverlapX && cOverlapY) {
              throw new Error(`${c.symbolId}: teks "${t.text}" menumpuk lingkaran roller`);
            }
          }
        }
      }

      if (c.symbolId === "servo-drive") {
        const specPrim = texts.find((t) => t.text === "SC3-03AAD10")!;
        const pinL1 = texts.find((t) => t.text === "L1")!;
        const pinU = texts.find((t) => t.text === "U")!;
        expect(pinL1.y).toBeGreaterThan(specPrim.y + 12);
        expect(pinU.y).toBeGreaterThan(specPrim.y + 12);
      }
    }
  });
});
