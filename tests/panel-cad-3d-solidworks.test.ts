import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  buildFullCabinetAssembly3D,
  buildPanelItem3DGroup,
  disposeObject3D,
  getSolidModelProfile,
} from "../src/lib/panel-3d-cad-builders";
import type {
  OuterPanelLayoutData,
  PanelLayoutData,
  PanelLayoutItem,
} from "../src/lib/panel-layout-template";

function makeItem(overrides: Partial<PanelLayoutItem>): PanelLayoutItem {
  return {
    id: overrides.id ?? "item-1",
    type: overrides.type ?? "COMPONENT",
    name: overrides.name ?? "Part",
    category: overrides.category ?? "OTHER",
    xMm: overrides.xMm ?? 0,
    yMm: overrides.yMm ?? 0,
    widthMm: overrides.widthMm ?? 45,
    heightMm: overrides.heightMm ?? 85,
    ...overrides,
  };
}

function countMeshesAndEdges(root: THREE.Object3D): {
  meshes: number;
  edges: number;
} {
  let meshes = 0;
  let edges = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshes += 1;
    if ((obj as THREE.LineSegments).isLineSegments) edges += 1;
  });
  return { meshes, edges };
}

describe("SolidWorks 3D CAD Builders & Profiles", () => {
  it("maps major industrial part families to distinct solid profiles with realistic Z depth", () => {
    const samples: Array<{
      item: PanelLayoutItem;
      expectedKind: string;
      minDepth: number;
    }> = [
      {
        item: makeItem({ name: "PLC FX5U-32M", category: "PLC", specificModel: "FX5U_32", widthMm: 150, heightMm: 90 }),
        expectedKind: "PLC_COMPACT",
        minDepth: 75,
      },
      {
        item: makeItem({ name: "Q03UDECPU", category: "PLC", specificModel: "PLC_CPU_MODULE", widthMm: 27.4, heightMm: 98 }),
        expectedKind: "PLC_MODULAR",
        minDepth: 85,
      },
      {
        item: makeItem({ name: "Servo E-DFAS", category: "PLC", specificModel: "SERVO_DRIVE_E_DFAS", widthMm: 42, heightMm: 168 }),
        expectedKind: "SERVO_DRIVE",
        minDepth: 140,
      },
      {
        item: makeItem({ name: "S8VK 240W", category: "POWER_SUPPLY", specificModel: "OMRON_S8VK_240", widthMm: 45, heightMm: 125 }),
        expectedKind: "POWER_SUPPLY",
        minDepth: 100,
      },
      {
        item: makeItem({ name: "MCB 3P", category: "MCB", specificModel: "MCB_3P", widthMm: 54, heightMm: 85 }),
        expectedKind: "MCB",
        minDepth: 68,
      },
      {
        item: makeItem({ name: "MCCB EZC100", category: "MCCB", specificModel: "MCCB_EZC100", widthMm: 75, heightMm: 130 }),
        expectedKind: "MCCB",
        minDepth: 70,
      },
      {
        item: makeItem({ name: "LC1D12", category: "CONTACTOR", specificModel: "CONTACTOR_3P", widthMm: 45, heightMm: 85 }),
        expectedKind: "CONTACTOR",
        minDepth: 80,
      },
      {
        item: makeItem({ name: "LRD14 TOR", category: "CONTACTOR", specificModel: "THERMAL_OVERLOAD", widthMm: 45, heightMm: 75 }),
        expectedKind: "THERMAL_OVERLOAD",
        minDepth: 65,
      },
      {
        item: makeItem({ name: "MY2N Relay", category: "RELAY", specificModel: "RELAY_MY2N", widthMm: 24, heightMm: 78 }),
        expectedKind: "RELAY",
        minDepth: 55,
      },
      {
        item: makeItem({ name: "G9SA Safety", category: "SAFETY_RELAY", specificModel: "SAFETY_RELAY", widthMm: 45, heightMm: 90 }),
        expectedKind: "SAFETY_RELAY",
        minDepth: 70,
      },
      {
        item: makeItem({ name: "RSAL 6A", category: "NOISE_FILTER", specificModel: "NOISE_FILTER", widthMm: 52, heightMm: 78 }),
        expectedKind: "NOISE_FILTER",
        minDepth: 40,
      },
      {
        item: makeItem({ name: "Moxa EDS-205A", category: "HUB_SWITCH", specificModel: "HUB_SWITCH_5P", widthMm: 28, heightMm: 115 }),
        expectedKind: "HUB_SWITCH",
        minDepth: 70,
      },
      {
        item: makeItem({ name: "Terminal 2-Step", category: "TERMINAL", specificModel: "TERMINAL_2STEP", widthMm: 60, heightMm: 70 }),
        expectedKind: "TERMINAL",
        minDepth: 40,
      },
      {
        item: makeItem({ name: "Stop Kontak 1 Hole SN 16", partType: "SN-16", category: "OTHER", widthMm: 45, heightMm: 75 }),
        expectedKind: "SOCKET_OUTLET",
        minDepth: 60,
      },
      {
        item: makeItem({ name: "FORT FTK-250 DIN Rail Socket", partType: "FTK-250", category: "SOCKET_OUTLET", specificModel: "SOCKET_OUTLET", widthMm: 45, heightMm: 75 }),
        expectedKind: "SOCKET_OUTLET",
        minDepth: 60,
      },
      {
        item: makeItem({ name: "HMI 10 Inch", category: "HMI", specificModel: "HMI_10INCH", widthMm: 270, heightMm: 212 }),
        expectedKind: "HMI",
        minDepth: 8,
      },
      {
        item: makeItem({ name: "EMG Stop", category: "EMERGENCY_STOP", specificModel: "EMERGENCY_STOP_22MM", widthMm: 40, heightMm: 40 }),
        expectedKind: "EMERGENCY_STOP",
        minDepth: 30,
      },
      {
        item: makeItem({ name: "PB Start", category: "PUSH_BUTTON", specificModel: "PB_START_22MM", widthMm: 30, heightMm: 30 }),
        expectedKind: "PUSH_BUTTON",
        minDepth: 12,
      },
      {
        item: makeItem({ name: "Selector 2P", category: "SELECTOR_SWITCH", specificModel: "SELECTOR_2POS_22MM", widthMm: 30, heightMm: 30 }),
        expectedKind: "SELECTOR_SWITCH",
        minDepth: 20,
      },
      {
        item: makeItem({ name: "Pilot Lamp", category: "PILOT_LAMP", specificModel: "PILOT_LAMP_GREEN", widthMm: 28, heightMm: 28 }),
        expectedKind: "PILOT_LAMP",
        minDepth: 12,
      },
      {
        item: makeItem({ name: "Cooling Fan 120", category: "FAN", specificModel: "COOLING_FAN", widthMm: 120, heightMm: 120 }),
        expectedKind: "COOLING_FAN",
        minDepth: 18,
      },
      {
        item: makeItem({ type: "DIN_RAIL", name: "DIN Rail 300mm", widthMm: 300, heightMm: 35 }),
        expectedKind: "DIN_RAIL",
        minDepth: 7,
      },
      {
        item: makeItem({ type: "DUCT_HORIZONTAL", name: "Duct 30x60", profileSize: "30x60", widthMm: 400, heightMm: 30 }),
        expectedKind: "DUCT",
        minDepth: 55,
      },
      {
        item: makeItem({ type: "GROUND_BUSBAR", name: "PE Busbar", widthMm: 200, heightMm: 15 }),
        expectedKind: "GROUND_BUSBAR",
        minDepth: 10,
      },
    ];

    for (const s of samples) {
      const profile = getSolidModelProfile(s.item);
      expect(profile.kind).toBe(s.expectedKind);
      expect(profile.depthMm).toBeGreaterThanOrEqual(s.minDepth);
    }
  });

  it("builds true multi-part SolidWorks 3D volumetric solids with edges and zero floating DIN gap", () => {
    const dinItems = [
      makeItem({ id: "plc", name: "FX5U-32M", category: "PLC", specificModel: "FX5U_32", widthMm: 150, heightMm: 90 }),
      makeItem({ id: "servo", name: "E-DFAS", category: "PLC", specificModel: "SERVO_DRIVE_E_DFAS", widthMm: 42, heightMm: 168 }),
      makeItem({ id: "mcb", name: "MCB 3P", category: "MCB", specificModel: "MCB_3P", widthMm: 54, heightMm: 85 }),
      makeItem({ id: "relay", name: "MY2N", category: "RELAY", specificModel: "RELAY_MY2N", widthMm: 24, heightMm: 78 }),
      makeItem({ id: "psu", name: "S8VK 240W", category: "POWER_SUPPLY", specificModel: "OMRON_S8VK_240", widthMm: 45, heightMm: 125 }),
    ];

    for (const item of dinItems) {
      const grp = buildPanelItem3DGroup(item, { showEdges: true });
      const counts = countMeshesAndEdges(grp);
      expect(counts.meshes).toBeGreaterThanOrEqual(2);
      expect(counts.edges).toBeGreaterThanOrEqual(2);

      const box = new THREE.Box3().setFromObject(grp);
      const size = new THREE.Vector3();
      box.getSize(size);
      expect(size.x).toBeGreaterThan(10);
      expect(size.y).toBeGreaterThan(10);
      expect(size.z).toBeGreaterThan(50);
      // Klip DIN belakang menyentuh Z=0 pada mounting plate (tanpa melayang)
      expect(box.min.z).toBeLessThanOrEqual(0.5);
      disposeObject3D(grp);
    }
  });

  it("builds door-mounted parts with real rear contact/housing depth (< -15mm) and front bezel (> 8mm)", () => {
    const doorParts = [
      makeItem({ id: "hmi", name: "HMI 10", category: "HMI", specificModel: "HMI_10INCH", widthMm: 270, heightMm: 212 }),
      makeItem({ id: "emg", name: "EMG", category: "EMERGENCY_STOP", specificModel: "EMERGENCY_STOP_22MM", widthMm: 40, heightMm: 40 }),
      makeItem({ id: "pb", name: "PB START", category: "PUSH_BUTTON", specificModel: "PB_START_22MM", widthMm: 30, heightMm: 30 }),
    ];

    for (const item of doorParts) {
      const grp = buildPanelItem3DGroup(item, { showEdges: true });
      const counts = countMeshesAndEdges(grp);
      expect(counts.meshes).toBeGreaterThanOrEqual(3);

      const box = new THREE.Box3().setFromObject(grp);
      expect(box.min.z).toBeLessThan(-15);
      expect(box.max.z).toBeGreaterThan(8);
      disposeObject3D(grp);
    }
  });

  it("builds full hinged cabinet assembly and cleanly disposes resources", () => {
    const outerPanel: OuterPanelLayoutData = {
      enclosure: { widthMm: 600, heightMm: 700, depthMm: 265, name: "Box 600x700" },
      features: {
        hasLockDoor: true,
        lockDoorX: 555,
        lockDoorY: 350,
        hasLoto: true,
        lotoX: 68,
        lotoY: 95,
        hasFan: true,
        fanSizeMm: 120,
        fanSide: "RIGHT",
      },
    };
    const mainLayout: PanelLayoutData = {
      enclosure: { widthMm: 480, heightMm: 380, depthMm: 200, name: "Plate" },
      items: [
        makeItem({ id: "rail-1", type: "DIN_RAIL", name: "DIN 1", xMm: 40, yMm: 80, widthMm: 400, heightMm: 35 }),
        makeItem({ id: "mcb-1", name: "MCB 3P", category: "MCB", specificModel: "MCB_3P", xMm: 60, yMm: 55, widthMm: 54, heightMm: 85 }),
      ],
    };

    const selectableMap = new Map<string, THREE.Group>();
    const built = buildFullCabinetAssembly3D({
      outerPanel,
      mainLayout,
      doorOpenDeg: 60,
      xrayDoor: true,
      selectableItemMap: selectableMap,
      interactiveMainMode: true,
    });

    const counts = countMeshesAndEdges(built.root);
    expect(counts.meshes).toBeGreaterThan(15);
    expect(counts.edges).toBeGreaterThan(15);
    expect(selectableMap.size).toBe(2);
    expect(built.doorPivot.rotation.y).toBeCloseTo(-Math.PI / 3, 4);

    const doorMat = built.doorPanelMesh.material as THREE.MeshStandardMaterial;
    expect(doorMat.transparent).toBe(true);
    expect(doorMat.opacity).toBeCloseTo(0.25, 4);

    disposeObject3D(built.root);
  });

  it("builds DIN-rail FORT FTK-250 / SN-16 3D socket with hollow Schuko ExtrudeGeometry bore seated on DIN rail", () => {
    const profile = getSolidModelProfile(
      makeItem({ id: "sn16", name: "Stop Kontak 1 Hole SN 16", partType: "SN-016", category: "OTHER", widthMm: 45, heightMm: 75 })
    );
    expect(profile.kind).toBe("SOCKET_OUTLET");
    expect(profile.zBaseMm).toBe(7.5);
    expect(profile.depthMm).toBe(62);

    const grp = buildPanelItem3DGroup(
      makeItem({ id: "ftk", name: "FORT FTK-250", partType: "FTK-250", category: "SOCKET_OUTLET", specificModel: "SOCKET_OUTLET", widthMm: 45, heightMm: 75 }),
      { showEdges: true }
    );
    const counts = countMeshesAndEdges(grp);
    expect(counts.meshes).toBeGreaterThanOrEqual(10);
    expect(counts.edges).toBeGreaterThanOrEqual(10);

    let hasExtrudeBore = false;
    grp.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry instanceof THREE.ExtrudeGeometry) {
        hasExtrudeBore = true;
      }
    });
    expect(hasExtrudeBore).toBe(true);

    const box = new THREE.Box3().setFromObject(grp);
    expect(box.min.z).toBeLessThanOrEqual(0.5);
    expect(box.max.z).toBeGreaterThanOrEqual(65);
    disposeObject3D(grp);
  });
});
