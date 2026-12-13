import type {
  CadPrimitive,
  SymbolCategoryId,
  SymbolDefinition,
  TerminalDefinition,
  TerminalSide,
  WiringNode,
  WiringPinLabel,
  WiringRotation,
} from "./wiring-types";

export const SYMBOL_CATEGORIES: { id: SymbolCategoryId; label: string; desc: string }[] = [
  { id: "power", label: "Power & Rel", desc: "Busbar 3P/24V, MCB, Trafo, PSU" },
  { id: "control", label: "Saklar & Sensor", desc: "Tombol, E-Stop, Kontak, Proximity" },
  { id: "actuator", label: "Beban & Motor", desc: "Koil, Solenoid, Lampu, Buzzer, Motor" },
  { id: "plc_drive", label: "PLC, HMI & Safety", desc: "FX5U, KV-8000, G9SA, Servo, RS-485" },
  { id: "annotation", label: "Area & Teks", desc: "Zona Panel, Cross-Ref, Catatan CAD" },
];

export function makePlcPins(prefix: string, count: number, octal = false, startNum = 0, labels?: string[]): WiringPinLabel[] {
  const pins: WiringPinLabel[] = [];
  for (let i = 0; i < count; i++) {
    const val = startNum + i;
    const codeStr = octal
      ? `${prefix}${val.toString(8).padStart(3, "0")}`
      : `${prefix}${String(val).padStart(prefix === "R" ? 3 : 2, "0")}`;
    pins.push({
      id: `pin-${i}`,
      pinCode: codeStr,
      deviceName: labels?.[i] ?? "",
      contactTag: "",
    });
  }
  return pins;
}

export const WIRING_SYMBOLS: SymbolDefinition[] = [
  // =====================================================================
  // 1. POWER & REL DAYA
  // =====================================================================
  {
    id: "bus-3ph",
    name: "Sumber 3-Phase & PE/N (Customer)",
    shortName: "Bus 3P AC",
    category: "power",
    description: "Terminal masukan 3-Phase R S T N PE standar PT. Twintech lengkap dengan rel vertikal.",
    defaultWidth: 100,
    defaultHeight: 420,
    defaultTag: "FROM CUSTOMER",
    defaultSpec: "3P AC380V 50Hz",
    defaultLabel: "TO 002-A8",
    resizableHeight: true,
  },
  {
    id: "bus-dc-pair",
    name: "Rel Daya Vertikal 24V (P24V / N24V)",
    shortName: "Rel 24V Dual",
    category: "power",
    description: "Sepasang rel vertikal P24V1 & N24V1 (0V1) untuk suplai kontrol, I/O PLC, dan lampu.",
    defaultWidth: 74,
    defaultHeight: 420,
    defaultTag: "P24V1",
    defaultSpec: "N24V1",
    defaultLabel: "DC 24V",
    resizableHeight: true,
  },
  {
    id: "bus-ladder-rails",
    name: "Frame Rel Ladder Kiri-Kanan (N24V - P24V)",
    shortName: "Rel Ladder",
    category: "power",
    description: "Dua rel vertikal mengapit area gambar (kiri N24V1, kanan P24V1) untuk rung ladder.",
    defaultWidth: 360,
    defaultHeight: 380,
    defaultTag: "N24V1",
    defaultSpec: "P24V1",
    defaultLabel: "DC 24V LADDER",
    resizableWidth: true,
    resizableHeight: true,
  },
  {
    id: "bus-single-v",
    name: "Rel Tunggal Vertikal (AC / DC Bus)",
    shortName: "Rel Tunggal",
    category: "power",
    description: "Garis bus vertikal tunggal dengan panah arah lanjut.",
    defaultWidth: 40,
    defaultHeight: 340,
    defaultTag: "P24V1",
    defaultSpec: "",
    defaultLabel: "",
    resizableHeight: true,
  },
  {
    id: "mcb-1p",
    name: "MCB 1-Pole (Circuit Breaker)",
    shortName: "MCB 1P",
    category: "power",
    description: "Miniature Circuit Breaker 1 kutub.",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "MCB1",
    defaultSpec: "1P 6A",
    defaultLabel: "",
  },
  {
    id: "mcb-2p",
    name: "MCB / CP 2-Pole",
    shortName: "MCB 2P",
    category: "power",
    description: "Circuit Protector 2-Pole (CPPLC, MCB5, CPTP1) standar proteksi AC/DC.",
    defaultWidth: 70,
    defaultHeight: 50,
    defaultTag: "CPPLC",
    defaultSpec: "2P 6A",
    defaultLabel: "",
  },
  {
    id: "mcb-3p",
    name: "MCB / Main Switch 3-Pole",
    shortName: "MCB 3P",
    category: "power",
    description: "Breaker utama 3 fasa (NS0 3P 20A, MCBM 3P 4A).",
    defaultWidth: 70,
    defaultHeight: 70,
    defaultTag: "MCBM",
    defaultSpec: "3P 4A",
    defaultLabel: "",
  },
  {
    id: "transformer-1ph",
    name: "Control Transformer (380V -> 220V)",
    shortName: "Trafo TR",
    category: "power",
    description: "Transformator kontrol step-down 380V ke 220V (TR1, TRDC).",
    defaultWidth: 90,
    defaultHeight: 60,
    defaultTag: "TR1",
    defaultSpec: "P:380V/S:220V 1000VA",
    defaultLabel: "",
  },
  {
    id: "noise-filter",
    name: "Noise Filter (NF1)",
    shortName: "Noise Filter",
    category: "power",
    description: "Filter EMI/RFI sebelum modul CPU PLC.",
    defaultWidth: 60,
    defaultHeight: 40,
    defaultTag: "NF1",
    defaultSpec: "1P AC",
    defaultLabel: "",
  },
  {
    id: "psu-dc24",
    name: "Power Supply DC 24V (S8VK-C24024)",
    shortName: "PSU 24VDC",
    category: "power",
    description: "Switching Power Supply 220VAC ke 24VDC (DCP1, DOP1).",
    defaultWidth: 100,
    defaultHeight: 70,
    defaultTag: "DCP1",
    defaultSpec: "S8VK-C24024",
    defaultLabel: "DC24V 10A",
  },
  {
    id: "terminal-row",
    name: "Terminal Block Strip (TB)",
    shortName: "Terminal TB",
    category: "power",
    description: "Deretan terminal blok panel (pin dapat diedit/ditambah).",
    defaultWidth: 70,
    defaultHeight: 170,
    defaultTag: "TB1",
    defaultSpec: "TERMINAL",
    defaultLabel: "",
    supportsChannelEditor: true,
    defaultPins: [
      { id: "pin-0", pinCode: "1", deviceName: "P24V1", contactTag: "" },
      { id: "pin-1", pinCode: "2", deviceName: "N24V1", contactTag: "" },
      { id: "pin-2", pinCode: "3", deviceName: "X000", contactTag: "" },
      { id: "pin-3", pinCode: "4", deviceName: "Y000", contactTag: "" },
      { id: "pin-4", pinCode: "5", deviceName: "PE", contactTag: "" },
    ],
  },
  {
    id: "ground-pe",
    name: "Ground / Earth (PE)",
    shortName: "Ground PE",
    category: "power",
    description: "Simbol pentanahan / protective earth.",
    defaultWidth: 30,
    defaultHeight: 30,
    defaultTag: "PE",
    defaultSpec: "",
    defaultLabel: "",
  },
  {
    id: "xref-arrow",
    name: "Cross-Reference Signal (FROM / TO)",
    shortName: "X-Ref Flag",
    category: "power",
    description: "Penanda lanjutan sinyal antar halaman (contoh: FROM 001-D1, > P24V2).",
    defaultWidth: 80,
    defaultHeight: 30,
    defaultTag: "P24V2",
    defaultSpec: "TO 002-A8",
    defaultLabel: "",
  },

  // =====================================================================
  // 2. SAKLAR, KONTAK & SENSOR
  // =====================================================================
  {
    id: "contact-no",
    name: "Kontak NO (Normally Open)",
    shortName: "Kontak NO",
    category: "control",
    description: "Kontak bantu relay/kontaktor NO (mis. C-1 13-14, CRY00 5-9).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "C-1",
    defaultSpec: "13 - 14",
    defaultLabel: "",
  },
  {
    id: "contact-nc",
    name: "Kontak NC (Normally Closed)",
    shortName: "Kontak NC",
    category: "control",
    description: "Kontak bantu relay/kontaktor NC (mis. 21-22).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "CR1",
    defaultSpec: "21 - 22",
    defaultLabel: "",
  },
  {
    id: "pb-no",
    name: "Push Button NO (Start / Reset)",
    shortName: "PB NO",
    category: "control",
    description: "Tombol tekan sesaat Normally Open (PB START, PB RESET).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "PB_START",
    defaultSpec: "13 - 14",
    defaultLabel: "",
  },
  {
    id: "pb-nc",
    name: "Push Button NC (Stop)",
    shortName: "PB NC",
    category: "control",
    description: "Tombol tekan Normally Closed (PB STOP).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "PB_STOP",
    defaultSpec: "11 - 12",
    defaultLabel: "",
  },
  {
    id: "estop-nc",
    name: "Emergency Stop (E-Stop NC)",
    shortName: "E-Stop",
    category: "control",
    description: "Tombol darurat kepala jamur NC (EMG-1, EMS1).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "EMG-1",
    defaultSpec: "3 - 4",
    defaultLabel: "",
  },
  {
    id: "selector-sw",
    name: "Selector Switch 1-Output",
    shortName: "Selector 1-Out",
    category: "control",
    description: "Saklar pilih posisi putar 1 output (SS_MODE).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "SS_MODE",
    defaultSpec: "13 - 14",
    defaultLabel: "",
  },
  {
    id: "selector-sw-2out",
    name: "Selector Switch 2-Output (SPDT / Auto-Man)",
    shortName: "Selector 2-Out",
    category: "control",
    description: "Saklar pilih 2 output (COM -> Output 1 AUTO / Output 2 MANUAL).",
    defaultWidth: 80,
    defaultHeight: 54,
    defaultTag: "SS AUTO/MAN",
    defaultSpec: "14 / 24",
    defaultLabel: "COM",
  },
  {
    id: "key-switch",
    name: "Key Switch Power",
    shortName: "Key Switch",
    category: "control",
    description: "Saklar kunci pengaman panel (KSWITCH POWER).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "KSWITCH",
    defaultSpec: "POWER",
    defaultLabel: "",
  },
  {
    id: "sensor-prox",
    name: "Proximity Sensor",
    shortName: "Proximity",
    category: "control",
    description: "Sensor induktif/kapasitif standar simbol belah ketupat (PX1, PX2).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "PX1",
    defaultSpec: "24VDC",
    defaultLabel: "",
  },
  {
    id: "sensor-photo",
    name: "Photo / Laser Sensor",
    shortName: "Photo/Laser",
    category: "control",
    description: "Sensor optik / laser Keyence / Omron (PS1, LASER 1).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "LASER 1",
    defaultSpec: "NPN/PNP",
    defaultLabel: "",
  },
  {
    id: "sensor-reed",
    name: "Reed Switch Silinder",
    shortName: "Reed Switch",
    category: "control",
    description: "Sensor magnetik posisi silinder pneumatik (RSX0, RSR400).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "RSX0",
    defaultSpec: "CYL",
    defaultLabel: "",
  },
  {
    id: "limit-sw",
    name: "Limit Switch (LS)",
    shortName: "Limit SW",
    category: "control",
    description: "Saklar batas mekanik ber-roller.",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "LS1",
    defaultSpec: "NO",
    defaultLabel: "",
  },

  // =====================================================================
  // 3. BEBAN, KOIL, LAMPU & MOTOR
  // =====================================================================
  {
    id: "coil-relay",
    name: "Koil Relay / Kontaktor",
    shortName: "Relay Coil",
    category: "actuator",
    description: "Kumparan relay kontrol atau kontaktor (C-1, CRY00, RST_SR).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "C-1",
    defaultSpec: "A1 - A2",
    defaultLabel: "RELAY 24V",
  },
  {
    id: "solenoid",
    name: "Solenoid Valve (SV)",
    shortName: "Solenoid SV",
    category: "actuator",
    description: "Katup solenoid pneumatik / hidrolik (SV-1..SV-30).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "SV-1",
    defaultSpec: "24VDC",
    defaultLabel: "",
  },
  {
    id: "contactor-3p",
    name: "Kontaktor Magnetik 3-Pole",
    shortName: "Kontaktor 3P",
    category: "actuator",
    description: "Kontak daya utama 3-Pole MC1 terhubung mekanis.",
    defaultWidth: 70,
    defaultHeight: 70,
    defaultTag: "MC1",
    defaultSpec: "3P NO",
    defaultLabel: "",
  },
  {
    id: "thermal-ol",
    name: "Thermal Overload Relay 3-Pole (TH1)",
    shortName: "Overload TH",
    category: "actuator",
    description: "Relai beban lebih termal 3 fasa pengaman motor.",
    defaultWidth: 70,
    defaultHeight: 70,
    defaultTag: "TH1",
    defaultSpec: "OVERLOAD",
    defaultLabel: "",
  },
  {
    id: "pilot-lamp",
    name: "Pilot Lamp / Tower Lamp",
    shortName: "Lampu Indikator",
    category: "actuator",
    description: "Lampu indikator panel atau Tower Lamp (P_LAMP, TL-Red/Yellow/Green).",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "P_LAMP",
    defaultSpec: "24VDC",
    defaultLabel: "",
  },
  {
    id: "buzzer",
    name: "Buzzer / Sirine Alarm",
    shortName: "Buzzer",
    category: "actuator",
    description: "Indikator suara alarm panel.",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "BUZZER",
    defaultSpec: "24VDC",
    defaultLabel: "",
  },
  {
    id: "socket-ac",
    name: "Stop Kontak Service (REC)",
    shortName: "Stop Kontak",
    category: "actuator",
    description: "Soket AC 2-pin service laptop / alat ukur dalam panel.",
    defaultWidth: 70,
    defaultHeight: 40,
    defaultTag: "REC",
    defaultSpec: "AC220V",
    defaultLabel: "",
  },
  {
    id: "motor-3ph",
    name: "Motor Induksi 3-Phase (M1)",
    shortName: "Motor 3P",
    category: "actuator",
    description: "Motor 3 fasa U, V, W lengkap dengan terminal PE.",
    defaultWidth: 90,
    defaultHeight: 76,
    defaultTag: "M1",
    defaultSpec: "380V 3P 50Hz",
    defaultLabel: "MTR CONV 1",
  },
  {
    id: "motor-1ph",
    name: "Motor 1-Phase (M1)",
    shortName: "Motor 1P",
    category: "actuator",
    description: "Motor AC/DC 1 fasa (L/+, N/-, PE).",
    defaultWidth: 80,
    defaultHeight: 60,
    defaultTag: "M1",
    defaultSpec: "220V 1P",
    defaultLabel: "",
  },
  {
    id: "servo-motor-pg",
    name: "Servo Motor + Encoder PG",
    shortName: "Servo Motor",
    category: "actuator",
    description: "Pasangan Servo Motor (U,V,W,PE) dan Encoder PG (CN2A) standar WEJ.",
    defaultWidth: 100,
    defaultHeight: 110,
    defaultTag: "M1 / PG",
    defaultSpec: "200W AC220V 4.5A",
    defaultLabel: "SERVO MOTOR 1",
  },

  // =====================================================================
  // 4. MODUL PLC, HMI, SERVO, SAFETY & KOMUNIKASI
  // =====================================================================
  {
    id: "plc-cpu",
    name: "PLC CPU / Power Unit (FX5U / KV-8000)",
    shortName: "PLC CPU",
    category: "plc_drive",
    description: "Unit daya & CPU PLC dengan terminal L, N, PE dan catatan IP.",
    defaultWidth: 120,
    defaultHeight: 70,
    defaultTag: "CPU1",
    defaultSpec: "FX5U-32MR",
    defaultLabel: "",
  },
  {
    id: "plc-in-16",
    name: "Modul PLC Input (8 / 16 Channel)",
    shortName: "PLC Input",
    category: "plc_drive",
    description: "Kartu Input PLC vertikal (FX5U-32MR INPUT / KV-B16XC). Edit label X000..X017 dengan mudah.",
    defaultWidth: 150,
    defaultHeight: 652,
    defaultTag: "FX5U-32MR",
    defaultSpec: "INPUT",
    defaultLabel: "S/S",
    supportsChannelEditor: true,
    defaultPins: makePlcPins("X", 16, true, 0),
  },
  {
    id: "plc-out-16",
    name: "Modul PLC Output (8 / 16 Channel)",
    shortName: "PLC Output",
    category: "plc_drive",
    description: "Kartu Output PLC vertikal (FX5U-80MT OUTPUT / KV-B16RC). Terminal Y/R di kanan atau flip ke kiri.",
    defaultWidth: 150,
    defaultHeight: 364,
    defaultTag: "FX5U-32MR",
    defaultSpec: "OUTPUT",
    defaultLabel: "COM",
    supportsChannelEditor: true,
    defaultPins: makePlcPins("Y", 8, true, 0),
  },
  {
    id: "plc-rack",
    name: "PLC Rack Overview (KV-8000 / Slot)",
    shortName: "PLC Rack",
    category: "plc_drive",
    description: "Gambaran tata letak slot CPU dan ekspansi I/O PLC.",
    defaultWidth: 560,
    defaultHeight: 110,
    defaultTag: "KV-PU1",
    defaultSpec: "KV-8000 SYSTEM",
    defaultLabel: "PLC RACK",
    supportsChannelEditor: true,
    defaultPins: [
      { id: "slot-0", pinCode: "POWER", deviceName: "KV-PU1", contactTag: "SUPPLY" },
      { id: "slot-1", pinCode: "SLOT-0", deviceName: "KV-8000", contactTag: "CPU" },
      { id: "slot-2", pinCode: "SLOT-1", deviceName: "KV-SDA04", contactTag: "4CH AO" },
      { id: "slot-3", pinCode: "SLOT-2", deviceName: "KV-SAD04", contactTag: "4CH AI" },
      { id: "slot-4", pinCode: "SLOT-3", deviceName: "KV-B16XC", contactTag: "R300-R315" },
      { id: "slot-5", pinCode: "SLOT-4", deviceName: "KV-B16RC", contactTag: "R400-R415" },
    ],
  },
  {
    id: "plc-analog-4ch",
    name: "Modul Analog 4-Channel (KV-SDA04)",
    shortName: "Analog 4CH",
    category: "plc_drive",
    description: "Modul analog input/output 4 channel (CH1..CH4, V+, I+, COM, NC).",
    defaultWidth: 140,
    defaultHeight: 240,
    defaultTag: "KV-SDA04",
    defaultSpec: "SLOT-1",
    defaultLabel: "DC 0-10V",
    supportsChannelEditor: true,
    defaultPins: [
      { id: "ch-1", pinCode: "CH1", deviceName: "REF SPEED MOTOR 1", contactTag: "DA0+" },
      { id: "ch-2", pinCode: "CH2", deviceName: "REF SPEED MOTOR 2", contactTag: "DA1+" },
      { id: "ch-3", pinCode: "CH3", deviceName: "REF SPEED MOTOR 3", contactTag: "DA2+" },
      { id: "ch-4", pinCode: "CH4", deviceName: "REF SPEED MOTOR 4", contactTag: "DA3+" },
    ],
  },
  {
    id: "hmi-panel",
    name: "Touch Panel / HMI (GOT / Keyence)",
    shortName: "HMI / TP",
    category: "plc_drive",
    description: "Layar HMI operator (GS2107-WTBD-N / VT5-W10) dengan pin 24VDC dan IP.",
    defaultWidth: 100,
    defaultHeight: 60,
    defaultTag: "TP 1",
    defaultSpec: "GS2107-WTBD-N",
    defaultLabel: "P24V1 / N24V1",
  },
  {
    id: "eth-switch",
    name: "Ethernet Switch (SW1)",
    shortName: "ETH Switch",
    category: "plc_drive",
    description: "Hub/Switch LAN komunikasi PLC, HMI, Vision, dan Safety PLC.",
    defaultWidth: 100,
    defaultHeight: 70,
    defaultTag: "SW1",
    defaultSpec: "5-PORT LAN",
    defaultLabel: "192.168.1.x",
  },
  {
    id: "safety-g9sa",
    name: "Safety Relay G9SA-501 (AC/DC24V)",
    shortName: "Safety G9SA",
    category: "plc_drive",
    description: "Blok Safety Relay G9SA-501 lengkap dengan pin A1,A2,31,32,T11-T22,13-42.",
    defaultWidth: 180,
    defaultHeight: 280,
    defaultTag: "SRA0",
    defaultSpec: "G9SA-501 (AC/DC24V)",
    defaultLabel: "SAFETY RELAY",
  },
  {
    id: "safety-gc1000",
    name: "Safety PLC Controller (GC-1000)",
    shortName: "Safety PLC",
    category: "plc_drive",
    description: "Blok Safety Controller Keyence GC-1000 dengan OSSD SI2..SI9 & SO0..SO2.",
    defaultWidth: 190,
    defaultHeight: 310,
    defaultTag: "GC-1000",
    defaultSpec: "SAFETY PLC",
    defaultLabel: "IP 192.168.1.2",
  },
  {
    id: "servo-drive",
    name: "Servo Amplifier / Drive (SC3-03AAD10)",
    shortName: "Servo Drive",
    category: "plc_drive",
    description: "Driver Servo dengan terminal daya L1..L3, kontrol CN1, dan output U,V,W,CN2A.",
    defaultWidth: 120,
    defaultHeight: 200,
    defaultTag: "SA1",
    defaultSpec: "SC3-03AAD10",
    defaultLabel: "SERVO DRIVE 1",
  },
  {
    id: "rs485-node",
    name: "Node Komunikasi RS-485 (Driver IN/OUT)",
    shortName: "RS-485 Node",
    category: "plc_drive",
    description: "Blok koneksi serial RS-485 daisy-chain (4 TXD+, 5 TXD-, 7 GND).",
    defaultWidth: 150,
    defaultHeight: 130,
    defaultTag: "Driver 1",
    defaultSpec: "RS-485",
    defaultLabel: "MODBUS RTU",
  },
  {
    id: "connector-50p",
    name: "Konektor CN1 Multi-Pin (Servo I/O)",
    shortName: "Konektor CN1",
    category: "plc_drive",
    description: "Blok konektor 2-kolom pin 1..25 / 26..50 untuk wiring CN1 servo/motion.",
    defaultWidth: 150,
    defaultHeight: 260,
    defaultTag: "CN1 MOTOR 1",
    defaultSpec: "50-PIN MDR",
    defaultLabel: "SERVO CN1",
    supportsChannelEditor: true,
    defaultPins: [
      { id: "c1", pinCode: "3", deviceName: "DA0+", contactTag: "REF+" },
      { id: "c2", pinCode: "4", deviceName: "DA0-", contactTag: "REF-" },
      { id: "c3", pinCode: "6", deviceName: "N24V2", contactTag: "0V" },
      { id: "c4", pinCode: "8", deviceName: "R1308", contactTag: "ALM" },
      { id: "c5", pinCode: "10", deviceName: "R1312", contactTag: "RDY" },
      { id: "c6", pinCode: "12", deviceName: "P24V2", contactTag: "+24V" },
      { id: "c7", pinCode: "13", deviceName: "R1000", contactTag: "SON" },
      { id: "c8", pinCode: "17", deviceName: "R1001", contactTag: "ARST" },
    ],
  },

  // =====================================================================
  // 5. AREA PANEL & CATATAN TEKS
  // =====================================================================
  {
    id: "cad-rect",
    name: "Kotak CAD (Solid / Blok Perangkat)",
    shortName: "Kotak CAD",
    category: "annotation",
    description: "Buat kotak bebas ukuran sesuai tarikan untuk blok komponen atau batas gambar.",
    defaultWidth: 140,
    defaultHeight: 80,
    defaultTag: "",
    defaultSpec: "",
    defaultLabel: "",
    resizableWidth: true,
    resizableHeight: true,
  },
  {
    id: "cad-circle",
    name: "Lingkaran CAD",
    shortName: "Lingkaran",
    category: "annotation",
    description: "Buat lingkaran bebas ukuran untuk simbol kustom, lubang, atau penanda.",
    defaultWidth: 60,
    defaultHeight: 60,
    defaultTag: "",
    defaultSpec: "",
    defaultLabel: "",
    resizableWidth: true,
    resizableHeight: true,
  },
  {
    id: "enclosure-zone",
    name: "Kotak Zona Panel (Garis Putus-Putus)",
    shortName: "Zona Panel",
    category: "annotation",
    description: "Batas area perangkat di luar panel utama (mis. ON OPERATIONAL PANEL).",
    defaultWidth: 280,
    defaultHeight: 140,
    defaultTag: "ON OPERATIONAL PANEL",
    defaultSpec: "",
    defaultLabel: "",
    resizableWidth: true,
    resizableHeight: true,
  },
  {
    id: "text-label",
    name: "Teks / Keterangan CAD",
    shortName: "Teks / Label",
    category: "annotation",
    description: "Label bebas untuk spesifikasi motor, IP address, atau catatan kabel.",
    defaultWidth: 140,
    defaultHeight: 40,
    defaultTag: "KETERANGAN",
    defaultSpec: "MTR CONV 1 380V 3P 50Hz",
    defaultLabel: "",
    resizableWidth: true,
  },
];

export const SYMBOL_MAP: Record<string, SymbolDefinition> = Object.fromEntries(
  WIRING_SYMBOLS.map((s) => [s.id, s])
);

export function getSymbolDefinition(symbolId: string): SymbolDefinition | undefined {
  return SYMBOL_MAP[symbolId];
}

// =====================================================================
// ROTATION HELPERS
// =====================================================================

const BLOCK_FLIP_SYMBOLS = new Set([
  "plc-cpu",
  "plc-in-16",
  "plc-out-16",
  "plc-analog-4ch",
  "psu-dc24",
  "hmi-panel",
  "eth-switch",
  "safety-g9sa",
  "safety-gc1000",
  "servo-drive",
  "rs485-node",
  "connector-50p",
  "terminal-row",
  "motor-3ph",
  "motor-1ph",
  "servo-motor-pg",
]);

export function rotateSide(side: TerminalSide, rotation: WiringRotation): TerminalSide {
  const order: TerminalSide[] = ["top", "right", "bottom", "left"];
  const idx = order.indexOf(side);
  const steps = (rotation / 90) % 4;
  return order[(idx + steps) % 4];
}

export function rotateRelativePoint(
  rx: number,
  ry: number,
  w: number,
  h: number,
  rotation: WiringRotation,
  symbolId: string
): { x: number; y: number } {
  // Untuk modul besar/PLC: rotasi 180 membalik kiri <-> kanan tanpa membalik teks terbalik
  if (rotation === 180 && BLOCK_FLIP_SYMBOLS.has(symbolId)) {
    return { x: w - rx, y: ry };
  }
  if (rotation === 0) return { x: rx, y: ry };
  if (rotation === 90) {
    return { x: w - ry, y: rx };
  }
  if (rotation === 180) {
    return { x: w - rx, y: h - ry };
  }
  // 270
  return { x: ry, y: h - rx };
}

/**
 * Mengembalikan koordinat terminal dalam koordinat kanvas dunia (sudah termasuk rotasi node).
 */
export function getNodeTerminals(node: WiringNode): Array<{
  id: string;
  label: string;
  x: number;
  y: number;
  side: TerminalSide;
}> {
  const w = node.width;
  const h = node.height;
  const rel = getUnrotatedTerminals(node);

  return rel.map((t) => {
    const rot = node.rotation;
    if (rot === 180 && BLOCK_FLIP_SYMBOLS.has(node.symbolId)) {
      const flippedSide: TerminalSide =
        t.side === "left" ? "right" : t.side === "right" ? "left" : t.side;
      return {
        id: t.id,
        label: t.label,
        x: Math.round(node.x + (w - t.rx)),
        y: Math.round(node.y + t.ry),
        side: flippedSide,
      };
    }

    const pt =
      rot === 90
        ? { x: w - t.ry * (w / getBaseHeight(node)), y: t.rx * (h / getBaseWidth(node)) }
        : rot === 270
        ? { x: t.ry * (w / getBaseHeight(node)), y: h - t.rx * (h / getBaseWidth(node)) }
        : rot === 180
        ? { x: w - t.rx, y: h - t.ry }
        : { x: t.rx, y: t.ry };

    return {
      id: t.id,
      label: t.label,
      x: Math.round(node.x + pt.x),
      y: Math.round(node.y + pt.y),
      side: rotateSide(t.side, rot),
    };
  });
}

function getBaseWidth(node: WiringNode): number {
  if (node.rotation === 90 || node.rotation === 270) return node.height;
  return node.width;
}

function getBaseHeight(node: WiringNode): number {
  if (node.rotation === 90 || node.rotation === 270) return node.width;
  return node.height;
}

export function getUnrotatedTerminals(node: WiringNode): TerminalDefinition[] {
  const bw = getBaseWidth(node);
  const bh = getBaseHeight(node);
  const cy = Math.round(bh / 2);
  const cx = Math.round(bw / 2);

  switch (node.symbolId) {
    case "bus-3ph": {
      const xs = [60, 72, 84];
      const names = ["R", "S", "T"];
      const terms: TerminalDefinition[] = [];
      for (let i = 0; i < 3; i++) {
        terms.push({ id: `${names[i]}-top`, label: names[i], rx: xs[i], ry: 90, side: "right" });
        terms.push({ id: `${names[i]}-mid`, label: names[i], rx: xs[i], ry: 180, side: "right" });
        terms.push({ id: `${names[i]}-low`, label: names[i], rx: xs[i], ry: 270, side: "right" });
        terms.push({ id: `${names[i]}-bot`, label: `${names[i]}0`, rx: xs[i], ry: bh - 30, side: "right" });
      }
      return terms;
    }
    case "bus-dc-pair": {
      const lx = Math.round(bw * 0.35);
      const rx = Math.round(bw * 0.65);
      const taps = [60, 120, 180, 240, 300, 360].filter((y) => y < bh - 20);
      const list: TerminalDefinition[] = [];
      taps.forEach((y, idx) => {
        list.push({ id: `p-${idx}`, label: node.tag || "P24V", rx: lx, ry: y, side: "right" });
        list.push({ id: `n-${idx}`, label: node.spec || "N24V", rx: rx, ry: y, side: "right" });
      });
      return list;
    }
    case "bus-ladder-rails": {
      const lx = 10;
      const rx = bw - 10;
      const taps = [60, 110, 160, 210, 260, 310].filter((y) => y < bh - 20);
      const list: TerminalDefinition[] = [];
      taps.forEach((y, idx) => {
        list.push({ id: `l-${idx}`, label: node.tag || "N24V", rx: lx, ry: y, side: "right" });
        list.push({ id: `r-${idx}`, label: node.spec || "P24V", rx: rx, ry: y, side: "left" });
      });
      return list;
    }
    case "bus-single-v": {
      return [60, 140, 220, 300]
        .filter((y) => y < bh - 20)
        .map((y, idx) => ({ id: `b-${idx}`, label: node.tag || "BUS", rx: cx, ry: y, side: "right" as const }));
    }
    case "mcb-1p":
    case "contact-no":
    case "contact-nc":
    case "pb-no":
    case "pb-nc":
    case "estop-nc":
    case "selector-sw":
    case "key-switch":
    case "sensor-prox":
    case "sensor-photo":
    case "sensor-reed":
    case "limit-sw":
    case "coil-relay":
    case "solenoid":
    case "pilot-lamp":
    case "buzzer":
    case "noise-filter":
      return [
        { id: "in", label: "1", rx: 0, ry: cy, side: "left" },
        { id: "out", label: "2", rx: bw, ry: cy, side: "right" },
      ];
    case "selector-sw-2out":
      return [
        { id: "in", label: "COM", rx: 0, ry: cy, side: "left" },
        { id: "out1", label: "OUT1", rx: bw, ry: 14, side: "right" },
        { id: "out2", label: "OUT2", rx: bw, ry: bh - 14, side: "right" },
      ];
    case "socket-ac":
      return [
        { id: "L", label: "L", rx: 0, ry: Math.round(bh * 0.35), side: "left" },
        { id: "N", label: "N", rx: 0, ry: Math.round(bh * 0.65), side: "left" },
      ];
    case "mcb-2p":
    case "transformer-1ph":
      return [
        { id: "in1", label: "L1", rx: 0, ry: Math.round(bh * 0.35), side: "left" },
        { id: "in2", label: "L2", rx: 0, ry: Math.round(bh * 0.65), side: "left" },
        { id: "out1", label: "T1", rx: bw, ry: Math.round(bh * 0.35), side: "right" },
        { id: "out2", label: "T2", rx: bw, ry: Math.round(bh * 0.65), side: "right" },
      ];
    case "mcb-3p":
    case "contactor-3p":
    case "thermal-ol":
      return [
        { id: "in1", label: "L1", rx: 0, ry: Math.round(bh * 0.25), side: "left" },
        { id: "in2", label: "L2", rx: 0, ry: Math.round(bh * 0.5), side: "left" },
        { id: "in3", label: "L3", rx: 0, ry: Math.round(bh * 0.75), side: "left" },
        { id: "out1", label: "T1", rx: bw, ry: Math.round(bh * 0.25), side: "right" },
        { id: "out2", label: "T2", rx: bw, ry: Math.round(bh * 0.5), side: "right" },
        { id: "out3", label: "T3", rx: bw, ry: Math.round(bh * 0.75), side: "right" },
      ];
    case "psu-dc24":
      return [
        { id: "ac-l", label: "L/R", rx: 0, ry: Math.round(bh * 0.35), side: "left" },
        { id: "ac-n", label: "N/S", rx: 0, ry: Math.round(bh * 0.7), side: "left" },
        { id: "dc-p", label: "V+ (P24V)", rx: bw, ry: Math.round(bh * 0.35), side: "right" },
        { id: "dc-n", label: "V- (N24V)", rx: bw, ry: Math.round(bh * 0.7), side: "right" },
      ];
    case "plc-cpu":
      return [
        { id: "L", label: "L", rx: 0, ry: Math.round(bh * 0.35), side: "left" },
        { id: "N", label: "N", rx: 0, ry: Math.round(bh * 0.7), side: "left" },
        { id: "LAN", label: "LAN", rx: bw, ry: Math.round(bh * 0.5), side: "right" },
      ];
    case "hmi-panel":
      return [
        { id: "p24", label: "P24V", rx: 0, ry: Math.round(bh * 0.35), side: "left" },
        { id: "n24", label: "N24V", rx: 0, ry: Math.round(bh * 0.7), side: "left" },
        { id: "lan", label: "LAN", rx: bw, ry: Math.round(bh * 0.5), side: "right" },
      ];
    case "eth-switch":
      return [
        { id: "p24", label: "24V", rx: 0, ry: 22, side: "left" },
        { id: "n24", label: "0V", rx: 0, ry: 44, side: "left" },
        { id: "port1", label: "P1", rx: 25, ry: bh, side: "bottom" },
        { id: "port2", label: "P2", rx: 50, ry: bh, side: "bottom" },
        { id: "port3", label: "P3", rx: 75, ry: bh, side: "bottom" },
      ];
    case "motor-3ph":
      return [
        { id: "U", label: "U1", rx: 0, ry: 18, side: "left" },
        { id: "V", label: "V1", rx: 0, ry: 35, side: "left" },
        { id: "W", label: "W1", rx: 0, ry: 53, side: "left" },
        { id: "PE", label: "PE", rx: 10, ry: 68, side: "left" },
      ];
    case "motor-1ph":
      return [
        { id: "L", label: "L/+", rx: 0, ry: 20, side: "left" },
        { id: "N", label: "N/-", rx: 0, ry: 40, side: "left" },
        { id: "PE", label: "PE", rx: 10, ry: 54, side: "left" },
      ];
    case "servo-motor-pg":
      return [
        { id: "U", label: "U", rx: 0, ry: 18, side: "left" },
        { id: "V", label: "V", rx: 0, ry: 30, side: "left" },
        { id: "W", label: "W", rx: 0, ry: 42, side: "left" },
        { id: "PE", label: "PE", rx: 0, ry: 54, side: "left" },
        { id: "CN2A", label: "CN2A", rx: 0, ry: 88, side: "left" },
      ];
    case "servo-drive":
      return [
        { id: "L1", label: "L1", rx: 0, ry: 44, side: "left" },
        { id: "L2", label: "L2", rx: 0, ry: 60, side: "left" },
        { id: "L3", label: "L3", rx: 0, ry: 76, side: "left" },
        { id: "L1C", label: "L1C", rx: 0, ry: 94, side: "left" },
        { id: "L2C", label: "L2C", rx: 0, ry: 110, side: "left" },
        { id: "PE-IN", label: "PE", rx: 0, ry: 132, side: "left" },
        { id: "CN1", label: "CN1", rx: 0, ry: 174, side: "left" },
        { id: "U", label: "U", rx: bw, ry: 44, side: "right" },
        { id: "V", label: "V", rx: bw, ry: 60, side: "right" },
        { id: "W", label: "W", rx: bw, ry: 76, side: "right" },
        { id: "PE-OUT", label: "PE", rx: bw, ry: 92, side: "right" },
        { id: "CN2A", label: "CN2A", rx: bw, ry: 136, side: "right" },
      ];
    case "safety-g9sa": {
      const leftLabels = ["A1", "A2", "31", "32", "13", "23", "33", "41"];
      const rightLabels = ["T12", "T11", "T22", "T21", "14", "24", "34", "42"];
      const out: TerminalDefinition[] = [];
      leftLabels.forEach((lbl, i) => {
        const y = 44 + i * 28;
        out.push({ id: lbl, label: lbl, rx: 0, ry: y, side: "left" });
      });
      rightLabels.forEach((lbl, i) => {
        const y = 44 + i * 28;
        out.push({ id: lbl, label: lbl, rx: bw, ry: y, side: "right" });
      });
      return out;
    }
    case "safety-gc1000": {
      const leftLabels = ["+24V", "0V", "SI2", "SI3", "SI4", "SI5", "SI6", "SI7", "SI8", "SI9"];
      const rightLabels = ["SI0", "T00", "SI1", "T01", "SO0", "SO1", "SO2"];
      const out: TerminalDefinition[] = [];
      leftLabels.forEach((lbl, i) => {
        out.push({ id: lbl, label: lbl, rx: 0, ry: 40 + i * 26, side: "left" });
      });
      rightLabels.forEach((lbl, i) => {
        out.push({ id: lbl, label: lbl, rx: bw, ry: 46 + i * 36, side: "right" });
      });
      return out;
    }
    case "rs485-node":
      return [
        { id: "in-4", label: "4 TXD+", rx: 0, ry: 42, side: "left" },
        { id: "in-5", label: "5 TXD-", rx: 0, ry: 74, side: "left" },
        { id: "in-7", label: "7 GND", rx: 0, ry: 106, side: "left" },
        { id: "out-4", label: "4 TXD+", rx: bw, ry: 42, side: "right" },
        { id: "out-5", label: "5 TXD-", rx: bw, ry: 74, side: "right" },
        { id: "out-7", label: "7 GND", rx: bw, ry: 106, side: "right" },
      ];
    case "plc-analog-4ch": {
      const pins = node.pins?.length ? node.pins : SYMBOL_MAP["plc-analog-4ch"]?.defaultPins || [];
      return pins.map((p, i) => ({
        id: p.id,
        label: p.pinCode,
        rx: bw,
        ry: 55 + i * 44,
        side: "right" as const,
      }));
    }
    case "connector-50p": {
      const pins = node.pins?.length ? node.pins : SYMBOL_MAP["connector-50p"]?.defaultPins || [];
      return pins.map((p, i) => ({
        id: p.id,
        label: `Pin ${p.pinCode}`,
        rx: 0,
        ry: 46 + i * 24,
        side: "left" as const,
      }));
    }
    case "terminal-row": {
      const pins = node.pins?.length ? node.pins : SYMBOL_MAP["terminal-row"]?.defaultPins || [];
      const res: TerminalDefinition[] = [];
      pins.forEach((p, i) => {
        const y = 44 + i * 26;
        res.push({ id: `${p.id}-l`, label: p.pinCode, rx: 0, ry: y, side: "left" });
        res.push({ id: `${p.id}-r`, label: p.pinCode, rx: bw, ry: y, side: "right" });
      });
      return res;
    }
    case "plc-in-16": {
      const pins = node.pins?.length ? node.pins : makePlcPins("X", 16, true, 0);
      const step = computePlcStep(bh, pins.length);
      const out: TerminalDefinition[] = [
        { id: "ss", label: node.label || "S/S", rx: 0, ry: 42, side: "left" },
      ];
      pins.forEach((p, i) => {
        out.push({
          id: p.id,
          label: p.pinCode,
          rx: 0,
          ry: 62 + i * step,
          side: "left",
        });
      });
      return out;
    }
    case "plc-out-16": {
      const pins = node.pins?.length ? node.pins : makePlcPins("Y", 8, true, 0);
      const step = computePlcStep(bh, pins.length);
      const out: TerminalDefinition[] = [
        { id: "com", label: node.label || "COM", rx: bw, ry: 42, side: "right" },
      ];
      pins.forEach((p, i) => {
        out.push({
          id: p.id,
          label: p.pinCode,
          rx: bw,
          ry: 62 + i * step,
          side: "right",
        });
      });
      return out;
    }
    case "plc-rack":
      return [
        { id: "L", label: "L", rx: 0, ry: 60, side: "left" },
        { id: "N", label: "N", rx: 0, ry: 76, side: "left" },
      ];
    case "ground-pe":
      return [{ id: "gnd", label: "PE", rx: cx, ry: 0, side: "top" }];
    case "xref-arrow":
      return [
        { id: "l", label: "L", rx: 0, ry: cy, side: "left" },
        { id: "r", label: "R", rx: bw, ry: cy, side: "right" },
      ];
    default:
      return [];
  }
}

export const PLC_PIN_PITCH = 36;

export function computePlcStep(height: number, pinCount: number): number {
  const usable = Math.max(80, height - 76);
  return Math.max(20, Math.min(PLC_PIN_PITCH, Math.floor(usable / Math.max(1, pinCount))));
}

// =====================================================================
// TRANSFORMED SYMBOL GEOMETRY GENERATOR (UNTUK CANVAS & PDF VEKTOR!)
// =====================================================================

/**
 * Menghasilkan daftar primitif vektor CAD untuk satu node pada kanvas.
 * Karena memakai sistem primitif tunggal, tampilan kanvas web dan export PDF 100% identik.
 */
export function getNodePrimitives(
  node: WiringNode,
  monochrome = false
): CadPrimitive[] {
  const bw = getBaseWidth(node);
  const bh = getBaseHeight(node);
  const raw = buildUnrotatedPrimitives(node, bw, bh, monochrome);
  const rot = node.rotation;

  if (rot === 0) {
    return raw.map((p) => translatePrimitive(p, node.x, node.y));
  }

  if (rot === 180 && BLOCK_FLIP_SYMBOLS.has(node.symbolId)) {
    return raw.map((p) => mirrorPrimitiveX(p, bw)).map((p) => translatePrimitive(p, node.x, node.y));
  }

  // Rotasi geometrik 90/180/270 untuk komponen 2-pin/3-pin inline, sambil menjaga teks terbaca
  const sx = node.width / (rot === 90 || rot === 270 ? bh : bw);
  const sy = node.height / (rot === 90 || rot === 270 ? bw : bh);

  return raw
    .map((p) => rotatePrimitive(p, bw, bh, rot, sx, sy))
    .map((p) => translatePrimitive(p, node.x, node.y));
}

function buildUnrotatedPrimitives(
  node: WiringNode,
  w: number,
  h: number,
  monochrome: boolean
): CadPrimitive[] {
  const ink = monochrome ? "#000000" : node.color || "#0f172a";
  const subInk = monochrome ? "#111111" : "#334155";
  const cy = Math.round(h / 2);
  const cx = Math.round(w / 2);
  const out: CadPrimitive[] = [];

  switch (node.symbolId) {
    case "bus-3ph": {
      out.push({ kind: "text", x: 10, y: 12, text: node.tag || "FROM CUSTOMER", fontSize: 7.5, fontWeight: "bold", color: ink });
      out.push({ kind: "text", x: 10, y: 22, text: node.spec || "3P AC380V 50Hz", fontSize: 7, color: subInk });
      const labels = ["N", "PE", "R", "S", "T"];
      const xs = [16, 36, 60, 72, 84];
      labels.forEach((lbl, i) => {
        const x = xs[i];
        out.push({ kind: "text", x, y: 36, text: lbl, fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
        out.push({ kind: "line", x1: x, y1: 40, x2: x, y2: i < 2 ? 96 : h - 18, stroke: ink, strokeWidth: 1.4 });
        // Panah kecil di atas
        out.push({ kind: "line", x1: x - 2.5, y1: 46, x2: x, y2: 41, stroke: ink, strokeWidth: 1.1 });
        out.push({ kind: "line", x1: x + 2.5, y1: 46, x2: x, y2: 41, stroke: ink, strokeWidth: 1.1 });
        if (i < 2) {
          // Terminal block PE / N box (3 lingkaran bertumpuk)
          out.push({ kind: "rect", x: x - 6, y: 52, width: 12, height: 42, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
          [60, 73, 86].forEach((ty) =>
            out.push({ kind: "circle", cx: x, cy: ty, r: 3.2, stroke: ink, fill: "#ffffff", strokeWidth: 1.1 })
          );
        } else {
          // Breaker x kecil di bar R S T + panah bawah
          out.push({ kind: "line", x1: x - 3, y1: 58, x2: x + 3, y2: 64, stroke: ink, strokeWidth: 1.2 });
          out.push({ kind: "line", x1: x + 3, y1: 58, x2: x - 3, y2: 64, stroke: ink, strokeWidth: 1.2 });
          out.push({ kind: "line", x1: x - 2.5, y1: h - 24, x2: x, y2: h - 18, stroke: ink, strokeWidth: 1.2 });
          out.push({ kind: "line", x1: x + 2.5, y1: h - 24, x2: x, y2: h - 18, stroke: ink, strokeWidth: 1.2 });
        }
      });
      // Dashed mechanical gang link R-S-T
      out.push({ kind: "line", x1: 54, y1: 66, x2: 88, y2: 66, stroke: ink, strokeWidth: 1.0, dashed: true });
      if (node.label) {
        out.push({ kind: "text", x: 72, y: h - 4, text: node.label, fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
      }
      return out;
    }

    case "bus-dc-pair": {
      const lx = Math.round(w * 0.35);
      const rx = Math.round(w * 0.65);
      out.push({ kind: "text", x: lx - 3, y: 12, text: node.tag || "P24V1", fontSize: 7.5, fontWeight: "bold", anchor: "end", color: ink });
      out.push({ kind: "text", x: rx + 3, y: 12, text: node.spec || "N24V1", fontSize: 7.5, fontWeight: "bold", anchor: "start", color: ink });
      [lx, rx].forEach((bx) => {
        out.push({ kind: "line", x1: bx, y1: 18, x2: bx, y2: h - 18, stroke: ink, strokeWidth: 1.5 });
        out.push({ kind: "line", x1: bx - 3, y1: 24, x2: bx, y2: 18, stroke: ink, strokeWidth: 1.2 });
        out.push({ kind: "line", x1: bx + 3, y1: 24, x2: bx, y2: 18, stroke: ink, strokeWidth: 1.2 });
        out.push({ kind: "line", x1: bx - 3, y1: h - 24, x2: bx, y2: h - 18, stroke: ink, strokeWidth: 1.2 });
        out.push({ kind: "line", x1: bx + 3, y1: h - 24, x2: bx, y2: h - 18, stroke: ink, strokeWidth: 1.2 });
      });
      out.push({ kind: "text", x: lx - 3, y: h - 5, text: node.tag || "P24V1", fontSize: 7, anchor: "end", color: subInk });
      out.push({ kind: "text", x: rx + 3, y: h - 5, text: node.spec || "N24V1", fontSize: 7, anchor: "start", color: subInk });
      return out;
    }

    case "bus-ladder-rails": {
      const lx = 10;
      const rx = w - 10;
      out.push({ kind: "text", x: lx, y: 12, text: node.tag || "N24V1", fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: rx, y: 12, text: node.spec || "P24V1", fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      [lx, rx].forEach((bx) => {
        out.push({ kind: "line", x1: bx, y1: 18, x2: bx, y2: h - 18, stroke: ink, strokeWidth: 1.6 });
        out.push({ kind: "line", x1: bx - 3, y1: 24, x2: bx, y2: 18, stroke: ink, strokeWidth: 1.2 });
        out.push({ kind: "line", x1: bx + 3, y1: 24, x2: bx, y2: 18, stroke: ink, strokeWidth: 1.2 });
        out.push({ kind: "line", x1: bx - 3, y1: h - 24, x2: bx, y2: h - 18, stroke: ink, strokeWidth: 1.2 });
        out.push({ kind: "line", x1: bx + 3, y1: h - 24, x2: bx, y2: h - 18, stroke: ink, strokeWidth: 1.2 });
      });
      if (node.label) {
        out.push({ kind: "text", x: cx, y: 12, text: node.label, fontSize: 7.5, anchor: "middle", color: subInk });
      }
      return out;
    }

    case "bus-single-v": {
      out.push({ kind: "text", x: cx, y: 12, text: node.tag || "BUS", fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "line", x1: cx, y1: 18, x2: cx, y2: h - 18, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "line", x1: cx - 3, y1: h - 24, x2: cx, y2: h - 18, stroke: ink, strokeWidth: 1.2 });
      out.push({ kind: "line", x1: cx + 3, y1: h - 24, x2: cx, y2: h - 18, stroke: ink, strokeWidth: 1.2 });
      return out;
    }

    case "mcb-1p": {
      drawMcbPole(out, w, cy, ink);
      drawTopLabels(out, cx, -4, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "mcb-2p": {
      const y1 = Math.round(h * 0.35);
      const y2 = Math.round(h * 0.65);
      drawMcbPole(out, w, y1, ink);
      drawMcbPole(out, w, y2, ink);
      out.push({ kind: "line", x1: cx, y1: y1 - 3, x2: cx, y2: y2 - 3, stroke: ink, strokeWidth: 1.0, dashed: true });
      drawTopLabels(out, cx, -4, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "mcb-3p": {
      const ys = [Math.round(h * 0.25), Math.round(h * 0.5), Math.round(h * 0.75)];
      ys.forEach((py) => drawMcbPole(out, w, py, ink));
      out.push({ kind: "line", x1: cx, y1: ys[0] - 3, x2: cx, y2: ys[2] - 3, stroke: ink, strokeWidth: 1.0, dashed: true });
      drawTopLabels(out, cx, -4, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "transformer-1ph": {
      const y1 = Math.round(h * 0.35);
      const y2 = Math.round(h * 0.65);
      out.push({ kind: "line", x1: 0, y1, x2: cx - 12, y2: y1, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 0, y1: y2, x2: cx - 12, y2, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: cx + 12, y1, x2: w, y2: y1, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: cx + 12, y1: y2, x2: w, y2, stroke: ink, strokeWidth: 1.5 });
      // Belitan primer & sekunder + inti besi
      out.push({ kind: "circle", cx: cx - 9, cy: Math.round((y1 + y2) / 2), r: 13, stroke: ink, fill: "none", strokeWidth: 1.5 });
      out.push({ kind: "circle", cx: cx + 9, cy: Math.round((y1 + y2) / 2), r: 13, stroke: ink, fill: "none", strokeWidth: 1.5 });
      out.push({ kind: "line", x1: cx - 1, y1: 12, x2: cx - 1, y2: h - 10, stroke: ink, strokeWidth: 1.2 });
      out.push({ kind: "line", x1: cx + 2, y1: 12, x2: cx + 2, y2: h - 10, stroke: ink, strokeWidth: 1.2 });
      drawTopLabels(out, cx, -4, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "noise-filter": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 14, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: w - 14, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "rect", x: 14, y: 10, width: w - 28, height: h - 20, stroke: ink, fill: "#ffffff", strokeWidth: 1.5 });
      out.push({ kind: "text", x: cx, y: cy + 3, text: node.tag || "NF1", fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      return out;
    }

    case "psu-dc24": {
      const ay1 = Math.round(h * 0.35);
      const ay2 = Math.round(h * 0.7);
      out.push({ kind: "rect", x: 16, y: 8, width: w - 32, height: h - 14, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      // Terminal kiri AC (L/N) & kanan DC (V+/V-)
      out.push({ kind: "line", x1: 0, y1: ay1, x2: 16, y2: ay1, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 0, y1: ay2, x2: 16, y2: ay2, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: w - 16, y1: ay1, x2: w, y2: ay1, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: w - 16, y1: ay2, x2: w, y2: ay2, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "text", x: 20, y: ay1 + 3, text: "L", fontSize: 7, fontWeight: "bold", color: ink });
      out.push({ kind: "text", x: 20, y: ay2 + 3, text: "N", fontSize: 7, fontWeight: "bold", color: ink });
      out.push({ kind: "text", x: w - 20, y: ay1 + 3, text: "V+", fontSize: 7, fontWeight: "bold", anchor: "end", color: ink });
      out.push({ kind: "text", x: w - 20, y: ay2 + 3, text: "V-", fontSize: 7, fontWeight: "bold", anchor: "end", color: ink });
      out.push({ kind: "text", x: cx, y: Math.round(h * 0.48), text: node.label || "DC24V", fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: cx, y: Math.round(h * 0.65), text: "24VDC", fontSize: 6.5, anchor: "middle", color: subInk });
      drawTopLabels(out, cx, -5, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "terminal-row": {
      const pins = node.pins?.length ? node.pins : SYMBOL_MAP["terminal-row"]?.defaultPins || [];
      out.push({ kind: "rect", x: 14, y: 18, width: w - 28, height: h - 24, stroke: ink, fill: "#ffffff", strokeWidth: 1.5 });
      out.push({ kind: "text", x: cx, y: 12, text: `${node.tag || "TB1"}`, fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      pins.forEach((p, i) => {
        const py = 44 + i * 26;
        out.push({ kind: "line", x1: 0, y1: py, x2: 14, y2: py, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "line", x1: w - 14, y1: py, x2: w, y2: py, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "circle", cx: cx, cy: py, r: 4.5, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
        out.push({ kind: "text", x: 18, y: py + 3, text: p.pinCode, fontSize: 7, fontWeight: "bold", color: ink });
        if (p.deviceName) {
          out.push({ kind: "text", x: w + 6, y: py - 5, text: p.deviceName, fontSize: 6.8, anchor: "start", color: subInk });
        }
      });
      return out;
    }

    case "ground-pe": {
      out.push({ kind: "line", x1: cx, y1: 0, x2: cx, y2: 14, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 4, y1: 14, x2: w - 4, y2: 14, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "line", x1: 8, y1: 19, x2: w - 8, y2: 19, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 12, y1: 24, x2: w - 12, y2: 24, stroke: ink, strokeWidth: 1.2 });
      out.push({ kind: "text", x: cx, y: h + 9, text: node.tag || "PE", fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
      return out;
    }

    case "xref-arrow": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.4 });
      out.push({
        kind: "polygon",
        points: [[w - 10, cy - 4], [w, cy], [w - 10, cy + 4]],
        stroke: ink,
        fill: ink,
        strokeWidth: 1,
        closed: true,
      });
      out.push({ kind: "text", x: cx - 3, y: cy - 6, text: node.tag || "P24V2", fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      if (node.spec) {
        out.push({ kind: "text", x: cx - 3, y: cy + 12, text: node.spec, fontSize: 7, anchor: "middle", color: subInk });
      }
      return out;
    }

    // ---------- 2. SAKLAR, KONTAK & SENSOR ----------
    case "contact-no": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 22, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 48, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 22, y1: cy + 1, x2: 46, y2: cy - 9, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "circle", cx: 22, cy, r: 1.8, stroke: ink, fill: ink, strokeWidth: 1 });
      out.push({ kind: "circle", cx: 48, cy, r: 1.8, stroke: ink, fill: ink, strokeWidth: 1 });
      drawPinSideNumbers(out, 15, 55, cy + 11, node.spec, subInk);
      drawTopLabels(out, cx, 1, node.tag, "", ink, subInk);
      return out;
    }

    case "contact-nc": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 22, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 48, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 44, y1: cy - 9, x2: 44, y2: cy + 4, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 22, y1: cy + 1, x2: 48, y2: cy - 7, stroke: ink, strokeWidth: 1.6 });
      drawPinSideNumbers(out, 15, 55, cy + 11, node.spec, subInk);
      drawTopLabels(out, cx, 1, node.tag, "", ink, subInk);
      return out;
    }

    case "pb-no": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 22, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 48, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 22, y1: cy, x2: 46, y2: cy - 7, stroke: ink, strokeWidth: 1.6 });
      // Plunger T pushbutton di atas kontak dengan ruang label lega
      out.push({ kind: "line", x1: cx, y1: cy - 3.5, x2: cx, y2: cy - 12, stroke: ink, strokeWidth: 1.2, dashed: true });
      out.push({ kind: "line", x1: cx - 7, y1: cy - 12, x2: cx + 7, y2: cy - 12, stroke: ink, strokeWidth: 1.5 });
      drawPinSideNumbers(out, 15, 55, cy + 11, node.spec, subInk);
      drawTopLabels(out, cx, -3, node.tag, "", ink, subInk);
      return out;
    }

    case "pb-nc": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 22, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 48, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 44, y1: cy - 8, x2: 44, y2: cy + 4, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 22, y1: cy, x2: 48, y2: cy - 6, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "line", x1: cx, y1: cy - 3, x2: cx, y2: cy - 12, stroke: ink, strokeWidth: 1.2, dashed: true });
      out.push({ kind: "line", x1: cx - 7, y1: cy - 12, x2: cx + 7, y2: cy - 12, stroke: ink, strokeWidth: 1.5 });
      drawPinSideNumbers(out, 15, 55, cy + 11, node.spec, subInk);
      drawTopLabels(out, cx, -3, node.tag, "", ink, subInk);
      return out;
    }

    case "estop-nc": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 22, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 48, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 45, y1: cy - 7, x2: 45, y2: cy + 5, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 22, y1: cy, x2: 48, y2: cy - 5, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "line", x1: cx, y1: cy - 3, x2: cx, y2: cy - 11, stroke: ink, strokeWidth: 1.2, dashed: true });
      // Kepala jamur E-Stop
      out.push({ kind: "polygon", points: [[cx - 9, cy - 11], [cx + 9, cy - 11], [cx + 6, cy - 17], [cx - 6, cy - 17]], stroke: ink, fill: "#ffffff", strokeWidth: 1.4, closed: true });
      drawPinSideNumbers(out, 15, 55, cy + 11, node.spec, subInk);
      drawTopLabels(out, cx, -7, node.tag, "", ink, subInk);
      return out;
    }

    case "selector-sw":
    case "key-switch": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 22, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 48, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 22, y1: cy, x2: 46, y2: cy - 7, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "line", x1: cx, y1: cy - 3.5, x2: cx, y2: cy - 12, stroke: ink, strokeWidth: 1.1, dashed: true });
      if (node.symbolId === "key-switch") {
        out.push({ kind: "circle", cx: cx + 4, cy: cy - 13, r: 2.8, stroke: ink, fill: "#ffffff", strokeWidth: 1.3 });
        out.push({ kind: "line", x1: cx - 5, y1: cy - 13, x2: cx + 1, y2: cy - 13, stroke: ink, strokeWidth: 1.3 });
      } else {
        out.push({ kind: "line", x1: cx - 5, y1: cy - 11, x2: cx + 5, y2: cy - 14, stroke: ink, strokeWidth: 1.5 });
      }
      drawPinSideNumbers(out, 15, 55, cy + 11, node.spec, subInk);
      drawTopLabels(out, cx, -5, node.tag, "", ink, subInk);
      return out;
    }

    case "selector-sw-2out": {
      const yTop = 14;
      const yBot = h - 14;
      out.push({ kind: "line", x1: 0, y1: cy, x2: 24, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 54, y1: yTop, x2: w, y2: yTop, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 54, y1: yBot, x2: w, y2: yBot, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "circle", cx: 24, cy, r: 2, stroke: ink, fill: ink, strokeWidth: 1 });
      out.push({ kind: "circle", cx: 54, cy: yTop, r: 2, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
      out.push({ kind: "circle", cx: 54, cy: yBot, r: 2, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
      // Bilah selector ke posisi atas (Out 1) + tangkai putar di atasnya
      out.push({ kind: "line", x1: 24, y1: cy, x2: 52, y2: yTop + 1, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "line", x1: 38, y1: Math.round((cy + yTop) / 2), x2: 38, y2: 4, stroke: ink, strokeWidth: 1.1, dashed: true });
      out.push({ kind: "line", x1: 31, y1: 6, x2: 45, y2: 2, stroke: ink, strokeWidth: 1.5 });
      const parts = (node.spec || "14 / 24").split(/[-–/]/).map((s) => s.trim()).filter(Boolean);
      out.push({ kind: "text", x: 11, y: cy + 10, text: node.label || "13", fontSize: 6.5, anchor: "middle", color: subInk });
      out.push({ kind: "text", x: 66, y: yTop - 3, text: parts[0] || "14", fontSize: 6.5, anchor: "middle", color: subInk });
      out.push({ kind: "text", x: 66, y: yBot + 10, text: parts[1] || "24", fontSize: 6.5, anchor: "middle", color: subInk });
      drawTopLabels(out, cx, -9, node.tag, "", ink, subInk);
      return out;
    }

    case "sensor-prox":
    case "sensor-photo":
    case "sensor-reed": {
      // Kontak NO di garis kawat + kepala sensor belah ketupat ringkas di bawahnya
      out.push({ kind: "line", x1: 0, y1: cy, x2: 22, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 48, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 22, y1: cy, x2: 46, y2: cy - 7, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "line", x1: cx, y1: cy - 3.5, x2: cx, y2: cy - 0.7, stroke: ink, strokeWidth: 1.1, dashed: true });
      const dy = cy + 3.5;
      out.push({
        kind: "polygon",
        points: [[cx, dy - 4.2], [cx + 5.5, dy], [cx, dy + 4.2], [cx - 5.5, dy]],
        stroke: ink,
        fill: "#ffffff",
        strokeWidth: 1.3,
        closed: true,
      });
      if (node.symbolId === "sensor-prox") {
        out.push({ kind: "line", x1: cx - 2.4, y1: dy - 1.1, x2: cx + 2.4, y2: dy - 1.1, stroke: ink, strokeWidth: 1.0 });
        out.push({ kind: "line", x1: cx - 2.4, y1: dy + 1.1, x2: cx + 2.4, y2: dy + 1.1, stroke: ink, strokeWidth: 1.0 });
      } else if (node.symbolId === "sensor-photo") {
        out.push({ kind: "circle", cx, cy: dy, r: 1.6, stroke: ink, fill: ink, strokeWidth: 1 });
      } else {
        out.push({ kind: "line", x1: cx - 2.6, y1: dy + 0.5, x2: cx + 2.6, y2: dy - 1.2, stroke: ink, strokeWidth: 1.1 });
      }
      drawTopLabels(out, cx, 2, node.tag, "", ink, subInk);
      return out;
    }

    case "limit-sw": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 22, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 48, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 22, y1: cy, x2: 46, y2: cy - 8, stroke: ink, strokeWidth: 1.6 });
      out.push({ kind: "circle", cx: cx + 2, cy: cy - 12, r: 3, stroke: ink, fill: "#ffffff", strokeWidth: 1.3 });
      drawTopLabels(out, cx, -5, node.tag, "", ink, subInk);
      if (node.spec) {
        out.push({ kind: "text", x: 55, y: cy + 11, text: node.spec, fontSize: 6.5, anchor: "middle", color: subInk });
      }
      return out;
    }

    // ---------- 3. BEBAN, KOIL, LAMPU & MOTOR ----------
    case "coil-relay": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 20, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 50, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "rect", x: 20, y: cy - 9, width: 30, height: 18, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      drawPinSideNumbers(out, 12, 58, cy - 3, node.spec || "A1 - A2", subInk);
      drawTopLabels(out, cx, 1, node.tag, "", ink, subInk);
      return out;
    }

    case "solenoid": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: 18, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 52, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "rect", x: 18, y: cy - 9, width: 34, height: 18, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "line", x1: 22, y1: cy + 9, x2: 48, y2: cy - 9, stroke: ink, strokeWidth: 1.3 });
      drawTopLabels(out, cx, node.spec ? -2 : 1, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "contactor-3p": {
      const ys = [Math.round(h * 0.25), Math.round(h * 0.5), Math.round(h * 0.75)];
      ys.forEach((py) => {
        out.push({ kind: "line", x1: 0, y1: py, x2: 22, y2: py, stroke: ink, strokeWidth: 1.5 });
        out.push({ kind: "line", x1: 48, y1: py, x2: w, y2: py, stroke: ink, strokeWidth: 1.5 });
        out.push({ kind: "line", x1: 22, y1: py, x2: 46, y2: py - 7, stroke: ink, strokeWidth: 1.5 });
      });
      out.push({ kind: "line", x1: cx, y1: ys[0] - 4, x2: cx, y2: ys[2] - 4, stroke: ink, strokeWidth: 1.0, dashed: true });
      drawTopLabels(out, cx, -4, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "thermal-ol": {
      const ys = [Math.round(h * 0.25), Math.round(h * 0.5), Math.round(h * 0.75)];
      ys.forEach((py) => {
        out.push({ kind: "line", x1: 0, y1: py, x2: 24, y2: py, stroke: ink, strokeWidth: 1.5 });
        out.push({
          kind: "polygon",
          points: [[24, py], [28, py], [28, py - 5], [38, py - 5], [38, py], [46, py]],
          stroke: ink,
          fill: "none",
          strokeWidth: 1.4,
          closed: false,
        });
        out.push({ kind: "line", x1: 46, y1: py, x2: w, y2: py, stroke: ink, strokeWidth: 1.5 });
      });
      out.push({ kind: "line", x1: 33, y1: ys[0] - 6, x2: 33, y2: ys[2] - 2, stroke: ink, strokeWidth: 1.0, dashed: true });
      drawTopLabels(out, cx, -4, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "pilot-lamp": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: cx - 9, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: cx + 9, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "circle", cx, cy, r: 9, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "line", x1: cx - 6.2, y1: cy - 6.2, x2: cx + 6.2, y2: cy + 6.2, stroke: ink, strokeWidth: 1.3 });
      out.push({ kind: "line", x1: cx - 6.2, y1: cy + 6.2, x2: cx + 6.2, y2: cy - 6.2, stroke: ink, strokeWidth: 1.3 });
      drawTopLabels(out, cx, 1, node.tag, "", ink, subInk);
      return out;
    }

    case "buzzer": {
      out.push({ kind: "line", x1: 0, y1: cy, x2: cx - 11, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: cx + 11, y1: cy, x2: w, y2: cy, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: cx - 12, y1: cy + 2, x2: cx + 12, y2: cy + 2, stroke: ink, strokeWidth: 1.6 });
      out.push({
        kind: "polygon",
        points: [[cx - 10, cy + 2], [cx - 8, cy - 7], [cx - 3.5, cy - 11], [cx + 3.5, cy - 11], [cx + 8, cy - 7], [cx + 10, cy + 2]],
        stroke: ink,
        fill: "#ffffff",
        strokeWidth: 1.5,
        closed: true,
      });
      drawTopLabels(out, cx, -1, node.tag, "", ink, subInk);
      return out;
    }

    case "socket-ac": {
      const y1 = Math.round(h * 0.35);
      const y2 = Math.round(h * 0.65);
      out.push({ kind: "line", x1: 0, y1, x2: 24, y2: y1, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 0, y1: y2, x2: 24, y2, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "rect", x: 24, y: 8, width: 22, height: h - 14, stroke: ink, fill: "#ffffff", strokeWidth: 1.5 });
      out.push({ kind: "circle", cx: 35, cy: y1, r: 2.5, stroke: ink, fill: "none", strokeWidth: 1.2 });
      out.push({ kind: "circle", cx: 35, cy: y2, r: 2.5, stroke: ink, fill: "none", strokeWidth: 1.2 });
      drawTopLabels(out, 35, -2, node.tag, "", ink, subInk);
      return out;
    }

    case "motor-3ph": {
      const r = 24;
      const mx = cx + 6;
      const my = 36;
      [18, 35, 53].forEach((py, idx) => {
        const lbl = ["U1", "V1", "W1"][idx];
        out.push({ kind: "line", x1: 0, y1: py, x2: mx - r + 4, y2: py, stroke: ink, strokeWidth: 1.5 });
        out.push({ kind: "text", x: 5, y: py - 3, text: lbl, fontSize: 6.5, fontWeight: "bold", color: subInk });
      });
      // PE ground line
      out.push({ kind: "line", x1: 10, y1: 68, x2: mx - 12, y2: 54, stroke: ink, strokeWidth: 1.2 });
      out.push({ kind: "line", x1: 4, y1: 68, x2: 16, y2: 68, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 6, y1: 71, x2: 14, y2: 71, stroke: ink, strokeWidth: 1.2 });
      out.push({ kind: "circle", cx: mx, cy: my, r, stroke: ink, fill: "#ffffff", strokeWidth: 1.8 });
      out.push({ kind: "text", x: mx, y: my + 4, text: node.tag || "M1", fontSize: 11, fontWeight: "bold", anchor: "middle", color: ink });
      if (node.label || node.spec) {
        out.push({ kind: "text", x: mx + r + 8, y: my - 2, text: node.label || node.tag, fontSize: 7.5, fontWeight: "bold", color: ink });
        out.push({ kind: "text", x: mx + r + 8, y: my + 9, text: node.spec, fontSize: 7, color: subInk });
      }
      return out;
    }

    case "motor-1ph": {
      const r = 18;
      const mx = cx + 6;
      out.push({ kind: "line", x1: 0, y1: 20, x2: mx - r + 3, y2: 20, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 0, y1: 40, x2: mx - r + 3, y2: 40, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 10, y1: 54, x2: mx - 10, y2: 44, stroke: ink, strokeWidth: 1.2 });
      out.push({ kind: "circle", cx: mx, cy: cy, r, stroke: ink, fill: "#ffffff", strokeWidth: 1.8 });
      out.push({ kind: "text", x: mx, y: cy + 4, text: node.tag || "M1", fontSize: 10, fontWeight: "bold", anchor: "middle", color: ink });
      return out;
    }

    case "servo-motor-pg": {
      const mx = cx + 10;
      // Motor M1 di atas
      [18, 30, 42, 54].forEach((py) =>
        out.push({ kind: "line", x1: 0, y1: py, x2: mx - 18, y2: py, stroke: ink, strokeWidth: 1.4 })
      );
      out.push({ kind: "circle", cx: mx, cy: 36, r: 22, stroke: ink, fill: "#ffffff", strokeWidth: 1.7 });
      out.push({ kind: "text", x: mx, y: 40, text: "M1", fontSize: 10.5, fontWeight: "bold", anchor: "middle", color: ink });
      // Encoder PG di bawah
      out.push({ kind: "line", x1: 0, y1: 88, x2: mx - 18, y2: 88, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "rect", x: 18, y: 83, width: 10, height: 10, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
      out.push({ kind: "circle", cx: mx, cy: 88, r: 17, stroke: ink, fill: "#ffffff", strokeWidth: 1.7 });
      out.push({ kind: "text", x: mx, y: 92, text: "PG", fontSize: 10, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: mx + 28, y: 34, text: node.label || "SERVO MOTOR", fontSize: 7.5, fontWeight: "bold", color: ink });
      out.push({ kind: "text", x: mx + 28, y: 45, text: node.spec || "", fontSize: 6.8, color: subInk });
      return out;
    }

    // ---------- 4. MODUL PLC, HMI, SERVO & SAFETY ----------
    case "plc-cpu": {
      const y1 = Math.round(h * 0.35);
      const y2 = Math.round(h * 0.7);
      out.push({ kind: "rect", x: 16, y: 8, width: w - 26, height: h - 16, stroke: ink, fill: "#ffffff", strokeWidth: 1.7 });
      out.push({ kind: "line", x1: 0, y1: y1, x2: 16, y2: y1, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "line", x1: 0, y1: y2, x2: 16, y2: y2, stroke: ink, strokeWidth: 1.5 });
      out.push({ kind: "text", x: 20, y: y1 + 3, text: "L", fontSize: 7.5, fontWeight: "bold", color: ink });
      out.push({ kind: "text", x: 20, y: y2 + 3, text: "N", fontSize: 7.5, fontWeight: "bold", color: ink });
      out.push({ kind: "text", x: cx + 4, y: cy + 3, text: node.spec || "FX5U-32MR", fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: cx + 4, y: 3, text: node.tag || "CPU1", fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      if (node.label) {
        out.push({ kind: "text", x: cx + 4, y: h + 8, text: node.label, fontSize: 7, anchor: "middle", color: subInk });
      }
      return out;
    }

    case "plc-in-16": {
      const pins = node.pins?.length ? node.pins : makePlcPins("X", 16, true, 0);
      const step = computePlcStep(h, pins.length);
      // Bingkai kartu PLC Input (garis miring bawah standar diagram PDF Twintech)
      out.push({
        kind: "polygon",
        points: [[16, 4], [w - 8, 4], [w - 8, h - 18], [cx, h - 4], [16, h - 14]],
        stroke: ink,
        fill: "#ffffff",
        strokeWidth: 1.6,
        closed: true,
      });
      out.push({ kind: "line", x1: 16, y1: 28, x2: w - 8, y2: 28, stroke: ink, strokeWidth: 1.1 });
      out.push({ kind: "text", x: cx + 4, y: 15, text: node.tag || "FX5U-32MR", fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: cx + 4, y: 24, text: node.spec || "INPUT", fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: subInk });

      // Common S/S pin
      out.push({ kind: "line", x1: 0, y1: 42, x2: 16, y2: 42, stroke: ink, strokeWidth: 1.3 });
      out.push({ kind: "circle", cx: 16, cy: 42, r: 2.8, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
      out.push({ kind: "text", x: 23, y: 45, text: node.label || "S/S", fontSize: 7.5, fontWeight: "bold", color: ink });

      pins.forEach((p, i) => {
        const py = 62 + i * step;
        out.push({ kind: "circle", cx: 16, cy: py, r: 2.8, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
        out.push({ kind: "line", x1: 0, y1: py, x2: 13.5, y2: py, stroke: ink, strokeWidth: 1.1 });
        out.push({ kind: "text", x: 23, y: py + 3, text: p.pinCode, fontSize: 7.5, fontWeight: "bold", color: ink });
        if (p.deviceName) {
          out.push({ kind: "text", x: -8, y: py - 5, text: p.deviceName, fontSize: 6.8, fontWeight: "bold", anchor: "end", color: ink });
        }
      });
      return out;
    }

    case "plc-out-16": {
      const pins = node.pins?.length ? node.pins : makePlcPins("Y", 8, true, 0);
      const step = computePlcStep(h, pins.length);
      out.push({
        kind: "polygon",
        points: [[8, 4], [w - 16, 4], [w - 16, h - 18], [cx, h - 4], [8, h - 14]],
        stroke: ink,
        fill: "#ffffff",
        strokeWidth: 1.6,
        closed: true,
      });
      out.push({ kind: "line", x1: 8, y1: 28, x2: w - 16, y2: 28, stroke: ink, strokeWidth: 1.1 });
      out.push({ kind: "text", x: cx - 4, y: 15, text: node.tag || "FX5U-32MR", fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: cx - 4, y: 24, text: node.spec || "OUTPUT", fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: subInk });

      out.push({ kind: "circle", cx: w - 16, cy: 42, r: 2.8, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
      out.push({ kind: "line", x1: w - 13.5, y1: 42, x2: w, y2: 42, stroke: ink, strokeWidth: 1.3 });
      out.push({ kind: "text", x: w - 23, y: 45, text: node.label || "COM", fontSize: 7.5, fontWeight: "bold", anchor: "end", color: ink });

      pins.forEach((p, i) => {
        const py = 62 + i * step;
        out.push({ kind: "circle", cx: w - 16, cy: py, r: 2.8, stroke: ink, fill: "#ffffff", strokeWidth: 1.2 });
        out.push({ kind: "line", x1: w - 13.5, y1: py, x2: w, y2: py, stroke: ink, strokeWidth: 1.1 });
        out.push({ kind: "text", x: w - 23, y: py + 3, text: p.pinCode, fontSize: 7.5, fontWeight: "bold", anchor: "end", color: ink });
        if (p.deviceName) {
          out.push({ kind: "text", x: w + 8, y: py - 5, text: p.deviceName, fontSize: 6.8, fontWeight: "bold", anchor: "start", color: ink });
        }
      });
      return out;
    }

    case "plc-rack": {
      const slots = node.pins?.length ? node.pins : SYMBOL_MAP["plc-rack"]?.defaultPins || [];
      out.push({ kind: "rect", x: 10, y: 8, width: w - 20, height: h - 16, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "line", x1: 10, y1: 28, x2: w - 10, y2: 28, stroke: ink, strokeWidth: 1.1 });
      out.push({ kind: "line", x1: 10, y1: h - 28, x2: w - 10, y2: h - 28, stroke: ink, strokeWidth: 1.1 });
      const sw = (w - 20) / Math.max(1, slots.length);
      slots.forEach((sl, i) => {
        const sx = 10 + i * sw;
        if (i > 0) {
          out.push({ kind: "line", x1: sx, y1: 8, x2: sx, y2: h - 8, stroke: ink, strokeWidth: 1.2 });
        }
        out.push({ kind: "text", x: sx + sw / 2, y: 21, text: sl.pinCode, fontSize: 7, fontWeight: "bold", anchor: "middle", color: ink });
        out.push({ kind: "text", x: sx + sw / 2, y: 54, text: sl.contactTag || "", fontSize: 7, anchor: "middle", color: subInk });
        out.push({ kind: "text", x: sx + sw / 2, y: h - 14, text: sl.deviceName, fontSize: 7, fontWeight: "bold", anchor: "middle", color: ink });
      });
      out.push({ kind: "line", x1: 0, y1: 60, x2: 10, y2: 60, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 0, y1: 76, x2: 10, y2: 76, stroke: ink, strokeWidth: 1.4 });
      return out;
    }

    case "plc-analog-4ch": {
      const pins = node.pins?.length ? node.pins : SYMBOL_MAP["plc-analog-4ch"]?.defaultPins || [];
      out.push({ kind: "rect", x: 8, y: 8, width: w - 20, height: h - 16, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "line", x1: 8, y1: 30, x2: w - 12, y2: 30, stroke: ink, strokeWidth: 1.1 });
      out.push({ kind: "text", x: cx, y: 21, text: `${node.tag} ${node.spec}`, fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      pins.forEach((p, i) => {
        const py = 55 + i * 44;
        out.push({ kind: "rect", x: 18, y: py - 14, width: w - 34, height: 28, stroke: ink, fill: "#ffffff", strokeWidth: 1.1 });
        out.push({ kind: "line", x1: w - 16, y1: py, x2: w, y2: py, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "text", x: 24, y: py - 2, text: p.pinCode, fontSize: 7.5, fontWeight: "bold", color: ink });
        out.push({ kind: "text", x: 24, y: py + 9, text: p.contactTag || "V+/COM", fontSize: 6.5, color: subInk });
        if (p.deviceName) {
          out.push({ kind: "text", x: w + 6, y: py - 5, text: p.deviceName, fontSize: 7, fontWeight: "bold", color: ink });
        }
      });
      return out;
    }

    case "hmi-panel": {
      const ay1 = Math.round(h * 0.35);
      const ay2 = Math.round(h * 0.7);
      out.push({ kind: "line", x1: 0, y1: ay1, x2: 18, y2: ay1, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 0, y1: ay2, x2: 18, y2: ay2, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "rect", x: 18, y: 8, width: w - 26, height: h - 16, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "rect", x: 26, y: 14, width: w - 42, height: h - 28, stroke: ink, fill: "#ffffff", strokeWidth: 1.1 });
      drawTopLabels(out, cx + 5, -5, node.tag, node.spec, ink, subInk);
      return out;
    }

    case "eth-switch": {
      out.push({ kind: "rect", x: 14, y: 8, width: w - 22, height: h - 18, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "text", x: cx + 2, y: cy + 2, text: node.tag || "SW1", fontSize: 10.5, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "line", x1: 0, y1: 22, x2: 14, y2: 22, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "line", x1: 0, y1: 44, x2: 14, y2: 44, stroke: ink, strokeWidth: 1.4 });
      out.push({ kind: "text", x: 18, y: 25, text: "24V", fontSize: 6.5, fontWeight: "bold", color: ink });
      out.push({ kind: "text", x: 18, y: 47, text: "0V", fontSize: 6.5, fontWeight: "bold", color: ink });
      [25, 50, 75].forEach((px) => {
        out.push({ kind: "line", x1: px, y1: h - 10, x2: px, y2: h, stroke: ink, strokeWidth: 1.3 });
      });
      return out;
    }

    case "safety-g9sa": {
      const leftLabels = ["A1", "A2", "31", "32", "13", "23", "33", "41"];
      const rightLabels = ["T12", "T11", "T22", "T21", "14", "24", "34", "42"];
      out.push({ kind: "rect", x: 14, y: 18, width: w - 28, height: h - 24, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "line", x1: 14, y1: 32, x2: w - 14, y2: 32, stroke: ink, strokeWidth: 1.1 });
      out.push({ kind: "text", x: cx, y: 8, text: `${node.label || "SAFETY RELAY"} ${node.tag}`, fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: cx, y: 28, text: node.spec || "G9SA-501 (AC/DC24V)", fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
      leftLabels.forEach((lbl, i) => {
        const y = 44 + i * 28;
        out.push({ kind: "line", x1: 0, y1: y, x2: 14, y2: y, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "circle", cx: 14, cy: y, r: 2.3, stroke: ink, fill: ink, strokeWidth: 1 });
        out.push({ kind: "text", x: 20, y: y + 3, text: lbl, fontSize: 7.5, fontWeight: "bold", color: ink });
      });
      rightLabels.forEach((lbl, i) => {
        const y = 44 + i * 28;
        out.push({ kind: "line", x1: w - 14, y1: y, x2: w, y2: y, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "circle", cx: w - 14, cy: y, r: 2.3, stroke: ink, fill: ink, strokeWidth: 1 });
        out.push({ kind: "text", x: w - 20, y: y + 3, text: lbl, fontSize: 7.5, fontWeight: "bold", anchor: "end", color: ink });
      });
      return out;
    }

    case "safety-gc1000": {
      const leftLabels = ["+24V", "0V", "SI2", "SI3", "SI4", "SI5", "SI6", "SI7", "SI8", "SI9"];
      const rightLabels = ["SI0", "T00", "SI1", "T01", "SO0", "SO1", "SO2"];
      out.push({ kind: "rect", x: 16, y: 18, width: w - 32, height: h - 24, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "text", x: cx, y: 11, text: `SAFETY RELAY ${node.tag || "GC-1000"}`, fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      leftLabels.forEach((lbl, i) => {
        const y = 40 + i * 26;
        out.push({ kind: "line", x1: 0, y1: y, x2: 16, y2: y, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "text", x: 20, y: y + 3, text: lbl, fontSize: 7, fontWeight: "bold", color: ink });
      });
      rightLabels.forEach((lbl, i) => {
        const y = 46 + i * 36;
        out.push({ kind: "line", x1: w - 16, y1: y, x2: w, y2: y, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "text", x: w - 20, y: y + 3, text: lbl, fontSize: 7, fontWeight: "bold", anchor: "end", color: ink });
      });
      return out;
    }

    case "servo-drive": {
      out.push({ kind: "rect", x: 14, y: 14, width: w - 28, height: h - 20, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "line", x1: 14, y1: 32, x2: w - 14, y2: 32, stroke: ink, strokeWidth: 1.1 });
      out.push({ kind: "text", x: cx, y: 9, text: node.tag || "SA1", fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: cx, y: 26, text: node.spec || "SC3-03AAD10", fontSize: 7, fontWeight: "bold", anchor: "middle", color: ink });
      const leftPins: [string, number][] = [
        ["L1", 44], ["L2", 60], ["L3", 76], ["L1C", 94], ["L2C", 110], ["PE", 132], ["CN1", 174],
      ];
      leftPins.forEach(([lbl, py]) => {
        out.push({ kind: "line", x1: 0, y1: py, x2: 14, y2: py, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "text", x: 18, y: py + 3, text: lbl, fontSize: 6.8, fontWeight: "bold", color: ink });
      });
      const rightPins: [string, number][] = [
        ["U", 44], ["V", 60], ["W", 76], ["PE", 92], ["CN2A", 136],
      ];
      rightPins.forEach(([lbl, py]) => {
        out.push({ kind: "line", x1: w - 14, y1: py, x2: w, y2: py, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "text", x: w - 18, y: py + 3, text: lbl, fontSize: 6.8, fontWeight: "bold", anchor: "end", color: ink });
      });
      return out;
    }

    case "rs485-node": {
      out.push({ kind: "text", x: cx, y: 10, text: node.tag || "Driver 1", fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "rect", x: 10, y: 15, width: w - 20, height: h - 20, stroke: ink, fill: "#ffffff", strokeWidth: 1.5 });
      out.push({ kind: "line", x1: cx, y1: 15, x2: cx, y2: h - 5, stroke: ink, strokeWidth: 1.1 });
      out.push({ kind: "line", x1: 10, y1: 30, x2: w - 10, y2: 30, stroke: ink, strokeWidth: 1.1 });
      out.push({ kind: "text", x: 10 + (cx - 10) / 2, y: 26, text: "IN", fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "text", x: cx + (w - 10 - cx) / 2, y: 26, text: "OUT", fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
      const labels = ["4 (TXD+)", "5 (TXD-)", "7 (GND)"];
      [42, 74, 106].forEach((py, i) => {
        out.push({ kind: "line", x1: 0, y1: py, x2: 10, y2: py, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "line", x1: w - 10, y1: py, x2: w, y2: py, stroke: ink, strokeWidth: 1.3 });
        out.push({ kind: "text", x: 15, y: py + 3, text: labels[i], fontSize: 6.8, color: ink });
        out.push({ kind: "text", x: w - 15, y: py + 3, text: labels[i], fontSize: 6.8, anchor: "end", color: ink });
      });
      return out;
    }

    case "connector-50p": {
      const pins = node.pins?.length ? node.pins : SYMBOL_MAP["connector-50p"]?.defaultPins || [];
      out.push({ kind: "text", x: cx, y: 10, text: node.tag || "CN1 MOTOR", fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      out.push({ kind: "rect", x: 16, y: 16, width: w - 24, height: h - 20, stroke: ink, fill: "#ffffff", strokeWidth: 1.6 });
      out.push({ kind: "text", x: 52, y: 29, text: "1..25", fontSize: 6.8, fontWeight: "bold", anchor: "middle", color: subInk });
      out.push({ kind: "text", x: w - 34, y: 29, text: "26..50", fontSize: 6.8, fontWeight: "bold", anchor: "middle", color: subInk });
      pins.forEach((p, i) => {
        const py = 46 + i * 24;
        out.push({ kind: "rect", x: 40, y: py - 6, width: 12, height: 12, stroke: ink, fill: "#ffffff", strokeWidth: 1.1 });
        out.push({ kind: "rect", x: w - 38, y: py - 6, width: 12, height: 12, stroke: ink, fill: "#ffffff", strokeWidth: 1.1 });
        out.push({ kind: "line", x1: 0, y1: py, x2: 40, y2: py, stroke: ink, strokeWidth: 1.2 });
        out.push({ kind: "text", x: 56, y: py + 3, text: p.pinCode, fontSize: 6.8, fontWeight: "bold", color: ink });
        out.push({ kind: "text", x: -6, y: py - 5, text: p.deviceName, fontSize: 6.8, fontWeight: "bold", anchor: "end", color: ink });
      });
      return out;
    }

    // ---------- 5. ZONA & CATATAN & BENTUK BEBAS ----------
    case "cad-rect": {
      out.push({
        kind: "rect",
        x: 0,
        y: 0,
        width: w,
        height: h,
        stroke: ink,
        fill: "none",
        strokeWidth: 1.5,
        dashed: node.spec.toLowerCase().includes("putus") || node.spec.toLowerCase().includes("dash"),
      });
      if (node.tag) {
        out.push({ kind: "text", x: 6, y: 14, text: node.tag, fontSize: 8.5, fontWeight: "bold", color: ink });
      }
      if (node.label) {
        out.push({ kind: "text", x: cx, y: cy + 3, text: node.label, fontSize: 8, anchor: "middle", color: subInk });
      }
      return out;
    }

    case "cad-circle": {
      const r = Math.max(4, Math.min(w, h) / 2 - 2);
      out.push({
        kind: "circle",
        cx,
        cy,
        r,
        stroke: ink,
        fill: "none",
        strokeWidth: 1.5,
      });
      if (node.tag) {
        out.push({ kind: "text", x: cx, y: cy + 3, text: node.tag, fontSize: 8.5, fontWeight: "bold", anchor: "middle", color: ink });
      }
      return out;
    }

    case "enclosure-zone": {
      out.push({ kind: "rect", x: 0, y: 0, width: w, height: h, stroke: ink, fill: "none", strokeWidth: 1.4, dashed: true });
      out.push({ kind: "text", x: w - 12, y: 18, text: node.tag || "ON OPERATIONAL PANEL", fontSize: 8.5, fontWeight: "bold", anchor: "end", color: ink });
      return out;
    }

    case "text-label": {
      out.push({ kind: "text", x: 4, y: 16, text: node.tag || "LABEL", fontSize: 8.5, fontWeight: "bold", color: ink });
      if (node.spec) {
        out.push({ kind: "text", x: 4, y: 28, text: node.spec, fontSize: 7.5, color: subInk });
      }
      if (node.label) {
        out.push({ kind: "text", x: 4, y: 39, text: node.label, fontSize: 7, color: subInk });
      }
      return out;
    }

    default: {
      out.push({ kind: "rect", x: 0, y: 0, width: w, height: h, stroke: ink, fill: "#ffffff", strokeWidth: 1.4 });
      out.push({ kind: "text", x: cx, y: cy + 3, text: node.tag || node.symbolId, fontSize: 8, fontWeight: "bold", anchor: "middle", color: ink });
      return out;
    }
  }
}

function drawMcbPole(out: CadPrimitive[], w: number, py: number, ink: string) {
  out.push({ kind: "line", x1: 0, y1: py, x2: 24, y2: py, stroke: ink, strokeWidth: 1.5 });
  out.push({ kind: "line", x1: 46, y1: py, x2: w, y2: py, stroke: ink, strokeWidth: 1.5 });
  // Tanda X breaker
  out.push({ kind: "line", x1: 21, y1: py - 3, x2: 27, y2: py + 3, stroke: ink, strokeWidth: 1.3 });
  out.push({ kind: "line", x1: 27, y1: py - 3, x2: 21, y2: py + 3, stroke: ink, strokeWidth: 1.3 });
  // Pisau switch miring
  out.push({ kind: "line", x1: 24, y1: py, x2: 46, y2: py - 9, stroke: ink, strokeWidth: 1.6 });
}

function drawTopLabels(
  out: CadPrimitive[],
  cx: number,
  yOffset: number,
  tag: string,
  spec: string,
  ink: string,
  subInk: string
) {
  if (tag && spec) {
    out.push({ kind: "text", x: cx, y: yOffset - 3, text: tag, fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
    out.push({ kind: "text", x: cx, y: yOffset + 7, text: spec, fontSize: 7, anchor: "middle", color: subInk });
  } else if (tag) {
    out.push({ kind: "text", x: cx, y: yOffset + 4, text: tag, fontSize: 7.5, fontWeight: "bold", anchor: "middle", color: ink });
  } else if (spec) {
    out.push({ kind: "text", x: cx, y: yOffset + 4, text: spec, fontSize: 7, anchor: "middle", color: subInk });
  }
}

function drawPinSideNumbers(
  out: CadPrimitive[],
  leftX: number,
  rightX: number,
  y: number,
  spec: string,
  color: string
) {
  if (!spec) return;
  const parts = spec.split(/[-–/]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    out.push({ kind: "text", x: leftX, y, text: parts[0], fontSize: 6.5, anchor: "middle", color });
    out.push({ kind: "text", x: rightX, y, text: parts[1], fontSize: 6.5, anchor: "middle", color });
  }
}

// =====================================================================
// TRANSFORM HELPERS
// =====================================================================

function transformPt(
  x: number,
  y: number,
  bw: number,
  bh: number,
  rot: WiringRotation,
  sx: number,
  sy: number
): [number, number] {
  if (rot === 90) return [(bh - y) * sx, x * sy];
  if (rot === 180) return [(bw - x) * sx, (bh - y) * sy];
  if (rot === 270) return [y * sx, (bw - x) * sy];
  return [x * sx, y * sy];
}

function rotatePrimitive(
  p: CadPrimitive,
  bw: number,
  bh: number,
  rot: WiringRotation,
  sx: number,
  sy: number
): CadPrimitive {
  switch (p.kind) {
    case "line": {
      const [x1, y1] = transformPt(p.x1, p.y1, bw, bh, rot, sx, sy);
      const [x2, y2] = transformPt(p.x2, p.y2, bw, bh, rot, sx, sy);
      return { ...p, x1, y1, x2, y2 };
    }
    case "rect": {
      const corners: [number, number][] = [
        transformPt(p.x, p.y, bw, bh, rot, sx, sy),
        transformPt(p.x + p.width, p.y + p.height, bw, bh, rot, sx, sy),
      ];
      const minX = Math.min(corners[0][0], corners[1][0]);
      const minY = Math.min(corners[0][1], corners[1][1]);
      const maxX = Math.max(corners[0][0], corners[1][0]);
      const maxY = Math.max(corners[0][1], corners[1][1]);
      return { ...p, x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }
    case "circle": {
      const [cx, cy] = transformPt(p.cx, p.cy, bw, bh, rot, sx, sy);
      return { ...p, cx, cy };
    }
    case "polygon": {
      return {
        ...p,
        points: p.points.map(([px, py]) => transformPt(px, py, bw, bh, rot, sx, sy)),
      };
    }
    case "text": {
      const [nx, ny] = transformPt(p.x, p.y, bw, bh, rot, sx, sy);
      return {
        ...p,
        x: nx,
        y: ny + (rot === 180 ? 4 : 0),
        anchor: rot === 180 && p.anchor === "start" ? "end" : rot === 180 && p.anchor === "end" ? "start" : p.anchor,
      };
    }
  }
}

function mirrorPrimitiveX(p: CadPrimitive, w: number): CadPrimitive {
  switch (p.kind) {
    case "line":
      return { ...p, x1: w - p.x1, x2: w - p.x2 };
    case "rect":
      return { ...p, x: w - (p.x + p.width) };
    case "circle":
      return { ...p, cx: w - p.cx };
    case "polygon":
      return { ...p, points: p.points.map(([x, y]) => [w - x, y]) };
    case "text":
      return {
        ...p,
        x: w - p.x,
        anchor: p.anchor === "start" ? "end" : p.anchor === "end" ? "start" : "middle",
      };
  }
}

function translatePrimitive(p: CadPrimitive, dx: number, dy: number): CadPrimitive {
  switch (p.kind) {
    case "line":
      return { ...p, x1: p.x1 + dx, y1: p.y1 + dy, x2: p.x2 + dx, y2: p.y2 + dy };
    case "rect":
      return { ...p, x: p.x + dx, y: p.y + dy };
    case "circle":
      return { ...p, cx: p.cx + dx, cy: p.cy + dy };
    case "polygon":
      return { ...p, points: p.points.map(([x, y]) => [x + dx, y + dy]) };
    case "text":
      return { ...p, x: p.x + dx, y: p.y + dy };
  }
}
