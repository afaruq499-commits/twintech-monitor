import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dxfToSvg } from "@/lib/cad/dxf-to-svg";
import { resolveOfficialPartAsset } from "@/lib/official-part-assets";
import { auditPanelLayoutAssets } from "@/lib/official-part-audit";
import type { PanelComponentInput, PanelLayoutItem } from "@/lib/panel-layout-template";
import generatedAssets from "@/lib/official-part-assets.generated.json";

describe("DXF-to-SVG pure TypeScript converter", () => {
  it("converts LINE, LWPOLYLINE, CIRCLE, ARC and BLOCK/INSERT into valid SVG", () => {
    const sampleDxf = [
      "0", "SECTION",
      "2", "BLOCKS",
      "0", "BLOCK",
      "2", "TERM_BLK",
      "10", "0", "20", "0",
      "0", "CIRCLE", "8", "OUTLINE", "10", "0", "20", "0", "40", "2.5",
      "0", "ENDBLK",
      "0", "ENDSEC",
      "0", "SECTION",
      "2", "ENTITIES",
      "0", "LWPOLYLINE", "8", "0", "90", "4", "70", "1",
      "10", "0", "20", "0",
      "10", "50", "20", "0",
      "10", "50", "20", "100",
      "10", "0", "20", "100",
      "0", "LINE", "8", "0", "10", "0", "20", "50", "11", "50", "21", "50",
      "0", "LINE", "8", "0", "10", "5", "20", "15", "11", "45", "21", "15",
      "0", "LINE", "8", "0", "10", "5", "20", "85", "11", "45", "21", "85",
      "0", "ARC", "8", "0", "10", "25", "20", "25", "40", "10", "50", "0", "51", "180",
      "0", "INSERT", "8", "0", "2", "TERM_BLK", "10", "25", "20", "75", "41", "1", "42", "1",
      "0", "LINE", "8", "DIMENSION", "10", "-20", "20", "-20", "11", "70", "21", "120",
      "0", "ENDSEC",
      "0", "EOF",
    ].join("\n");

    const result = dxfToSvg(sampleDxf, { targetAspectRatio: 0.5 });
    expect(result).not.toBeNull();
    expect(result!.entityCount).toBeGreaterThanOrEqual(6);
    expect(result!.svg).toContain("<svg ");
    expect(result!.svg).toContain("</svg>");
    // 50x100 geometry + 3% SVG margin on both sides => 53 x 106
    expect(result!.width).toBeCloseTo(53, 1);
    expect(result!.height).toBeCloseTo(106, 1);
  });

  it("picks the view cluster matching targetAspectRatio when multiple orthographic views exist", () => {
    const twoViewsDxf = [
      "0", "SECTION", "2", "ENTITIES",
      // Front view cluster (x=0..90, y=0..140 -> AR ~0.64, >= 4 primitives)
      "0", "LWPOLYLINE", "8", "0", "90", "4", "70", "1",
      "10", "0", "20", "0", "10", "90", "20", "0", "10", "90", "20", "140", "10", "0", "20", "140",
      "0", "CIRCLE", "8", "0", "10", "45", "20", "70", "40", "12",
      "0", "LINE", "8", "0", "10", "10", "20", "20", "11", "80", "21", "20",
      "0", "LINE", "8", "0", "10", "10", "20", "120", "11", "80", "21", "120",
      // Distant side view cluster (x=400..440, y=0..140 -> AR ~0.28, >= 4 primitives)
      "0", "LWPOLYLINE", "8", "0", "90", "4", "70", "1",
      "10", "400", "20", "0", "10", "440", "20", "0", "10", "440", "20", "140", "10", "400", "20", "140",
      "0", "LINE", "8", "0", "10", "405", "20", "30", "11", "435", "21", "30",
      "0", "LINE", "8", "0", "10", "405", "20", "70", "11", "435", "21", "70",
      "0", "LINE", "8", "0", "10", "405", "20", "110", "11", "435", "21", "110",
      "0", "ENDSEC", "0", "EOF",
    ].join("\n");

    const frontRes = dxfToSvg(twoViewsDxf, { targetAspectRatio: 90 / 140 });
    expect(frontRes).not.toBeNull();
    // 90x140 front cluster selected (+ 3% margin on each side)
    expect(frontRes!.width).toBeCloseTo(95.4, 1);
    expect(frontRes!.height).toBeCloseTo(148.4, 1);
  });

  it("returns null on empty or non-geometry text", () => {
    expect(dxfToSvg("")).toBeNull();
    expect(dxfToSvg("not a dxf file at all")).toBeNull();
  });
});

describe("Downloaded official manufacturer assets integrity", () => {
  it("verifies all referenced files exist on disk with valid magic bytes and size under budget", () => {
    expect(generatedAssets.length).toBeGreaterThanOrEqual(20);
    let totalBytes = 0;

    for (const entry of generatedAssets) {
      expect(Boolean(entry.frontImagePath || entry.cad2dPath)).toBe(true);

      if (entry.frontImagePath) {
        const diskPath = path.resolve("public", entry.frontImagePath.replace(/^\/+/, ""));
        expect(fs.existsSync(diskPath), `Missing file ${diskPath}`).toBe(true);
        const buf = fs.readFileSync(diskPath);
        expect(buf.length).toBeGreaterThan(100);
        totalBytes += buf.length;

        const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
        const isGif = buf.subarray(0, 3).toString("ascii") === "GIF";
        const isWebp = buf.subarray(0, 4).toString("ascii") === "RIFF";
        expect(isJpg || isPng || isGif || isWebp, `Invalid image magic bytes: ${diskPath}`).toBe(true);
      }

      if (entry.cad2dPath) {
        const diskPath = path.resolve("public", entry.cad2dPath.replace(/^\/+/, ""));
        expect(fs.existsSync(diskPath), `Missing CAD SVG ${diskPath}`).toBe(true);
        const text = fs.readFileSync(diskPath, "utf8");
        expect(text).toContain("<svg ");
        expect(text).toContain("</svg>");
        totalBytes += Buffer.byteLength(text, "utf8");
      }
    }

    expect(totalBytes).toBeLessThan(10 * 1024 * 1024);
  });
});

describe("Official asset resolution and missing-part audit", () => {
  it("resolves official vendor parts accurately and flags complete TDK CAD+Photo pairs", () => {
    const xb2Spring = resolveOfficialPartAsset({ partType: "XB2BD45C", partName: "Selector Switch 2P Spring" });
    expect(xb2Spring.hasPhoto).toBe(true);
    expect(xb2Spring.brand).toBe("Schneider");
    expect(xb2Spring.frontImagePath).toContain("schneider-xb2bd-spring");

    const lc1d = resolveOfficialPartAsset({ partType: "LC1D12M7", partName: "Contactor" });
    expect(lc1d.hasPhoto).toBe(true);
    expect(lc1d.frontImagePath).toContain("schneider-lc1d12");

    const lrd = resolveOfficialPartAsset({ partType: "LRD14", partName: "Overload" });
    expect(lrd.hasPhoto).toBe(true);
    expect(lrd.frontImagePath).toContain("schneider-lrd14");

    const fx5u = resolveOfficialPartAsset({ partType: "FX5U-32MR/ES", partName: "PLC Mitsubishi" });
    expect(fx5u.hasPhoto).toBe(true);
    expect(fx5u.brand).toBe("Mitsubishi");

    const tdk = resolveOfficialPartAsset({ partType: "RTEN-5020D", partName: "Noise Filter 3P" });
    expect(tdk.status).toBe("COMPLETE");
    expect(tdk.hasPhoto).toBe(true);
    expect(tdk.has2dCad).toBe(true);

    const omron = resolveOfficialPartAsset({ partType: "S8VK-C12024", partName: "Power Supply 24V" });
    expect(omron.hasPhoto).toBe(true);

    const moxa = resolveOfficialPartAsset({ partType: "EDS-205A", partName: "Hub Switch 5P" });
    expect(moxa.hasPhoto).toBe(true);
  });

  it("marks OEM/local parts without public CAD sites as MISSING (no fake clipart)", () => {
    for (const sample of [
      { partType: "FORT-PB-22", partName: "Push Button FORT", brand: "FORT" },
      { partType: "TBR-20", partName: "Terminal Block TBR", brand: "TBR" },
      { partType: "Kasuga 10A", partName: "Terminal Blok Kasuga", brand: "Kasuga" },
      { partType: "ST-1482", partName: "Stop Kontak Uticon", brand: "Uticon" },
    ]) {
      const res = resolveOfficialPartAsset(sample);
      expect(res.status).toBe("MISSING");
      expect(res.hasPhoto).toBe(false);
      expect(res.has2dCad).toBe(false);
      expect(res.portal.noOfficialCadSite).toBe(true);
    }
  });

  it("promotes asset status when custom DXF SVG or photo is uploaded", () => {
    const promoted = resolveOfficialPartAsset({
      partType: "TBR-20",
      partName: "Terminal TBR",
      custom2dCadSvg: '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>',
      customPhotoUrl: "data:image/jpeg;base64,/9j/4AAQ",
    });
    expect(promoted.status).toBe("COMPLETE");
    expect(promoted.has2dCad).toBe(true);
    expect(promoted.hasPhoto).toBe(true);
  });

  it("audits all layout surfaces and unplaced panel PR components while excluding field sensors/enclosures", () => {
    const mainItems: PanelLayoutItem[] = [
      {
        id: "m1",
        type: "COMPONENT",
        componentId: "c1",
        name: "Noise Filter 3P",
        partType: "RTEN-5020D",
        partName: "Filter TDK",
        category: "NOISE_FILTER",
        xMm: 10,
        yMm: 10,
        widthMm: 94,
        heightMm: 145,
      },
      {
        id: "m2",
        type: "COMPONENT",
        componentId: "c2",
        name: "Terminal TBR-20",
        partType: "TBR-20",
        partName: "Terminal Block",
        category: "TERMINAL",
        xMm: 10,
        yMm: 200,
        widthMm: 150,
        heightMm: 40,
      },
    ];
    const hmiItems: PanelLayoutItem[] = [
      {
        id: "h1",
        type: "COMPONENT",
        componentId: "c3",
        name: "HMI GOT",
        partType: "GS2107-WTBD",
        partName: "Touch Screen",
        category: "HMI",
        xMm: 50,
        yMm: 50,
        widthMm: 206,
        heightMm: 155,
      },
    ];
    const prComponents: PanelComponentInput[] = [
      {
        id: "c1",
        partType: "RTEN-5020D",
        partName: "Filter TDK",
        qty: 1,
        kelompok: "POWER",
        supplier: "TDK",
      },
      {
        id: "c4",
        partType: "KV-8000",
        partName: "PLC Keyence",
        qty: 1,
        kelompok: "PLC",
        supplier: "Keyence",
      },
      {
        id: "sensor1",
        partType: "E2E-X5ME1",
        partName: "Proximity Sensor M18",
        qty: 2,
        kelompok: "SENSOR",
        supplier: "Omron",
      },
      {
        id: "box1",
        partType: "Panel Box 600x800",
        partName: "Box Panel Outdoor",
        qty: 1,
        kelompok: "PANEL",
      },
    ];

    const summary = auditPanelLayoutAssets({
      mainItems,
      hmiItems,
      opMountingItems: [],
      prComponents,
    });

    expect(summary.totalCount).toBe(4); // m1 (TDK), m2 (TBR-20), h1 (GS2107), c4 (KV-8000 unplaced)
    expect(summary.completeCount).toBe(1); // TDK RTEN-5020D
    expect(summary.partialCount).toBe(1); // GS2107-WTBD (Photo only, no DXF)
    expect(summary.missingCount).toBe(2); // TBR-20 & KV-8000
    expect(summary.missingForPdf.map((r) => r.partType)).toEqual(
      expect.arrayContaining(["TBR-20", "KV-8000", "GS2107-WTBD"])
    );
    expect(summary.rows.find((r) => r.partType === "E2E-X5ME1")).toBeUndefined();
    expect(summary.rows.find((r) => r.partType === "Panel Box 600x800")).toBeUndefined();
  });
});
