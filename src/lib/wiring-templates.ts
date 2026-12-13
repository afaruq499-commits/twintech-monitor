import type { PlcAddressEntry } from "./plc-address-allocator";
import {
  createDefaultTitleBlock,
  createEmptySheet,
  WIRING_SCHEMA_KIND,
} from "./wiring-schema";
import { computePlcStep, makePlcPins, PLC_PIN_PITCH, SYMBOL_MAP } from "./wiring-symbols";
import type {
  WiringDocumentData,
  WiringNode,
  WiringPinLabel,
  WiringSheet,
  WiringTitleBlock,
  WiringWire,
} from "./wiring-types";

export interface WiringCircuitBlock {
  id: string;
  name: string;
  desc: string;
  badge: string;
  build: (originX: number, originY: number, suffix?: string) => {
    nodes: WiringNode[];
    wires: WiringWire[];
  };
}

export interface WiringStarterTemplateMeta {
  id: string;
  name: string;
  desc: string;
  sheetCount: number;
  build: (tbPartial?: Partial<WiringTitleBlock>) => WiringDocumentData;
}

function mkId(prefix: string, suffix: string, key: string): string {
  return `${prefix}-${suffix}-${key}`;
}

function makeNode(
  id: string,
  symbolId: string,
  x: number,
  y: number,
  overrides: Partial<WiringNode> = {}
): WiringNode {
  const def = SYMBOL_MAP[symbolId];
  return {
    id,
    symbolId,
    x,
    y,
    width: overrides.width ?? def?.defaultWidth ?? 80,
    height: overrides.height ?? def?.defaultHeight ?? 50,
    rotation: overrides.rotation ?? 0,
    tag: overrides.tag ?? def?.defaultTag ?? "",
    spec: overrides.spec ?? def?.defaultSpec ?? "",
    label: overrides.label ?? def?.defaultLabel ?? "",
    pins: overrides.pins ?? (def?.defaultPins ? structuredClone(def.defaultPins) : undefined),
    color: overrides.color,
  };
}

function makeWire(
  id: string,
  partial: Partial<WiringWire> & Pick<WiringWire, "fromNodeId" | "fromTerminalId" | "toNodeId" | "toTerminalId">
): WiringWire {
  return {
    id,
    wireNumber: partial.wireNumber ?? "",
    signalColor: partial.signalColor ?? "black",
    lineStyle: partial.lineStyle ?? "solid",
    arrowEnd: partial.arrowEnd ?? "none",
    showStartDot: partial.showStartDot,
    showEndDot: partial.showEndDot,
    waypoints: partial.waypoints,
    fromNodeId: partial.fromNodeId,
    fromTerminalId: partial.fromTerminalId,
    toNodeId: partial.toNodeId,
    toTerminalId: partial.toTerminalId,
  };
}

// =====================================================================
// BLOK RANGKAIAN PLUG & PLAY (TINGGAL KLIK LANGSUNG TERPASANG & TERKABEL)
// =====================================================================

export const WIRING_CIRCUIT_BLOCKS: WiringCircuitBlock[] = [
  {
    id: "blk-psu-24v",
    name: "Blok Power Supply 24VDC (MCB + PSU)",
    desc: "CP/MCB 2P -> Power Supply S8VK-C24024 (24VDC 10A) siap kabel.",
    badge: "Power",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const mcb = makeNode(mkId("n", s, "mcb"), "mcb-2p", ox, oy, { tag: "MCB5", spec: "2P 6A" });
      const psu = makeNode(mkId("n", s, "psu"), "psu-dc24", ox + 120, oy - 10, {
        tag: "DCP1",
        spec: "S8VK-C24024",
        label: "DC24V 10A",
      });
      return {
        nodes: [mcb, psu],
        wires: [
          makeWire(mkId("w", s, "1"), {
            fromNodeId: mcb.id,
            fromTerminalId: "out1",
            toNodeId: psu.id,
            toTerminalId: "ac-l",
            wireNumber: "R5",
            signalColor: "red",
          }),
          makeWire(mkId("w", s, "2"), {
            fromNodeId: mcb.id,
            fromTerminalId: "out2",
            toNodeId: psu.id,
            toTerminalId: "ac-n",
            wireNumber: "N5",
            signalColor: "blue",
          }),
        ],
      };
    },
  },
  {
    id: "blk-plc-power",
    name: "Blok Suplai PLC (MCB 2P + Noise Filter + CPU)",
    desc: "Rangkaian suplai AC PLC lengkap standar Twintech (CPPLC -> NF1 -> CPU1).",
    badge: "PLC",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const mcb = makeNode(mkId("n", s, "mcb"), "mcb-2p", ox, oy, { tag: "CPPLC", spec: "2P 6A" });
      const nf = makeNode(mkId("n", s, "nf"), "noise-filter", ox + 120, oy - 5, { tag: "NF1" });
      const cpu = makeNode(mkId("n", s, "cpu"), "plc-cpu", ox + 230, oy - 10, {
        tag: "CPU1",
        spec: "FX5U-32MR",
      });
      return {
        nodes: [mcb, nf, cpu],
        wires: [
          makeWire(mkId("w", s, "1"), {
            fromNodeId: mcb.id,
            fromTerminalId: "out1",
            toNodeId: nf.id,
            toTerminalId: "in",
            wireNumber: "R220PLC1",
            signalColor: "red",
          }),
          makeWire(mkId("w", s, "2"), {
            fromNodeId: nf.id,
            fromTerminalId: "out",
            toNodeId: cpu.id,
            toTerminalId: "L",
            wireNumber: "R220PLC2",
            signalColor: "red",
          }),
          makeWire(mkId("w", s, "3"), {
            fromNodeId: mcb.id,
            fromTerminalId: "out2",
            toNodeId: cpu.id,
            toTerminalId: "N",
            wireNumber: "N220PLC",
            signalColor: "blue",
          }),
        ],
      };
    },
  },
  {
    id: "blk-motor-dol",
    name: "Blok Motor 3-Phase DOL (MCBM + MC1 + TH1 + M1)",
    desc: "Starter motor lengkap: MCB 3P -> Kontaktor MC1 -> Overload TH1 -> Motor M1 380V.",
    badge: "Motor",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const mcb = makeNode(mkId("n", s, "mcb"), "mcb-3p", ox, oy, { tag: "MCBM", spec: "3P 4A" });
      const mc = makeNode(mkId("n", s, "mc"), "contactor-3p", ox + 120, oy, { tag: "MC1" });
      const th = makeNode(mkId("n", s, "th"), "thermal-ol", ox + 240, oy, { tag: "TH1" });
      const mtr = makeNode(mkId("n", s, "mtr"), "motor-3ph", ox + 360, oy - 4, {
        tag: "M1",
        label: "MTR CONV 1",
        spec: "380V 3P 50Hz",
      });
      const wires: WiringWire[] = [
        makeWire(mkId("w", s, "r1"), { fromNodeId: mcb.id, fromTerminalId: "out1", toNodeId: mc.id, toTerminalId: "in1", wireNumber: "R1", signalColor: "red" }),
        makeWire(mkId("w", s, "s1"), { fromNodeId: mcb.id, fromTerminalId: "out2", toNodeId: mc.id, toTerminalId: "in2", wireNumber: "S1", signalColor: "black" }),
        makeWire(mkId("w", s, "t1"), { fromNodeId: mcb.id, fromTerminalId: "out3", toNodeId: mc.id, toTerminalId: "in3", wireNumber: "T1", signalColor: "blue" }),
        makeWire(mkId("w", s, "r2"), { fromNodeId: mc.id, fromTerminalId: "out1", toNodeId: th.id, toTerminalId: "in1", wireNumber: "R1MC2", signalColor: "red" }),
        makeWire(mkId("w", s, "s2"), { fromNodeId: mc.id, fromTerminalId: "out2", toNodeId: th.id, toTerminalId: "in2", wireNumber: "S1MC2", signalColor: "black" }),
        makeWire(mkId("w", s, "t2"), { fromNodeId: mc.id, fromTerminalId: "out3", toNodeId: th.id, toTerminalId: "in3", wireNumber: "T1MC2", signalColor: "blue" }),
        makeWire(mkId("w", s, "u"), { fromNodeId: th.id, fromTerminalId: "out1", toNodeId: mtr.id, toTerminalId: "U", wireNumber: "U1", signalColor: "red" }),
        makeWire(mkId("w", s, "v"), { fromNodeId: th.id, fromTerminalId: "out2", toNodeId: mtr.id, toTerminalId: "V", wireNumber: "V1", signalColor: "black" }),
        makeWire(mkId("w", s, "w"), { fromNodeId: th.id, fromTerminalId: "out3", toNodeId: mtr.id, toTerminalId: "W", wireNumber: "W1", signalColor: "blue" }),
      ];
      return { nodes: [mcb, mc, th, mtr], wires };
    },
  },
  {
    id: "blk-hmi-feed",
    name: "Blok HMI Touch Panel (CPTP1 + TP1)",
    desc: "CPTP1 2P 2A tersambung ke Touch Panel GS2107-WTBD-N / VT5.",
    badge: "HMI",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const mcb = makeNode(mkId("n", s, "cp"), "mcb-2p", ox, oy, { tag: "CPTP1", spec: "2P 2A" });
      const tp = makeNode(mkId("n", s, "tp"), "hmi-panel", ox + 120, oy - 5, {
        tag: "TP 1",
        spec: "GS2107-WTBD-N",
      });
      return {
        nodes: [mcb, tp],
        wires: [
          makeWire(mkId("w", s, "1"), { fromNodeId: mcb.id, fromTerminalId: "out1", toNodeId: tp.id, toTerminalId: "p24", wireNumber: "P24V1", signalColor: "red" }),
          makeWire(mkId("w", s, "2"), { fromNodeId: mcb.id, fromTerminalId: "out2", toNodeId: tp.id, toTerminalId: "n24", wireNumber: "N24V1", signalColor: "blue" }),
        ],
      };
    },
  },
  {
    id: "blk-servo-axis",
    name: "Blok Servo Drive + Motor + Encoder PG",
    desc: "MCB 2P -> Servo Amplifier SC3-03AAD10 -> Servo Motor M1 & Encoder PG.",
    badge: "Servo",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const mcb = makeNode(mkId("n", s, "mcb"), "mcb-2p", ox, oy + 10, { tag: "MCB1", spec: "2P 10A" });
      const drv = makeNode(mkId("n", s, "sa"), "servo-drive", ox + 130, oy, { tag: "SA1", spec: "SC3-03AAD10" });
      const mtr = makeNode(mkId("n", s, "sm"), "servo-motor-pg", ox + 320, oy + 6, {
        tag: "M1 / PG",
        spec: "200W AC220V 4.5A",
        label: "SERVO MOTOR 1",
      });
      const wires: WiringWire[] = [
        makeWire(mkId("w", s, "l1"), { fromNodeId: mcb.id, fromTerminalId: "out1", toNodeId: drv.id, toTerminalId: "L1", wireNumber: "R201", signalColor: "red" }),
        makeWire(mkId("w", s, "l2"), { fromNodeId: mcb.id, fromTerminalId: "out2", toNodeId: drv.id, toTerminalId: "L2", wireNumber: "N201", signalColor: "blue" }),
        makeWire(mkId("w", s, "u"), { fromNodeId: drv.id, fromTerminalId: "U", toNodeId: mtr.id, toTerminalId: "U" }),
        makeWire(mkId("w", s, "v"), { fromNodeId: drv.id, fromTerminalId: "V", toNodeId: mtr.id, toTerminalId: "V" }),
        makeWire(mkId("w", s, "w"), { fromNodeId: drv.id, fromTerminalId: "W", toNodeId: mtr.id, toTerminalId: "W" }),
        makeWire(mkId("w", s, "pe"), { fromNodeId: drv.id, fromTerminalId: "PE-OUT", toNodeId: mtr.id, toTerminalId: "PE" }),
        makeWire(mkId("w", s, "enc"), { fromNodeId: drv.id, fromTerminalId: "CN2A", toNodeId: mtr.id, toTerminalId: "CN2A", wireNumber: "CN2A" }),
      ];
      return { nodes: [mcb, drv, mtr], wires };
    },
  },
  {
    id: "blk-plc-in-8",
    name: "Blok PLC Input 8-Ch Lengkap + Rel 24V",
    desc: "Rel P24V/N24V + 8 perangkat (PB, Selector, Proximity, Laser) tersambung ke FX5U INPUT.",
    badge: "PLC I/O",
    build: (ox, oy, s = Date.now().toString(36)) => buildPlcInputCluster(ox, oy, s, [
      { code: "X000", dev: "PB UP HMI", sym: "pb-no", tag: "PB UP" },
      { code: "X001", dev: "PB DOWN HMI", sym: "pb-no", tag: "PB DOWN" },
      { code: "X002", dev: "PB START 1", sym: "pb-no", tag: "PB START 1" },
      { code: "X003", dev: "PB RESET", sym: "pb-no", tag: "PB RESET" },
      { code: "X004", dev: "SINYAL SAFETY", sym: "contact-no", tag: "SF_SINYAL" },
      { code: "X005", dev: "SS AUTO/MAN", sym: "selector-sw", tag: "SS AUTO/MAN" },
      { code: "X006", dev: "PROXIMITY_1", sym: "sensor-prox", tag: "PX1" },
      { code: "X007", dev: "LASER SENSOR", sym: "sensor-photo", tag: "LASER 1" },
    ]),
  },
  {
    id: "blk-plc-out-relay",
    name: "Blok PLC Output -> Relay CRY -> Solenoid",
    desc: "PLC Output Y000..Y003 -> Koil Relay CRY00..CRY03 siap kendali katup solenoid.",
    badge: "PLC I/O",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const pins: WiringPinLabel[] = [0, 1, 2, 3].map((i) => ({
        id: `pin-${i}`,
        pinCode: `Y00${i}`,
        deviceName: `SV-${i + 1}`,
      }));
      const plcOut = makeNode(mkId("n", s, "plcOut"), "plc-out-16", ox, oy, {
        tag: "FX5U-80MT",
        spec: "OUTPUT",
        label: "COM 000",
        height: 220,
        pins,
      });
      const step = computePlcStep(220, 4);
      const bus = makeNode(mkId("n", s, "bus"), "bus-dc-pair", ox + 310, oy, {
        tag: "N24V2",
        spec: "P24V2",
        height: 220,
      });
      const nodes: WiringNode[] = [plcOut, bus];
      const wires: WiringWire[] = [];
      pins.forEach((p, i) => {
        const py = oy + 62 + i * step;
        const coil = makeNode(mkId("n", s, `cry${i}`), "coil-relay", ox + 190, py - 20, {
          tag: `CRY0${i}`,
          spec: "13 - 14",
        });
        nodes.push(coil);
        wires.push(
          makeWire(mkId("w", s, `o${i}`), {
            fromNodeId: plcOut.id,
            fromTerminalId: p.id,
            toNodeId: coil.id,
            toTerminalId: "in",
          })
        );
        wires.push({
          id: mkId("w", s, `b${i}`),
          fromNodeId: coil.id,
          fromTerminalId: "out",
          toPoint: { x: bus.x + Math.round(bus.width * 0.65), y: py },
          wireNumber: "",
          signalColor: "blue",
          lineStyle: "solid",
          arrowEnd: "none",
          showEndDot: true,
        });
      });
      return { nodes, wires };
    },
  },
  {
    id: "blk-safety-g9sa",
    name: "Blok Safety Relay G9SA-501 + Dual E-Stop",
    desc: "Modul Safety Relay G9SA-501 lengkap dengan 2-channel E-Stop EMS1 & PB_RESET.",
    badge: "Safety",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const g9sa = makeNode(mkId("n", s, "sr"), "safety-g9sa", ox + 130, oy, {
        tag: "SRA0",
        spec: "G9SA-501 (AC/DC24V)",
      });
      const pbRst = makeNode(mkId("n", s, "rst"), "pb-no", ox + 20, oy + 92, {
        tag: "PB_RESET",
        spec: "5 - 9",
      });
      const ems1 = makeNode(mkId("n", s, "ems1"), "estop-nc", ox + 350, oy + 52, {
        tag: "EMS1 CH1",
        spec: "1101 - 1104",
      });
      const ems2 = makeNode(mkId("n", s, "ems2"), "estop-nc", ox + 350, oy + 108, {
        tag: "EMS1 CH2",
        spec: "2101 - 2104",
      });
      const wires: WiringWire[] = [
        makeWire(mkId("w", s, "r1"), { fromNodeId: pbRst.id, fromTerminalId: "out", toNodeId: g9sa.id, toTerminalId: "31" }),
        makeWire(mkId("w", s, "r2"), { fromNodeId: pbRst.id, fromTerminalId: "in", toNodeId: g9sa.id, toTerminalId: "32" }),
        makeWire(mkId("w", s, "e1a"), { fromNodeId: g9sa.id, fromTerminalId: "T12", toNodeId: ems1.id, toTerminalId: "out" }),
        makeWire(mkId("w", s, "e1b"), { fromNodeId: g9sa.id, fromTerminalId: "T11", toNodeId: ems1.id, toTerminalId: "in" }),
        makeWire(mkId("w", s, "e2a"), { fromNodeId: g9sa.id, fromTerminalId: "T22", toNodeId: ems2.id, toTerminalId: "in" }),
        makeWire(mkId("w", s, "e2b"), { fromNodeId: g9sa.id, fromTerminalId: "T21", toNodeId: ems2.id, toTerminalId: "out" }),
      ];
      return { nodes: [g9sa, pbRst, ems1, ems2], wires };
    },
  },
  {
    id: "blk-rs485",
    name: "Blok Komunikasi RS-485 (PLC -> Driver 1 -> Driver 2)",
    desc: "Jalur serial TXD+/TXD-/GND lengkap label warna kabel Biru / Putih-Biru / Putih-Coklat.",
    badge: "Komunikasi",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const plc = makeNode(mkId("n", s, "plc"), "rs485-node", ox, oy, { tag: "PLC (RS-485)" });
      const d1 = makeNode(mkId("n", s, "d1"), "rs485-node", ox + 240, oy, { tag: "Driver 1" });
      const d2 = makeNode(mkId("n", s, "d2"), "rs485-node", ox + 480, oy, { tag: "Driver 2" });
      return {
        nodes: [plc, d1, d2],
        wires: [
          makeWire(mkId("w", s, "1a"), { fromNodeId: plc.id, fromTerminalId: "out-4", toNodeId: d1.id, toTerminalId: "in-4", wireNumber: "Biru", signalColor: "blue" }),
          makeWire(mkId("w", s, "1b"), { fromNodeId: plc.id, fromTerminalId: "out-5", toNodeId: d1.id, toTerminalId: "in-5", wireNumber: "Putih-biru" }),
          makeWire(mkId("w", s, "1c"), { fromNodeId: plc.id, fromTerminalId: "out-7", toNodeId: d1.id, toTerminalId: "in-7", wireNumber: "Putih-coklat", signalColor: "brown" }),
          makeWire(mkId("w", s, "2a"), { fromNodeId: d1.id, fromTerminalId: "out-4", toNodeId: d2.id, toTerminalId: "in-4", wireNumber: "Biru", signalColor: "blue" }),
          makeWire(mkId("w", s, "2b"), { fromNodeId: d1.id, fromTerminalId: "out-5", toNodeId: d2.id, toTerminalId: "in-5", wireNumber: "Putih-biru" }),
          makeWire(mkId("w", s, "2c"), { fromNodeId: d1.id, fromTerminalId: "out-7", toNodeId: d2.id, toTerminalId: "in-7", wireNumber: "Putih-coklat", signalColor: "brown" }),
        ],
      };
    },
  },
  {
    id: "blk-ladder-rung",
    name: "Blok Rung Ladder (Kontak + Solenoid/Lampu)",
    desc: "Satu baris kendali standar: Kontak NO seri dengan Solenoid/Lampu indikator.",
    badge: "Ladder",
    build: (ox, oy, s = Date.now().toString(36)) => {
      const c1 = makeNode(mkId("n", s, "c1"), "contact-no", ox, oy, { tag: "C-1", spec: "13 - 14" });
      const load = makeNode(mkId("n", s, "ld"), "pilot-lamp", ox + 120, oy, { tag: "MTR_COIL_1" });
      return {
        nodes: [c1, load],
        wires: [
          makeWire(mkId("w", s, "1"), { fromNodeId: c1.id, fromTerminalId: "out", toNodeId: load.id, toTerminalId: "in" }),
        ],
      };
    },
  },
];

function buildPlcInputCluster(
  ox: number,
  oy: number,
  suffix: string,
  channels: Array<{ code: string; dev: string; sym: string; tag: string }>,
  plcTitle = "FX5U-32MR"
): { nodes: WiringNode[]; wires: WiringWire[] } {
  const h = Math.max(260, 76 + channels.length * PLC_PIN_PITCH);
  const pins: WiringPinLabel[] = channels.map((c, idx) => ({
    id: `pin-${idx}`,
    pinCode: c.code,
    deviceName: c.dev,
    contactTag: c.tag,
  }));

  const bus = makeNode(mkId("n", suffix, "bus"), "bus-dc-pair", ox, oy, {
    tag: "N24V1",
    spec: "P24V1",
    height: h,
  });

  const plcIn = makeNode(mkId("n", suffix, "plcin"), "plc-in-16", ox + 290, oy, {
    tag: plcTitle,
    spec: "INPUT",
    label: "S/S",
    height: h,
    pins,
  });

  const nodes: WiringNode[] = [bus, plcIn];
  const wires: WiringWire[] = [];

  // S/S terhubung ke N24V1 rail (left bus line)
  const busLeftX = bus.x + Math.round(bus.width * 0.35);
  const busRightX = bus.x + Math.round(bus.width * 0.65);

  wires.push({
    id: mkId("w", suffix, "ss"),
    fromPoint: { x: busLeftX, y: oy + 42 },
    toNodeId: plcIn.id,
    toTerminalId: "ss",
    wireNumber: "N24V1",
    signalColor: "black",
    lineStyle: "solid",
    arrowEnd: "none",
    showStartDot: true,
  });

  const step = computePlcStep(h, pins.length);
  channels.forEach((ch, idx) => {
    const py = oy + 62 + idx * step;
    const sw = makeNode(mkId("n", suffix, `dev${idx}`), ch.sym, ox + 125, py - 20, {
      tag: ch.tag,
      spec: "",
    });
    nodes.push(sw);
    wires.push({
      id: mkId("w", suffix, `in${idx}`),
      fromPoint: { x: busRightX, y: py },
      toNodeId: sw.id,
      toTerminalId: "in",
      wireNumber: "",
      signalColor: "black",
      lineStyle: "solid",
      arrowEnd: "none",
      showStartDot: true,
    });
    wires.push(
      makeWire(mkId("w", suffix, `out${idx}`), {
        fromNodeId: sw.id,
        fromTerminalId: "out",
        toNodeId: plcIn.id,
        toTerminalId: pins[idx].id,
      })
    );
  });

  return { nodes, wires };
}

function buildPlcOutputCluster(
  ox: number,
  oy: number,
  suffix: string,
  channels: Array<{ code: string; dev: string; sym: string; tag: string }>,
  plcTitle = "FX5U-32MR"
): { nodes: WiringNode[]; wires: WiringWire[] } {
  const h = Math.max(260, 76 + channels.length * PLC_PIN_PITCH);
  const pins: WiringPinLabel[] = channels.map((c, idx) => ({
    id: `pin-${idx}`,
    pinCode: c.code,
    deviceName: c.dev,
    contactTag: c.tag,
  }));

  const plcOut = makeNode(mkId("n", suffix, "plcout"), "plc-out-16", ox, oy, {
    tag: plcTitle,
    spec: "OUTPUT",
    label: "COM 000",
    height: h,
    pins,
  });

  const bus = makeNode(mkId("n", suffix, "busout"), "bus-dc-pair", ox + 395, oy, {
    tag: "N24V1",
    spec: "P24V1",
    height: h,
  });

  const busLeftX = bus.x + Math.round(bus.width * 0.35);
  const busRightX = bus.x + Math.round(bus.width * 0.65);

  const nodes: WiringNode[] = [plcOut, bus];
  const wires: WiringWire[] = [
    {
      id: mkId("w", suffix, "com"),
      fromNodeId: plcOut.id,
      fromTerminalId: "com",
      toPoint: { x: busRightX, y: oy + 42 },
      wireNumber: "P24V1",
      signalColor: "black",
      lineStyle: "solid",
      arrowEnd: "none",
      showEndDot: true,
    },
  ];

  const step = computePlcStep(h, pins.length);
  channels.forEach((ch, idx) => {
    const py = oy + 62 + idx * step;
    const dev = makeNode(mkId("n", suffix, `load${idx}`), ch.sym, ox + 245, py - 20, {
      tag: ch.tag,
      spec: "",
    });
    nodes.push(dev);
    wires.push(
      makeWire(mkId("w", suffix, `yo${idx}`), {
        fromNodeId: plcOut.id,
        fromTerminalId: pins[idx].id,
        toNodeId: dev.id,
        toTerminalId: "in",
      })
    );
    wires.push({
      id: mkId("w", suffix, `ret${idx}`),
      fromNodeId: dev.id,
      fromTerminalId: "out",
      toPoint: { x: busLeftX, y: py },
      wireNumber: "",
      signalColor: "black",
      lineStyle: "solid",
      arrowEnd: "none",
      showEndDot: true,
    });
  });

  return { nodes, wires };
}

// =====================================================================
// AUTO-GENERATE WIRING SHEETS DARI ALAMAT I/O PLC PROYEK
// =====================================================================

function inferInputSymbol(entry: PlcAddressEntry): string {
  const txt = `${entry.symbol} ${entry.description} ${entry.sourceComponent?.partName || ""}`.toLowerCase();
  if (txt.includes("e-stop") || txt.includes("estop") || txt.includes("emergency")) return "estop-nc";
  if (txt.includes("selector") || txt.includes("auto") || txt.includes("mode")) return "selector-sw";
  if (txt.includes("reed") || txt.includes("silinder") || txt.includes("cyl")) return "sensor-reed";
  if (txt.includes("laser") || txt.includes("photo") || txt.includes("vision") || txt.includes("kamera")) return "sensor-photo";
  if (txt.includes("prox") || txt.includes("sensor")) return "sensor-prox";
  if (txt.includes("safety")) return "contact-no";
  return "pb-no";
}

function inferOutputSymbol(entry: PlcAddressEntry): string {
  const txt = `${entry.symbol} ${entry.description} ${entry.sourceComponent?.partName || ""}`.toLowerCase();
  if (txt.includes("buzzer") || txt.includes("sirine") || txt.includes("alarm")) return "buzzer";
  if (txt.includes("lamp") || txt.includes("tower") || txt.includes("led") || txt.includes("indikator")) return "pilot-lamp";
  if (txt.includes("sol") || txt.includes("sv") || txt.includes("valve")) return "solenoid";
  return "coil-relay";
}

/**
 * Mengubah daftar Alamat I/O PLC proyek (X/Y/R) menjadi sheet diagram wiring siap cetak!
 */
export function buildSheetsFromPlcAddresses(
  entries: PlcAddressEntry[],
  plcModel = "FX5U-32MR"
): WiringSheet[] {
  const inputs = entries.filter((e) => e.kind === "DI");
  const outputs = entries.filter((e) => e.kind === "DO");
  const sheets: WiringSheet[] = [];

  const chunkSize = 14;
  let sheetCounter = 1;

  for (let i = 0; i < Math.max(1, inputs.length); i += chunkSize) {
    const slice = inputs.slice(i, i + chunkSize);
    if (slice.length === 0 && sheets.length > 0) break;
    const mapped = slice.map((e, idx) => ({
      code: e.address || `X${idx.toString(8).padStart(3, "0")}`,
      dev: e.description || e.symbol,
      sym: inferInputSymbol(e),
      tag: e.symbol || e.address,
    }));
    const cluster = buildPlcInputCluster(130, 80, `ioin${sheetCounter}`, mapped.length ? mapped : [
      { code: "X000", dev: "PB START", sym: "pb-no", tag: "PB_START" },
      { code: "X001", dev: "PB STOP", sym: "pb-nc", tag: "PB_STOP" },
    ], plcModel);

    sheets.push({
      ...createEmptySheet(String(sheetCounter), `PLC INPUT WIRING (${mapped[0]?.code || "X000"} - ${mapped[mapped.length - 1]?.code || "X017"})`),
      nodes: cluster.nodes,
      wires: cluster.wires,
    });
    sheetCounter++;
  }

  for (let i = 0; i < Math.max(1, outputs.length); i += chunkSize) {
    const slice = outputs.slice(i, i + chunkSize);
    if (slice.length === 0) break;
    const mapped = slice.map((e, idx) => ({
      code: e.address || `Y${idx.toString(8).padStart(3, "0")}`,
      dev: e.description || e.symbol,
      sym: inferOutputSymbol(e),
      tag: e.symbol || e.address,
    }));
    const cluster = buildPlcOutputCluster(140, 80, `ioout${sheetCounter}`, mapped, plcModel);
    sheets.push({
      ...createEmptySheet(String(sheetCounter), `PLC OUTPUT WIRING (${mapped[0]?.code || "Y000"} - ${mapped[mapped.length - 1]?.code || "Y017"})`),
      nodes: cluster.nodes,
      wires: cluster.wires,
    });
    sheetCounter++;
  }

  return sheets;
}

// =====================================================================
// STARTER TEMPLATES MULTI-SHEET (PERSIS POLA PDF TWINTECH)
// =====================================================================

function buildMtmTemplate(tbPartial?: Partial<WiringTitleBlock>): WiringDocumentData {
  // Sheet 1: Main Power Distribution & Controls (26-MTM-1015 Page 1)
  const bus3 = makeNode("mtm-bus3", "bus-3ph", 40, 60, {
    tag: "FROM CUSTOMER",
    spec: "3P AC220V 50Hz",
    label: "TO 002-A8",
    height: 440,
  });
  const cpPlc = makeNode("mtm-cpplc", "mcb-2p", 160, 110, { tag: "CPPLC", spec: "2P 6A" });
  const nf1 = makeNode("mtm-nf1", "noise-filter", 270, 108, { tag: "NF1" });
  const cpu1 = makeNode("mtm-cpu1", "plc-cpu", 370, 103, { tag: "CPU1", spec: "FX5U-32MR" });

  const mcb5 = makeNode("mtm-mcb5", "mcb-2p", 160, 210, { tag: "MCB5", spec: "2P 6A" });
  const dcp1 = makeNode("mtm-dcp1", "psu-dc24", 270, 203, { tag: "DCP1", spec: "S8VK-C24024", label: "DC24V 10A" });

  const mcbM = makeNode("mtm-mcbm", "mcb-3p", 160, 320, { tag: "MCBM", spec: "3P 4A" });
  const mc1 = makeNode("mtm-mc1", "contactor-3p", 270, 320, { tag: "MC1" });
  const th1 = makeNode("mtm-th1", "thermal-ol", 370, 320, { tag: "TH1" });
  const m1 = makeNode("mtm-m1", "motor-3ph", 480, 320, { tag: "M1", label: "MTR CONV 1", spec: "380V 3P 50Hz" });

  // Kanan: Rel P24V1 / N24V1 -> CPTP1 -> TP1 + Control Rungs
  const dcBus = makeNode("mtm-dcbus", "bus-dc-pair", 690, 60, { tag: "P24V1", spec: "N24V1", height: 420 });
  const cpTp = makeNode("mtm-cptp", "mcb-2p", 780, 100, { tag: "CPTP1", spec: "2P 2A" });
  const tp1 = makeNode("mtm-tp1", "hmi-panel", 900, 97, { tag: "TP 1", spec: "GS2107-WTBD-N" });

  const ssMode = makeNode("mtm-ss", "selector-sw", 770, 200, { tag: "SS PNEUMATIC" });
  const startPress = makeNode("mtm-pb", "pb-no", 855, 200, { tag: "START_PRESS" });
  const sv1 = makeNode("mtm-sv1", "solenoid", 950, 200, { tag: "SV-1", spec: "A1 - A2" });
  const pLamp = makeNode("mtm-lamp", "pilot-lamp", 855, 310, { tag: "P_LAMP" });

  const s1: WiringSheet = {
    ...createEmptySheet("1", "MAIN POWER & CONTROL DISTRIBUTION"),
    nodes: [bus3, cpPlc, nf1, cpu1, mcb5, dcp1, mcbM, mc1, th1, m1, dcBus, cpTp, tp1, ssMode, startPress, sv1, pLamp],
    wires: [
      { id: "mw1", fromPoint: { x: 100, y: 128 }, toNodeId: cpPlc.id, toTerminalId: "in1", wireNumber: "", signalColor: "red", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      { id: "mw2", fromPoint: { x: 112, y: 142 }, toNodeId: cpPlc.id, toTerminalId: "in2", wireNumber: "", signalColor: "blue", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("mw3", { fromNodeId: cpPlc.id, fromTerminalId: "out1", toNodeId: nf1.id, toTerminalId: "in", wireNumber: "R220PLC1", signalColor: "red" }),
      makeWire("mw4", { fromNodeId: nf1.id, fromTerminalId: "out", toNodeId: cpu1.id, toTerminalId: "L", wireNumber: "R220PLC2", signalColor: "red" }),
      makeWire("mw5", { fromNodeId: cpPlc.id, fromTerminalId: "out2", toNodeId: cpu1.id, toTerminalId: "N", wireNumber: "T220PLC", signalColor: "blue" }),

      { id: "mw6", fromPoint: { x: 100, y: 228 }, toNodeId: mcb5.id, toTerminalId: "in1", wireNumber: "", signalColor: "red", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      { id: "mw7", fromPoint: { x: 112, y: 242 }, toNodeId: mcb5.id, toTerminalId: "in2", wireNumber: "", signalColor: "blue", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("mw8", { fromNodeId: mcb5.id, fromTerminalId: "out1", toNodeId: dcp1.id, toTerminalId: "ac-l", wireNumber: "R5", signalColor: "red" }),
      makeWire("mw9", { fromNodeId: mcb5.id, fromTerminalId: "out2", toNodeId: dcp1.id, toTerminalId: "ac-n", wireNumber: "N5", signalColor: "blue" }),

      { id: "mw10", fromPoint: { x: 100, y: 338 }, toNodeId: mcbM.id, toTerminalId: "in1", wireNumber: "", signalColor: "red", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      { id: "mw11", fromPoint: { x: 112, y: 355 }, toNodeId: mcbM.id, toTerminalId: "in2", wireNumber: "", signalColor: "black", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      { id: "mw12", fromPoint: { x: 124, y: 372 }, toNodeId: mcbM.id, toTerminalId: "in3", wireNumber: "", signalColor: "blue", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("mw13", { fromNodeId: mcbM.id, fromTerminalId: "out1", toNodeId: mc1.id, toTerminalId: "in1", wireNumber: "R1", signalColor: "red" }),
      makeWire("mw14", { fromNodeId: mcbM.id, fromTerminalId: "out2", toNodeId: mc1.id, toTerminalId: "in2", wireNumber: "S1" }),
      makeWire("mw15", { fromNodeId: mcbM.id, fromTerminalId: "out3", toNodeId: mc1.id, toTerminalId: "in3", wireNumber: "T1", signalColor: "blue" }),
      makeWire("mw16", { fromNodeId: mc1.id, fromTerminalId: "out1", toNodeId: th1.id, toTerminalId: "in1", wireNumber: "R1MC2", signalColor: "red" }),
      makeWire("mw17", { fromNodeId: mc1.id, fromTerminalId: "out2", toNodeId: th1.id, toTerminalId: "in2", wireNumber: "S1MC2" }),
      makeWire("mw18", { fromNodeId: mc1.id, fromTerminalId: "out3", toNodeId: th1.id, toTerminalId: "in3", wireNumber: "T1MC2", signalColor: "blue" }),
      makeWire("mw19", { fromNodeId: th1.id, fromTerminalId: "out1", toNodeId: m1.id, toTerminalId: "U", wireNumber: "U1", signalColor: "red" }),
      makeWire("mw20", { fromNodeId: th1.id, fromTerminalId: "out2", toNodeId: m1.id, toTerminalId: "V", wireNumber: "V1" }),
      makeWire("mw21", { fromNodeId: th1.id, fromTerminalId: "out3", toNodeId: m1.id, toTerminalId: "W", wireNumber: "W1", signalColor: "blue" }),

      { id: "mw22", fromPoint: { x: 716, y: 118 }, toNodeId: cpTp.id, toTerminalId: "in1", wireNumber: "", signalColor: "black", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      { id: "mw23", fromPoint: { x: 738, y: 132 }, toNodeId: cpTp.id, toTerminalId: "in2", wireNumber: "", signalColor: "black", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("mw24", { fromNodeId: cpTp.id, fromTerminalId: "out1", toNodeId: tp1.id, toTerminalId: "p24", wireNumber: "P24V1" }),
      makeWire("mw25", { fromNodeId: cpTp.id, fromTerminalId: "out2", toNodeId: tp1.id, toTerminalId: "n24", wireNumber: "N24V1" }),
      { id: "mw26", fromPoint: { x: 716, y: 220 }, toNodeId: ssMode.id, toTerminalId: "in", wireNumber: "", signalColor: "black", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("mw27", { fromNodeId: ssMode.id, fromTerminalId: "out", toNodeId: startPress.id, toTerminalId: "in" }),
      makeWire("mw28", { fromNodeId: startPress.id, fromTerminalId: "out", toNodeId: sv1.id, toTerminalId: "in" }),
      { id: "mw29", fromNodeId: sv1.id, fromTerminalId: "out", toPoint: { x: 738, y: 220 }, wireNumber: "", signalColor: "black", lineStyle: "solid", arrowEnd: "none", waypoints: [{ x: 1040, y: 220 }, { x: 1040, y: 265 }, { x: 738, y: 265 }], showEndDot: true },
      { id: "mw30", fromPoint: { x: 716, y: 330 }, toNodeId: pLamp.id, toTerminalId: "in", wireNumber: "", signalColor: "black", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      { id: "mw31", fromNodeId: pLamp.id, fromTerminalId: "out", toPoint: { x: 738, y: 330 }, wireNumber: "", signalColor: "black", lineStyle: "solid", arrowEnd: "none", waypoints: [{ x: 960, y: 330 }, { x: 960, y: 365 }, { x: 738, y: 365 }], showEndDot: true },
    ],
  };

  // Sheet 2: PLC FX5U-32MR Input & Output
  const inCluster = buildPlcInputCluster(60, 70, "mtm2in", [
    { code: "X000", dev: "PB UP HMI", sym: "pb-no", tag: "PB UP" },
    { code: "X001", dev: "PB DOWN HMI", sym: "pb-no", tag: "PB DOWN" },
    { code: "X002", dev: "PB START 1", sym: "pb-no", tag: "PB START 1" },
    { code: "X003", dev: "PB START 2", sym: "pb-no", tag: "PB START 2" },
    { code: "X004", dev: "PB SIRINE", sym: "pb-no", tag: "PB SIRINE" },
    { code: "X005", dev: "SINYAL SAFETY", sym: "contact-no", tag: "SF_SINYAL" },
    { code: "X006", dev: "SS POWER ON", sym: "selector-sw", tag: "SS POWER ON" },
    { code: "X007", dev: "SS AUTO/MAN", sym: "selector-sw", tag: "SS AUTO/MAN" },
    { code: "X010", dev: "PROXIMITY_1", sym: "sensor-prox", tag: "PX1" },
    { code: "X011", dev: "PROXIMITY_2", sym: "sensor-prox", tag: "PX2" },
    { code: "X012", dev: "S LASER", sym: "sensor-photo", tag: "LASER 1" },
    { code: "X013", dev: "PB RESET", sym: "pb-no", tag: "PB RESET" },
  ]);
  const outCluster = buildPlcOutputCluster(590, 70, "mtm2out", [
    { code: "Y001", dev: "BUZZER", sym: "buzzer", tag: "BUZZER" },
    { code: "Y002", dev: "CONTACTOR-1", sym: "coil-relay", tag: "C-1" },
    { code: "Y005", dev: "RED LAMP TOWERLAMP", sym: "pilot-lamp", tag: "TL-Red" },
    { code: "Y006", dev: "YELLOW LAMP TOWERLAMP", sym: "pilot-lamp", tag: "TL-Yellow" },
    { code: "Y007", dev: "GREEN LAMP TOWERLAMP", sym: "pilot-lamp", tag: "TL-Green" },
  ]);

  const s2: WiringSheet = {
    ...createEmptySheet("2", "PLC INPUT & OUTPUT (FX5U-32MR)"),
    nodes: [...inCluster.nodes, ...outCluster.nodes],
    wires: [...inCluster.wires, ...outCluster.wires],
  };

  // Sheet 3: Auxiliary Safety Interlock & Lamp Ladder
  const rails = makeNode("mtm3-rails", "bus-ladder-rails", 120, 70, { tag: "N24V1", spec: "P24V1", width: 520, height: 340 });
  const c1 = makeNode("mtm3-c1", "contact-no", 220, 110, { tag: "C-1", spec: "13 - 14" });
  const mtrLamp = makeNode("mtm3-l1", "pilot-lamp", 430, 110, { tag: "MTR_COIL_1" });
  const cSv = makeNode("mtm3-c2", "contact-no", 220, 180, { tag: "SV-1", spec: "13 - 14" });
  const svLamp = makeNode("mtm3-l2", "pilot-lamp", 430, 180, { tag: "SELENOID_1" });
  const emg1 = makeNode("mtm3-emg1", "estop-nc", 200, 260, { tag: "EMG-1", spec: "3 - 4" });
  const emg2 = makeNode("mtm3-emg2", "estop-nc", 310, 260, { tag: "EMG-2", spec: "3 - 4" });
  const sfCoil = makeNode("mtm3-sf", "coil-relay", 440, 260, { tag: "SF_SINYAL", spec: "13 - 14" });

  const s3: WiringSheet = {
    ...createEmptySheet("3", "SAFETY INTERLOCK & AUXILIARY LADDER"),
    nodes: [rails, c1, mtrLamp, cSv, svLamp, emg1, emg2, sfCoil],
    wires: [
      { id: "s3w1", fromPoint: { x: 130, y: 130 }, toNodeId: c1.id, toTerminalId: "in", wireNumber: "", signalColor: "blue", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("s3w2", { fromNodeId: c1.id, fromTerminalId: "out", toNodeId: mtrLamp.id, toTerminalId: "in" }),
      { id: "s3w3", fromNodeId: mtrLamp.id, fromTerminalId: "out", toPoint: { x: 630, y: 130 }, wireNumber: "", signalColor: "red", lineStyle: "solid", arrowEnd: "none", showEndDot: true },

      { id: "s3w4", fromPoint: { x: 130, y: 200 }, toNodeId: cSv.id, toTerminalId: "in", wireNumber: "", signalColor: "blue", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("s3w5", { fromNodeId: cSv.id, fromTerminalId: "out", toNodeId: svLamp.id, toTerminalId: "in" }),
      { id: "s3w6", fromNodeId: svLamp.id, fromTerminalId: "out", toPoint: { x: 630, y: 200 }, wireNumber: "", signalColor: "red", lineStyle: "solid", arrowEnd: "none", showEndDot: true },

      { id: "s3w7", fromPoint: { x: 130, y: 280 }, toNodeId: emg1.id, toTerminalId: "in", wireNumber: "", signalColor: "blue", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("s3w8", { fromNodeId: emg1.id, fromTerminalId: "out", toNodeId: emg2.id, toTerminalId: "in" }),
      makeWire("s3w9", { fromNodeId: emg2.id, fromTerminalId: "out", toNodeId: sfCoil.id, toTerminalId: "in" }),
      { id: "s3w10", fromNodeId: sfCoil.id, fromTerminalId: "out", toPoint: { x: 630, y: 280 }, wireNumber: "", signalColor: "red", lineStyle: "solid", arrowEnd: "none", showEndDot: true },
    ],
  };

  return {
    schemaKind: WIRING_SCHEMA_KIND,
    version: 1,
    activeSheetId: s1.id,
    titleBlock: createDefaultTitleBlock(tbPartial),
    sheets: [s1, s2, s3],
  };
}

function buildTbiTesterTemplate(tbPartial?: Partial<WiringTitleBlock>): WiringDocumentData {
  const s1 = buildMtmTemplate(tbPartial).sheets[0];
  s1.sheetNo = "1";
  s1.title = "MAIN POWER SUPPLY & HMI";

  const s2Cluster = buildPlcInputCluster(80, 60, "tbiin", [
    { code: "X000", dev: "REED SWITCH 1A", sym: "sensor-reed", tag: "RSX0" },
    { code: "X001", dev: "REED SWITCH 1B", sym: "sensor-reed", tag: "RSX1" },
    { code: "X002", dev: "REED SWITCH 2A", sym: "sensor-reed", tag: "RSX2" },
    { code: "X003", dev: "REED SWITCH 2B", sym: "sensor-reed", tag: "RSX3" },
    { code: "X020", dev: "PROXIMITY 1", sym: "sensor-prox", tag: "PX1" },
    { code: "X025", dev: "PB START", sym: "pb-no", tag: "START" },
    { code: "X027", dev: "PB RESET", sym: "pb-no", tag: "RST" },
    { code: "X030", dev: "PB STOP", sym: "pb-nc", tag: "STOP" },
    { code: "X034", dev: "SAFETY SINYAL", sym: "contact-no", tag: "SR" },
    { code: "X035", dev: "SS_MODE", sym: "selector-sw", tag: "SS_MODE" },
  ], "FX5U-32MR");
  const s2: WiringSheet = {
    ...createEmptySheet("2", "PLC INPUT (REED SWITCH & SENSOR)"),
    nodes: s2Cluster.nodes,
    wires: s2Cluster.wires,
  };

  const outBlk = WIRING_CIRCUIT_BLOCKS.find((b) => b.id === "blk-plc-out-relay")!.build(90, 80, "tbi3");
  const s3: WiringSheet = {
    ...createEmptySheet("3", "PLC OUTPUT & RELAY BANK CRY00..CRY03"),
    nodes: outBlk.nodes,
    wires: outBlk.wires,
  };

  const safBlk = WIRING_CIRCUIT_BLOCKS.find((b) => b.id === "blk-safety-g9sa")!.build(130, 90, "tbi4");
  const s4: WiringSheet = {
    ...createEmptySheet("4", "SAFETY RELAY MODULE G9SA-501"),
    nodes: safBlk.nodes,
    wires: safBlk.wires,
  };

  const rsBlk = WIRING_CIRCUIT_BLOCKS.find((b) => b.id === "blk-rs485")!.build(100, 140, "tbi5");
  const s5: WiringSheet = {
    ...createEmptySheet("5", "SERIAL COMMUNICATION RS-485"),
    nodes: rsBlk.nodes,
    wires: rsBlk.wires,
  };

  return {
    schemaKind: WIRING_SCHEMA_KIND,
    version: 1,
    activeSheetId: s1.id,
    titleBlock: createDefaultTitleBlock(tbPartial),
    sheets: [s1, s2, s3, s4, s5],
  };
}

function buildWejServoTemplate(tbPartial?: Partial<WiringTitleBlock>): WiringDocumentData {
  // Sheet 1: 380V -> Transformer -> PSU 10A/5A + Panel SW1/TP1
  const bus3 = makeNode("w-b3", "bus-3ph", 40, 60, { tag: "FROM CUSTOMER", spec: "3P AC380V 50Hz", label: "TO 002-A8", height: 420 });
  const tr1 = makeNode("w-tr1", "transformer-1ph", 150, 95, { tag: "TR1", spec: "P:380V/S:220V 1000VA" });
  const cpPlc = makeNode("w-cp", "mcb-2p", 280, 100, { tag: "CPPLC", spec: "2P 2A" });
  const cpu1 = makeNode("w-cpu", "plc-cpu", 390, 95, { tag: "CPU1", spec: "KV-8000", label: "IP 192.168.1.1" });
  const trdc = makeNode("w-tr2", "transformer-1ph", 150, 225, { tag: "TRDC", spec: "P:380V/S:220V 1000VA" });
  const psu = makeNode("w-psu", "psu-dc24", 290, 220, { tag: "DOP1", spec: "S8VK-C24024", label: "DC24V 10A" });
  const zone = makeNode("w-zone", "enclosure-zone", 640, 80, { tag: "ON OPERATIONAL PANEL", width: 320, height: 170 });
  const tp = makeNode("w-tp", "hmi-panel", 680, 110, { tag: "TP 1", spec: "VT5-W10" });
  const sw1 = makeNode("w-sw", "eth-switch", 820, 140, { tag: "SW1" });

  const s1: WiringSheet = {
    ...createEmptySheet("1", "POWER 380V, TRAFO 220V & PANEL JARINGAN"),
    nodes: [bus3, tr1, cpPlc, cpu1, trdc, psu, zone, tp, sw1],
    wires: [
      { id: "ww1", fromPoint: { x: 100, y: 116 }, toNodeId: tr1.id, toTerminalId: "in1", wireNumber: "R400C", signalColor: "red", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      { id: "ww2", fromPoint: { x: 124, y: 134 }, toNodeId: tr1.id, toTerminalId: "in2", wireNumber: "T400C", signalColor: "blue", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("ww3", { fromNodeId: tr1.id, fromTerminalId: "out1", toNodeId: cpPlc.id, toTerminalId: "in1", wireNumber: "R220C", signalColor: "red" }),
      makeWire("ww4", { fromNodeId: tr1.id, fromTerminalId: "out2", toNodeId: cpPlc.id, toTerminalId: "in2", wireNumber: "N220C", signalColor: "blue" }),
      makeWire("ww5", { fromNodeId: cpPlc.id, fromTerminalId: "out1", toNodeId: cpu1.id, toTerminalId: "L", wireNumber: "R220PLC2", signalColor: "red" }),
      makeWire("ww6", { fromNodeId: cpPlc.id, fromTerminalId: "out2", toNodeId: cpu1.id, toTerminalId: "N", wireNumber: "N220PLC2", signalColor: "blue" }),
      { id: "ww7", fromPoint: { x: 100, y: 246 }, toNodeId: trdc.id, toTerminalId: "in1", wireNumber: "R400DC", signalColor: "red", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      { id: "ww8", fromPoint: { x: 124, y: 264 }, toNodeId: trdc.id, toTerminalId: "in2", wireNumber: "T400DC", signalColor: "blue", lineStyle: "solid", arrowEnd: "none", showStartDot: true },
      makeWire("ww9", { fromNodeId: trdc.id, fromTerminalId: "out1", toNodeId: psu.id, toTerminalId: "ac-l", wireNumber: "R220DC1", signalColor: "red" }),
      makeWire("ww10", { fromNodeId: trdc.id, fromTerminalId: "out2", toNodeId: psu.id, toTerminalId: "ac-n", wireNumber: "N220DC1", signalColor: "blue" }),
      makeWire("ww11", { fromNodeId: tp.id, fromTerminalId: "lan", toNodeId: sw1.id, toTerminalId: "port1", wireNumber: "LAN", signalColor: "green" }),
    ],
  };

  const rack = makeNode("w-rack", "plc-rack", 100, 120);
  const ao = makeNode("w-ao", "plc-analog-4ch", 120, 290);
  const s2: WiringSheet = {
    ...createEmptySheet("2", "PLC RACK KV-8000 & ANALOG MODULE"),
    nodes: [rack, ao],
    wires: [],
  };

  const svBlk = WIRING_CIRCUIT_BLOCKS.find((b) => b.id === "blk-servo-axis")!.build(110, 90, "wej3");
  const s3: WiringSheet = {
    ...createEmptySheet("3", "SERVO DRIVE, MOTOR & ENCODER PG"),
    nodes: svBlk.nodes,
    wires: svBlk.wires,
  };

  const gc1000 = makeNode("w-gc", "safety-gc1000", 260, 80, { tag: "GC-1000" });
  const sra0 = makeNode("w-sra0", "coil-relay", 540, 260, { tag: "SRA0", spec: "0 - 1" });
  const s4: WiringSheet = {
    ...createEmptySheet("4", "SAFETY PLC CONTROLLER GC-1000"),
    nodes: [gc1000, sra0],
    wires: [
      makeWire("wg1", { fromNodeId: gc1000.id, fromTerminalId: "SO0", toNodeId: sra0.id, toTerminalId: "in" }),
    ],
  };

  return {
    schemaKind: WIRING_SCHEMA_KIND,
    version: 1,
    activeSheetId: s1.id,
    titleBlock: createDefaultTitleBlock(tbPartial),
    sheets: [s1, s2, s3, s4],
  };
}

export const WIRING_STARTER_TEMPLATES: WiringStarterTemplateMeta[] = [
  {
    id: "mtm_press",
    name: "Standar Mesin Otomasi & PLC FX5U (3 Halaman)",
    desc: "Cocok untuk mayoritas mesin Twintech: Sheet 1 Daya + PSU 24V + Motor 3P + HMI, Sheet 2 PLC Input & Output, Sheet 3 Interlock & Lampu.",
    sheetCount: 3,
    build: buildMtmTemplate,
  },
  {
    id: "tbi_tester",
    name: "Function Tester + Safety G9SA-501 + RS-485 (5 Halaman)",
    desc: "Lengkap dengan PLC Reed Switch Input, Output Relay Bank CRY->SV, Safety Relay G9SA-501, dan komunikasi RS-485 Driver.",
    sheetCount: 5,
    build: buildTbiTesterTemplate,
  },
  {
    id: "wej_servo",
    name: "Servo + Trafo 380V + Keyence KV-8000 (4 Halaman)",
    desc: "Untuk mesin berservo banyak: Trafo 380/220V, Rack PLC Keyence, Servo Amplifier + Encoder PG, dan Safety PLC GC-1000.",
    sheetCount: 4,
    build: buildWejServoTemplate,
  },
  {
    id: "blank",
    name: "Kanvas Kosong + Rel 24V Siap Pakai (1 Halaman)",
    desc: "Halaman bersih berisi rel daya N24V1 / P24V1 untuk mulai merangkai bebas.",
    sheetCount: 1,
    build: (tbPartial) => {
      const sheet = createEmptySheet("1", "OPERATIONAL PANEL LAYOUT");
      const bus = makeNode("blank-bus", "bus-dc-pair", 80, 60, {
        tag: "P24V1",
        spec: "N24V1",
        height: 440,
      });
      sheet.nodes = [bus];
      return {
        schemaKind: WIRING_SCHEMA_KIND,
        version: 1,
        activeSheetId: sheet.id,
        titleBlock: createDefaultTitleBlock(tbPartial),
        sheets: [sheet],
      };
    },
  },
];

export { makePlcPins };
