import { describe, expect, it } from "vitest";
import {
  applySelectorPositionToFields,
  detectSelectorSwitchInfo,
  detectSwitchActionSpec,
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
    expect(DEFAULT_PR_CATALOG.some((i) => i.tipeModel === "XB2BD25C")).toBe(true);
    expect(DEFAULT_PR_CATALOG.some((i) => i.tipeModel === "XB2BD45C")).toBe(true);
    expect(DEFAULT_PR_CATALOG.some((i) => i.tipeModel === "XB2BG61C")).toBe(true);
    expect(DEFAULT_PR_CATALOG.some((i) => i.tipeModel === "YW1B-A1E11")).toBe(true);
  });
});

describe("Switch & Button Action Mechanism Decoder (Spring vs Stay-Put, Momentary vs Latching)", () => {
  it("decodes XB2BD45C Black 22mm as SPRING RETURN Right->Left (1NO+1NC) even with stale 3-pos partName", () => {
    const res = detectSwitchActionSpec({
      partType: "XB2BD45C Black 22mm",
      partName: "Selector Switch 3-Posisi (1-OFF-2 / 2NO)",
      merek: "Schneider",
    });
    expect(res).not.toBeNull();
    expect(res?.deviceCategory).toBe("SELECTOR_SWITCH");
    expect(res?.mechanism).toBe("SPRING_RETURN");
    expect(res?.isSpringOrMomentary).toBe(true);
    expect(res?.microStamp).toBe("SPR");
    expect(res?.contactSpec).toBe("1NO + 1NC");
    expect(res?.counterpartHint).toContain("XB2BD25C");
    expect(res?.decodedFromModelCode).toBe(true);

    const visual = resolvePartVisualSpec({
      partType: "XB2BD45C Black 22mm",
      partName: "Selector Switch 3-Posisi (1-OFF-2 / 2NO)",
    });
    expect(visual.switchAction?.mechanism).toBe("SPRING_RETURN");
    expect(visual.badgeText).toContain("SPRING RETURN");
  });

  it("distinguishes Schneider Stay-Put vs Spring Return selector switches (XB2 / XB4 / XB5)", () => {
    for (const stayCode of ["XB2BD21C", "XB2BD25C", "XB2BD33C", "XB4BD21", "XB5AD25"]) {
      const res = detectSwitchActionSpec({ partType: stayCode });
      expect(res?.mechanism).toBe("STAY_PUT");
      expect(res?.isSpringOrMomentary).toBe(false);
      expect(res?.microStamp).toBe("STAY");
    }

    for (const springCode of ["XB2BD41C", "XB2BD53C", "XB4BD41", "XB4BD53", "XB5AD41", "XB5AD53"]) {
      const res = detectSwitchActionSpec({ partType: springCode });
      expect(res?.mechanism).toBe("SPRING_RETURN");
      expect(res?.isSpringOrMomentary).toBe(true);
      expect(res?.microStamp).toBe("SPR");
    }
  });

  it("decodes Schneider Key Switches (XB2BG21C, XB2BG41C, XB2BG61C, XB2BG33C, XB2BG03C) & key withdrawal", () => {
    const bg21 = detectSwitchActionSpec({ partType: "XB2BG21C" });
    expect(bg21?.deviceCategory).toBe("KEY_SWITCH");
    expect(bg21?.mechanism).toBe("STAY_PUT");
    expect(bg21?.keyWithdrawal).toContain("Kiri");
    expect(bg21?.contactSpec).toBe("1NO");

    const bg41 = detectSwitchActionSpec({ partType: "XB2BG41C" });
    expect(bg41?.deviceCategory).toBe("KEY_SWITCH");
    expect(bg41?.mechanism).toBe("STAY_PUT");
    expect(bg41?.keyWithdrawal).toContain("Kiri & Kanan");

    const bg61 = detectSwitchActionSpec({ partType: "XB2BG61C" });
    expect(bg61?.deviceCategory).toBe("KEY_SWITCH");
    expect(bg61?.mechanism).toBe("SPRING_RETURN");
    expect(bg61?.isSpringOrMomentary).toBe(true);
    expect(bg61?.keyWithdrawal).toContain("Kiri");
    expect(bg61?.counterpartHint).toContain("XB2BG21C");

    const bg33 = detectSwitchActionSpec({ partType: "XB2BG33C" });
    expect(bg33?.mechanism).toBe("STAY_PUT");
    expect(bg33?.keyWithdrawal).toContain("Tengah");
    expect(bg33?.contactSpec).toBe("2NO");

    const bg03 = detectSwitchActionSpec({ partType: "XB2BG03C" });
    expect(bg03?.mechanism).toBe("STAY_PUT");
    expect(bg03?.keyWithdrawal).toContain("Semua posisi");
  });

  it("decodes IDEC, Fuji Electric, Omron, and Autonics selector & key switches accurately", () => {
    // IDEC
    expect(detectSwitchActionSpec({ partType: "YW1S-2E11" })?.mechanism).toBe("STAY_PUT");
    expect(detectSwitchActionSpec({ partType: "YW1S-21E11" })?.mechanism).toBe("SPRING_RETURN");
    expect(detectSwitchActionSpec({ partType: "YW1S-33E20" })?.mechanism).toBe("SPRING_RETURN");

    const idecKeyStay = detectSwitchActionSpec({ partType: "YW1K-2AE11" });
    expect(idecKeyStay?.deviceCategory).toBe("KEY_SWITCH");
    expect(idecKeyStay?.mechanism).toBe("STAY_PUT");
    expect(idecKeyStay?.keyWithdrawal).toContain("Semua posisi");

    const idecKeySpring = detectSwitchActionSpec({ partType: "YW1K-21E11" });
    expect(idecKeySpring?.deviceCategory).toBe("KEY_SWITCH");
    expect(idecKeySpring?.mechanism).toBe("SPRING_RETURN");

    // Fuji
    expect(detectSwitchActionSpec({ partType: "AR22PR-211B Z9" })?.mechanism).toBe("STAY_PUT");
    expect(detectSwitchActionSpec({ partType: "AR22PR-011B Z9" })?.mechanism).toBe("SPRING_RETURN");
    const fujiKeyStay = detectSwitchActionSpec({ partType: "AR22JR-2A 11 B B Z9" });
    expect(fujiKeyStay?.deviceCategory).toBe("KEY_SWITCH");
    expect(fujiKeyStay?.mechanism).toBe("STAY_PUT");
    expect(fujiKeyStay?.contactSpec).toBe("1NO + 1NC");
    const fujiKeySpring = detectSwitchActionSpec({ partType: "AR22JR-0A10A" });
    expect(fujiKeySpring?.deviceCategory).toBe("KEY_SWITCH");
    expect(fujiKeySpring?.mechanism).toBe("SPRING_RETURN");

    // Omron
    expect(detectSwitchActionSpec({ partType: "A22NS-2BM-NRA-G101" })?.mechanism).toBe("STAY_PUT");
    expect(detectSwitchActionSpec({ partType: "A22NS-2BL-NRA-G101" })?.mechanism).toBe("SPRING_RETURN");

    // Autonics
    const s2srStay = detectSwitchActionSpec({ partType: "S2SR-S7R2A" });
    expect(s2srStay?.mechanism).toBe("STAY_PUT");
    expect(s2srStay?.contactSpec).toBe("2NO");
    const s2srSpring = detectSwitchActionSpec({ partType: "S2SR-S1A" });
    expect(s2srSpring?.mechanism).toBe("SPRING_RETURN");
    expect(s2srSpring?.contactSpec).toBe("1NO");
  });

  it("distinguishes Push Buttons: Momentary vs Latching/Alternate", () => {
    for (const mom of ["YW1B-M1E10", "YW1L-MF2E11Q", "XB2BA31C", "XB2-BW33B1C", "AR22F010", "S2PR-P1YA"]) {
      const res = detectSwitchActionSpec({ partType: mom });
      expect(res?.deviceCategory).toBe("PUSH_BUTTON");
      expect(res?.mechanism).toBe("MOMENTARY");
      expect(res?.isSpringOrMomentary).toBe(true);
      expect(res?.microStamp).toBe("MOM");
    }

    for (const latch of ["YW1B-A1E11", "AR22F511", "XB4BH31"]) {
      const res = detectSwitchActionSpec({ partType: latch });
      expect(res?.deviceCategory).toBe("PUSH_BUTTON");
      expect(res?.mechanism).toBe("LATCHING");
      expect(res?.isSpringOrMomentary).toBe(false);
      expect(res?.microStamp).toBe("LOCK");
    }

    const byText = detectSwitchActionSpec({
      partType: "PB-MODE",
      partName: "Push Button Latching Alternate 22mm",
    });
    expect(byText?.mechanism).toBe("LATCHING");
  });

  it("identifies Emergency Stop release mechanisms and excludes Legend Plates", () => {
    expect(detectSwitchActionSpec({ partType: "YW1B-V4E02" })?.mechanism).toBe("TURN_RELEASE");
    expect(detectSwitchActionSpec({ partType: "XB2BS542C" })?.mechanism).toBe("TURN_RELEASE");
    expect(detectSwitchActionSpec({ partType: "XB2BT42C" })?.mechanism).toBe("PULL_RELEASE");
    expect(detectSwitchActionSpec({ partType: "XB4BS9445" })?.mechanism).toBe("KEY_RELEASE");
    expect(
      detectSwitchActionSpec({
        partType: "HNAV-27",
        partName: "Emergency Stop Legend Plate",
      })
    ).toBeNull();
  });

  it("flags generic switches/buttons lacking spring/momentary clarity and detects text conflicts", () => {
    const unknownSel = detectSwitchActionSpec({
      partType: "SS-MODE",
      partName: "Selector Switch",
    });
    expect(unknownSel?.mechanism).toBe("UNKNOWN");
    expect(unknownSel?.needsConfirmation).toBe(true);
    expect(unknownSel?.microStamp).toBe("CEK?");

    const unknownPb = detectSwitchActionSpec({
      partType: "PB-1",
      partName: "Push Button 22mm",
    });
    expect(unknownPb?.mechanism).toBe("UNKNOWN");
    expect(unknownPb?.needsConfirmation).toBe(true);

    const conflict = detectSwitchActionSpec({
      partType: "XB2BD45C",
      partName: "Selector Switch",
      spesifikasi: "Stay-put 1NO+1NC",
    });
    expect(conflict?.mechanism).toBe("SPRING_RETURN");
    expect(conflict?.hasTextConflict).toBe(true);
    expect(conflict?.conflictMessage).toContain("SPRING RETURN");
  });

  it("returns null for non-switch parts (LOTO isolator, Hub switch, Reed switch, PLC, Pilot Lamp)", () => {
    for (const nonSwitch of [
      { partType: "EZAROTE", partName: "Main Switch Rotary Isolator (LOTO)" },
      { partType: "NS-205", partName: "Industrial Ethernet Hub Switch 5-Port" },
      { partType: "D-M9B", partName: "Reed Switch Silinder" },
      { partType: "FX5U-32MR/ES", partName: "Compact PLC Unit" },
      { partType: "YW1P-2EQ24V-S", partName: "Pilot Lamp LED 24VDC" },
    ]) {
      expect(detectSwitchActionSpec(nonSwitch)).toBeNull();
    }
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
