import { describe, expect, it } from "vitest";
import {
  applySelectorPositionToFields,
  detectSelectorSwitchInfo,
  resolvePartVisualSpec,
} from "../src/lib/part-visual-classifier";
import {
  CAMERA_3D_PRESETS,
  getComponentExtrusionHeightMm,
  projectScreenDeltaToPanelPlane,
} from "../src/lib/panel-3d-math";
import { DEFAULT_PR_CATALOG } from "../src/lib/pr-catalog-default";

describe("Part Visual Classifier & Selector Switch 1/2/3 Posisi", () => {
  it("detects Selector Switch 1-Posisi (ON-OFF / 1NO) correctly", () => {
    const idec1 = detectSelectorSwitchInfo({
      partType: "YW1S-2E10",
      partName: "Selector Switch 1-Posisi (ON-OFF / 1 Output)",
      merek: "IDEC",
    });
    expect(idec1?.variant).toBe("1_POSISI");
    expect(idec1?.contactSpec).toBe("1NO");
    expect(idec1?.perluKonfirmasiPosisi).toBe(false);

    const fort1 = detectSelectorSwitchInfo({
      partType: "ASW210",
      partName: "Saklar Putar 1 Output",
      spesifikasi: "1NO",
    });
    expect(fort1?.variant).toBe("1_POSISI");

    const key1 = detectSelectorSwitchInfo({
      partType: "YW1K-2AE10",
      partName: "Key Selector Switch 1-Posisi ON-OFF",
    });
    expect(key1?.variant).toBe("1_POSISI");
    expect(key1?.isKeySwitch).toBe(true);
  });

  it("detects Selector Switch 2-Posisi (Auto/Manual / 2 Output) and flags generic ones", () => {
    const idec2 = detectSelectorSwitchInfo({
      partType: "YW1S-2E11",
      partName: "Selector Switch 2-Posisi (Stay-put)",
      spesifikasi: "22mm, 2-posisi (1NO 1NC / 2NO)",
    });
    expect(idec2?.variant).toBe("2_POSISI");
    expect(idec2?.perluKonfirmasiPosisi).toBe(false);

    const key2 = detectSelectorSwitchInfo({
      partType: "AR22JR-2A 11 B B Z9",
      partName: "Key Selector Switch 2-Position (1NO 1NC)",
      spesifikasi: "Ø22mm Key Switch 2-Position 90-degree 1NO+1NC",
    });
    expect(key2?.variant).toBe("2_POSISI");
    expect(key2?.isKeySwitch).toBe(true);

    const ambiguous = detectSelectorSwitchInfo({
      partType: "SS-MODE",
      partName: "Selector Switch",
    });
    expect(ambiguous?.variant).toBe("2_POSISI");
    expect(ambiguous?.perluKonfirmasiPosisi).toBe(true);
  });

  it("detects Selector Switch 3-Posisi (1-OFF-2) correctly", () => {
    const pos3 = detectSelectorSwitchInfo({
      partType: "YW1S-3E20",
      partName: "Selector Switch 3-Posisi Manual-Off-Auto",
      spesifikasi: "2NO",
    });
    expect(pos3?.variant).toBe("3_POSISI");
    expect(pos3?.contactSpec).toBe("2NO");
    expect(pos3?.perluKonfirmasiPosisi).toBe(false);
  });

  it("never misclassifies LOTO Main Switch, Hub Switch, Reed Switch, or PLC as Selector Switch", () => {
    expect(
      detectSelectorSwitchInfo({
        partType: "EZAROTE",
        partName: "Main Switch Rotary Isolator (LOTO)",
      })
    ).toBeNull();
    expect(
      detectSelectorSwitchInfo({
        partType: "NS-205",
        partName: "Industrial Ethernet Hub Switch 5-Port",
      })
    ).toBeNull();
    expect(
      detectSelectorSwitchInfo({
        partType: "D-M9B",
        partName: "Reed Switch Auto Switch Silinder",
      })
    ).toBeNull();
    expect(
      detectSelectorSwitchInfo({
        partType: "FX5U-32MR/ES",
        partName: "Compact PLC Unit",
      })
    ).toBeNull();
  });

  it("updates model codes and PR text cleanly via applySelectorPositionToFields", () => {
    const toOne = applySelectorPositionToFields(
      {
        partType: "YW1S-2E11",
        partName: "Selector Switch",
        catatanPr: "Ø22mm Panel OP",
      },
      "1_POSISI"
    );
    expect(toOne.partType).toBe("YW1S-2E10");
    expect(toOne.partName).toContain("1-Posisi");
    expect(toOne.catatanPr).toContain("1 Posisi Kerja");

    const toThree = applySelectorPositionToFields(
      {
        partType: "ASW211",
        partName: "Selector Switch 2-Posisi",
        catatanPr: "2 Posisi Kerja",
      },
      "3_POSISI"
    );
    expect(toThree.partType).toBe("ASW320");
    expect(toThree.partName).toContain("3-Posisi");
    expect(toThree.catatanPr).toContain("3 Posisi Kerja");
  });

  it("resolves diverse PR part archetypes & buying details accurately", () => {
    expect(
      resolvePartVisualSpec({ partType: "FX5U-32MR/ES", partName: "PLC Compact" })
        .archetype
    ).toBe("PLC_COMPACT");
    expect(
      resolvePartVisualSpec({ partType: "E-DFAS04P", partName: "Misumi Servo Drive" })
        .archetype
    ).toBe("SERVO_DRIVE");

    const mcb3 = resolvePartVisualSpec({
      partType: "NXB-63 3P",
      partName: "MCB 3 Pole 16A",
      spesifikasi: "3P 16A",
    });
    expect(mcb3.archetype).toBe("MCB");
    expect(mcb3.poleCount).toBe(3);

    const prox = resolvePartVisualSpec({
      partType: "E2E-X2D1-N",
      partName: "Proximity Sensor Induktif M8",
    });
    expect(prox.archetype).toBe("PROXIMITY_SENSOR");
    expect(prox.sensorThread).toBe("M8");

    expect(
      resolvePartVisualSpec({
        partType: "SY5120-5LZD-01",
        partName: "Solenoid Valve 5/2",
      }).archetype
    ).toBe("SOLENOID_VALVE");
  });

  it("ensures DEFAULT_PR_CATALOG contains both 1-posisi and 2-posisi selector switches without duplicate keys", () => {
    const keys = new Set<string>();
    for (const item of DEFAULT_PR_CATALOG) {
      const k = `${item.nama.trim().toLowerCase()}||${item.tipeModel.trim().toLowerCase()}||${(item.spesifikasi ?? "").trim().toLowerCase()}`;
      expect(keys.has(k)).toBe(false);
      keys.add(k);
    }

    expect(DEFAULT_PR_CATALOG.some((i) => i.tipeModel === "YW1S-2E10")).toBe(true);
    expect(DEFAULT_PR_CATALOG.some((i) => i.tipeModel === "ASW210")).toBe(true);
    expect(DEFAULT_PR_CATALOG.some((i) => i.tipeModel === "YW1S-2E11")).toBe(true);
  });
});

describe("Panel 3D Extrusion & Projection Math", () => {
  it("computes realistic extrusion dimensions by category and duct profile", () => {
    const rail = getComponentExtrusionHeightMm({
      type: "DIN_RAIL",
      category: "ACCESSORY",
      widthMm: 400,
    });
    expect(rail.zHeightMm).toBe(8);

    const duct = getComponentExtrusionHeightMm({
      type: "DUCT_HORIZONTAL",
      category: "ACCESSORY",
      profileSize: "45x65",
      widthMm: 400,
    });
    expect(duct.zHeightMm).toBe(65);
    expect(duct.shape).toBe("DUCT");

    const psu = getComponentExtrusionHeightMm({
      type: "COMPONENT",
      category: "POWER_SUPPLY",
      widthMm: 42,
    });
    expect(psu.zHeightMm).toBeGreaterThan(90);

    const estop = getComponentExtrusionHeightMm({
      type: "COMPONENT",
      category: "EMERGENCY_STOP",
      widthMm: 40,
    });
    expect(estop.shape).toBe("ROUND_DOOR");
    expect(estop.rearDepthMm).toBeGreaterThan(20);
  });

  it("projects screen cursor deltas onto rotated panel plane without singularity", () => {
    const straight = projectScreenDeltaToPanelPlane(100, 50, {
      pitchDeg: 0,
      yawDeg: 0,
      zoom: 1,
    });
    expect(Math.round(straight.dxMm)).toBe(100);
    expect(Math.round(straight.dyMm)).toBe(50);

    const iso = projectScreenDeltaToPanelPlane(72, 36, CAMERA_3D_PRESETS.ISO_RIGHT);
    expect(Number.isFinite(iso.dxMm)).toBe(true);
    expect(Number.isFinite(iso.dyMm)).toBe(true);
    expect(iso.dxMm).toBeGreaterThan(0);

    const extreme = projectScreenDeltaToPanelPlane(40, 40, {
      pitchDeg: 89,
      yawDeg: -89,
      zoom: 0.5,
    });
    expect(Number.isFinite(extreme.dxMm)).toBe(true);
    expect(Number.isFinite(extreme.dyMm)).toBe(true);
  });
});
