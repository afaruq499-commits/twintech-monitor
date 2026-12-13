export type SelectorPositionVariant = "1_POSISI" | "2_POSISI" | "3_POSISI";

export interface SelectorSwitchInfo {
  variant: SelectorPositionVariant;
  shortBadge: string;
  detailLabel: string;
  contactSpec: string;
  angleMarks: string;
  isKeySwitch: boolean;
  isIlluminated: boolean;
  perluKonfirmasiPosisi: boolean;
}

export type PartColorVariant =
  | "green"
  | "red"
  | "yellow"
  | "blue"
  | "white"
  | "orange"
  | "black"
  | "slate";

export type PartVisualArchetype =
  | "PLC_COMPACT"
  | "PLC_MODULAR"
  | "SERVO_DRIVE"
  | "SERVO_MOTOR"
  | "HMI_TOUCH"
  | "POWER_SUPPLY"
  | "MCB"
  | "MCCB"
  | "MAIN_SWITCH_LOTO"
  | "NOISE_FILTER"
  | "RELAY_MY"
  | "SAFETY_RELAY"
  | "CONTACTOR"
  | "PUSH_BUTTON_FLUSH"
  | "PUSH_BUTTON_ILLUMINATED"
  | "EMERGENCY_STOP"
  | "SELECTOR_SWITCH"
  | "KEY_SELECTOR_SWITCH"
  | "PILOT_LAMP"
  | "BUZZER"
  | "TOWER_LAMP"
  | "TEMP_CONTROLLER"
  | "PROXIMITY_SENSOR"
  | "PHOTO_SENSOR"
  | "REED_SWITCH"
  | "LIMIT_SWITCH"
  | "SOLENOID_VALVE"
  | "PNEUMATIC_CYLINDER"
  | "HUB_SWITCH"
  | "COOLING_FAN"
  | "SOCKET_OUTLET"
  | "TERMINAL_BLOCK"
  | "CABLE_DUCT"
  | "DIN_RAIL"
  | "CABLE_WIRE"
  | "CABLE_GLAND"
  | "PANEL_ENCLOSURE"
  | "GENERIC_PART";

export interface PartVisualInput {
  partType?: string | null;
  partName?: string | null;
  merek?: string | null;
  spesifikasi?: string | null;
  kategori?: string | null;
}

export interface PartVisualSpec {
  archetype: PartVisualArchetype;
  categoryLabel: string;
  color: PartColorVariant;
  poleCount: 1 | 2 | 3 | 4;
  sensorThread: "M8" | "M12" | "M18" | "RECT";
  badgeText: string;
  cutoutText: string | null;
  selectorInfo: SelectorSwitchInfo | null;
  buyingTips: string[];
}

const EXCLUDED_SWITCH_KEYWORDS = [
  "main switch",
  "rotary isolator",
  "disconnect",
  "loto",
  "ezarote",
  "vcf1",
  "hub switch",
  "ethernet switch",
  "network switch",
  "unmanaged switch",
  "managed switch",
  "ns-205",
  "reed switch",
  "limit switch",
  "micro switch",
  "flow switch",
  "pressure switch",
  "level switch",
  "float switch",
  "photo switch",
  "photoelectric",
  "proximity switch",
  "dip switch",
  "foot switch",
];

/**
 * Mendeteksi apakah komponen merupakan Selector Switch / Key Switch panel
 * serta membedakan secara tegas varian 1 Posisi (ON-OFF / 1NO), 2 Posisi (2 Output / Auto-Man),
 * dan 3 Posisi (Kiri - OFF - Kanan / 2NO).
 */
export function detectSelectorSwitchInfo(
  input: PartVisualInput
): SelectorSwitchInfo | null {
  const combined = [
    input.partType ?? "",
    input.partName ?? "",
    input.merek ?? "",
    input.spesifikasi ?? "",
    input.kategori ?? "",
  ]
    .join(" ")
    .toLowerCase();

  if (!combined.trim()) return null;

  for (const excluded of EXCLUDED_SWITCH_KEYWORDS) {
    if (combined.includes(excluded)) {
      return null;
    }
  }

  const hasSelectorCode =
    /\b(yw1s|yw1k|asw[23]\d*|ar22pr|ar22pcr|ar22jr|xb2-b[dj]|xb4-b[dj]|s2sr|s2k)\b/i.test(
      combined
    );
  const hasSelectorWord =
    combined.includes("selector") ||
    combined.includes("selektor") ||
    combined.includes("key switch") ||
    combined.includes("saklar putar") ||
    /\bss\s+(power|auto|man|mode|1\s*pos|2\s*pos|3\s*pos)/i.test(combined);

  if (!hasSelectorWord && !hasSelectorCode) {
    return null;
  }

  const isKeySwitch =
    combined.includes("key") ||
    combined.includes("kunci") ||
    /\b(yw1k|ar22jr|asw2k|asw3k|s2k)\b/i.test(combined);

  const isIlluminated =
    combined.includes("illuminated") ||
    combined.includes("led") ||
    combined.includes("lampu");

  // 1. Cek 3 Posisi (Kiri - OFF - Kanan / MAN - OFF - AUTO)
  const isThreePos =
    /3[\s-]*(posisi|pos|position|step|arah)/i.test(combined) ||
    /(1\s*-\s*off\s*-\s*2|man\s*-\s*off\s*-\s*auto|kiri\s*-\s*off\s*-\s*kanan)/i.test(
      combined
    ) ||
    /\b(yw1s-3|yw1k-3|asw3\d*|ar22pcr-3|ar22jr-3|xb2-b[dj]3|s2sr-s3|s2sr-s8)\b/i.test(
      combined
    );

  // 2. Cek 1 Posisi Kerja / ON-OFF / 1 Output (1NO)
  const isOnePosExplicit =
    /1[\s-]*(posisi|pos|position|output|arah|out)\b/i.test(combined) ||
    /\b(on[\s/-]+off|off[\s/-]+on)\b/i.test(combined) ||
    /\b(yw1s-2e10|yw1k-2ae10|asw210|ar22pr-210|ar22jr-2a10|xb2-b[dj]21|s2sr-s1)\b/i.test(
      combined
    ) ||
    (/\b1no\b/i.test(combined) &&
      !/1no\s*\+\s*1nc|1no\s*1nc|2no|2[\s-]*(posisi|pos|position|output|arah)/i.test(
        combined
      ));

  // 3. Cek 2 Posisi / 2 Output / Auto-Manual (1NO+1NC atau 2NO)
  const isTwoPosExplicit =
    /2[\s-]*(posisi|pos|position|output|arah|out)\b/i.test(combined) ||
    /(auto\s*[/-]\s*man|man\s*[/-]\s*auto|manual\s*[/-]\s*auto)/i.test(
      combined
    ) ||
    /\b(1no\s*\+\s*1nc|1no\s*1nc|2no\b)/i.test(combined) ||
    /\b(yw1s-2e11|yw1s-2e20|yw1k-2ae11|asw211|asw220|ar22pr-211|ar22jr-2a\s*11|xb2-b[dj]25|s2sr-s7r2)\b/i.test(
      combined
    );

  if (isThreePos) {
    const contactSpec = /2no\s*\+?\s*2nc/i.test(combined)
      ? "2NO + 2NC"
      : /1no\s*\+?\s*1nc/i.test(combined)
        ? "1NO + 1NC"
        : "2NO";
    return {
      variant: "3_POSISI",
      shortBadge: isKeySwitch ? "KEY 3 POSISI (1-OFF-2)" : "3 POSISI (1-OFF-2)",
      detailLabel:
        "3 Posisi Kerja • Kiri ← OFF → Kanan (2 Output + Tengah OFF)",
      contactSpec,
      angleMarks: "I ← 0 → II",
      isKeySwitch,
      isIlluminated,
      perluKonfirmasiPosisi: false,
    };
  }

  if (isOnePosExplicit && !isTwoPosExplicit) {
    return {
      variant: "1_POSISI",
      shortBadge: isKeySwitch
        ? "KEY 1 POSISI (ON-OFF)"
        : "1 POSISI (ON-OFF • 1 Output)",
      detailLabel:
        "1 Posisi Kerja • OFF → ON (1 Output / 1NO — 2 Langkah Putar 90°)",
      contactSpec: "1NO",
      angleMarks: "O → I",
      isKeySwitch,
      isIlluminated,
      perluKonfirmasiPosisi: false,
    };
  }

  const contactSpec = /2no\s*\+?\s*2nc/i.test(combined)
    ? "2NO + 2NC"
    : /2no/i.test(combined)
      ? "2NO"
      : "1NO + 1NC";

  return {
    variant: "2_POSISI",
    shortBadge: isKeySwitch
      ? "KEY 2 POSISI (2 Output)"
      : "2 POSISI (2 Output • Auto/Man)",
    detailLabel:
      "2 Posisi Kerja • Kiri ↔ Kanan (2 Output Aktif: Mode 1 / Mode 2)",
    contactSpec,
    angleMarks: "I ↔ II",
    isKeySwitch,
    isIlluminated,
    perluKonfirmasiPosisi: !isTwoPosExplicit,
  };
}

/**
 * Memperbarui field PR baris Selector Switch agar eksplisit mencantumkan 1 Posisi / 2 Posisi / 3 Posisi
 * baik pada Part Name, Catatan/Spec, maupun penyesuaian kode model standar jika dikenali.
 */
export function applySelectorPositionToFields(
  fields: { partType: string; partName: string; catatanPr: string },
  target: SelectorPositionVariant
): { partType: string; partName: string; catatanPr: string } {
  let nextType = fields.partType.trim();
  const baseName = fields.partName.trim();
  const baseNote = fields.catatanPr.trim();

  // Sesuaikan suffix kode model standar (IDEC YW1S/YW1K, FORT ASW, Autonics S2SR, Fuji AR22)
  if (/yw1s-/i.test(nextType)) {
    nextType =
      target === "1_POSISI"
        ? nextType.replace(/yw1s-(2e\d+|3e\d+)/i, "YW1S-2E10")
        : target === "2_POSISI"
          ? nextType.replace(/yw1s-(2e\d+|3e\d+)/i, "YW1S-2E11")
          : nextType.replace(/yw1s-(2e\d+|3e\d+)/i, "YW1S-3E20");
  } else if (/yw1k-/i.test(nextType)) {
    nextType =
      target === "1_POSISI"
        ? nextType.replace(/yw1k-(2ae\d+|3ae\d+)/i, "YW1K-2AE10")
        : target === "2_POSISI"
          ? nextType.replace(/yw1k-(2ae\d+|3ae\d+)/i, "YW1K-2AE11")
          : nextType.replace(/yw1k-(2ae\d+|3ae\d+)/i, "YW1K-3AE20");
  } else if (/\basw\d+/i.test(nextType)) {
    nextType =
      target === "1_POSISI"
        ? nextType.replace(/\basw\d+/i, "ASW210")
        : target === "2_POSISI"
          ? nextType.replace(/\basw\d+/i, "ASW211")
          : nextType.replace(/\basw\d+/i, "ASW320");
  } else if (/\bs2sr-/i.test(nextType)) {
    nextType =
      target === "1_POSISI"
        ? nextType.replace(/\bs2sr-[a-z0-9]+/i, "S2SR-S1A")
        : target === "2_POSISI"
          ? nextType.replace(/\bs2sr-[a-z0-9]+/i, "S2SR-S7R2A")
          : nextType.replace(/\bs2sr-[a-z0-9]+/i, "S2SR-S3R2A");
  }

  const isKey = /key|kunci|yw1k|ar22jr/i.test(
    `${nextType} ${baseName} ${baseNote}`
  );
  const prefixName = isKey ? "Key Selector Switch" : "Selector Switch";

  const targetNameTag =
    target === "1_POSISI"
      ? `${prefixName} 1-Posisi (ON-OFF / 1NO)`
      : target === "2_POSISI"
        ? `${prefixName} 2-Posisi (2 Output / 1NO+1NC)`
        : `${prefixName} 3-Posisi (1-OFF-2 / 2NO)`;

  // Bersihkan penanda posisi lama agar tidak menumpuk
  const strippedNote = baseNote
    .replace(
      /\[?(1|2|3)[\s-]*(posisi|pos|position|output)(\s*\([^)]*\))?\]?/gi,
      ""
    )
    .replace(/\b(on[\s/-]+off|off[\s/-]+on)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s•\-–|,]+|[\s•\-–|,]+$/g, "");

  const positionSpecTag =
    target === "1_POSISI"
      ? "1 Posisi Kerja (ON-OFF • 1 Output • Kontak 1NO)"
      : target === "2_POSISI"
        ? "2 Posisi Kerja (2 Output Kiri-Kanan • Kontak 1NO+1NC)"
        : "3 Posisi Kerja (Kiri-OFF-Kanan • 2 Output • Kontak 2NO)";

  const nextNote = strippedNote
    ? `${positionSpecTag} • ${strippedNote}`
    : `Ø22mm ${positionSpecTag}`;

  return {
    partType: nextType,
    partName: targetNameTag,
    catatanPr: nextNote,
  };
}

function detectColor(text: string): PartColorVariant {
  if (/(\bgreen\b|\bhijau\b|start|run|yw1[bl]-[a-z0-9]*g\b|ar22.*g\b|e3g\b)/i.test(text)) {
    return "green";
  }
  if (/(\bred\b|\bmerah\b|stop|alarm|fault|emergency|e-stop|yw1[bl]-[a-z0-9]*r\b|e3r\b)/i.test(text)) {
    return "red";
  }
  if (/(\byellow\b|\bkuning\b|\bamber\b|standby|jog|yw1[bl]-[a-z0-9]*y\b|e3y\b)/i.test(text)) {
    return "yellow";
  }
  if (/(\bblue\b|\bbiru\b|reset|origin|yw1[bl]-[a-z0-9]*s\b)/i.test(text)) {
    return "blue";
  }
  if (/(\borange\b|\boranye\b|\bjingga\b)/i.test(text)) {
    return "orange";
  }
  if (/(\bwhite\b|\bputih\b|power|pwr|yw1[bl]-[a-z0-9]*w\b)/i.test(text)) {
    return "white";
  }
  if (/(\bblack\b|\bhitam\b|yw1[bl]-[a-z0-9]*b\b)/i.test(text)) {
    return "black";
  }
  return "slate";
}

function detectMcbPoles(text: string): 1 | 2 | 3 | 4 {
  if (/(\b4p\b|4[\s-]*pole|3p\+n)/i.test(text)) return 4;
  if (/(\b3p\b|3[\s-]*pole|3[\s-]*phase|380v|400v)/i.test(text)) return 3;
  if (/(\b2p\b|2[\s-]*pole|220v|1[\s-]*phase)/i.test(text)) return 2;
  if (/(\b1p\b|1[\s-]*pole)/i.test(text)) return 1;
  return 2;
}

function detectSensorThread(text: string): "M8" | "M12" | "M18" | "RECT" {
  if (/\bm8\b|e2e-x2|e2e-x1|pr08|prw08/i.test(text)) return "M8";
  if (/\bm12\b|e2e-x4|e2e-x5|pr12|prw12/i.test(text)) return "M12";
  if (/\bm18\b|e2e-x7|e2e-x8|pr18/i.test(text)) return "M18";
  return "RECT";
}

/**
 * Mengklasifikasikan setiap part PR menjadi archetype visual yang spesifik lengkap
 * dengan informasi teknis ringkas dan tips pengecekan agar tidak salah membeli.
 */
export function resolvePartVisualSpec(input: PartVisualInput): PartVisualSpec {
  const combined = [
    input.partType ?? "",
    input.partName ?? "",
    input.merek ?? "",
    input.spesifikasi ?? "",
    input.kategori ?? "",
  ]
    .join(" ")
    .toLowerCase();

  const color = detectColor(combined);
  const selectorInfo = detectSelectorSwitchInfo(input);

  // 1. Selector Switch & Key Switch (prioritas tinggi agar tidak salah beli)
  if (selectorInfo) {
    const tips: string[] = [
      `Pastikan konfigurasi: ${selectorInfo.detailLabel}.`,
      `Cek blok kontak: ${selectorInfo.contactSpec} (lubang mounting pintu Ø22mm).`,
      selectorInfo.variant === "1_POSISI"
        ? "Tipe 1-Posisi hanya punya 1 output aktif (saklar ON/OFF biasa, kode IDEC 2E10 / FORT ASW210)."
        : selectorInfo.variant === "2_POSISI"
          ? "Tipe 2-Posisi memindah 2 arah/output (misal Auto/Manual, kode IDEC 2E11/2E20 atau FORT ASW211)."
          : "Tipe 3-Posisi memiliki posisi tengah OFF (Kiri - OFF - Kanan, kode 3E20 / ASW320).",
    ];
    if (selectorInfo.isKeySwitch) {
      tips.push("Periksa posisi anak kunci bisa dicabut (posisi OFF saja atau semua posisi).");
    }

    return {
      archetype: selectorInfo.isKeySwitch ? "KEY_SELECTOR_SWITCH" : "SELECTOR_SWITCH",
      categoryLabel: selectorInfo.isKeySwitch ? "Key Selector Switch" : "Selector Switch Ø22",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: selectorInfo.shortBadge,
      cutoutText: "Cutout Ø22mm",
      selectorInfo,
      buyingTips: tips,
    };
  }

  // 2. Emergency Stop
  if (/e-stop|emergency|jamur|mushroom|yw1b-v|xalk|xb2-bs|xb2-es/i.test(combined)) {
    return {
      archetype: "EMERGENCY_STOP",
      categoryLabel: "Emergency Stop",
      color: "red",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "E-STOP Ø40",
      cutoutText: "Cutout Ø22mm",
      selectorInfo: null,
      buyingTips: [
        "Wajib pakai kontak NC (atau Dual NC 2NC untuk Safety Relay G9SA).",
        "Pastikan diameter kepala jamur (umumnya Ø40mm) & mekanisme Twist-to-Release + ring kuning.",
      ],
    };
  }

  // 3. Push Button (Illuminated vs Flush)
  if (/push[\s-]*button|\bpb\b|tombol|yw1l|yw1b|ar22f|xb2-b[aw]/i.test(combined)) {
    const isIlluminated =
      /illuminated|led|lampu|24v|yw1l|ar22f5|xb2-bw/i.test(combined);
    return {
      archetype: isIlluminated ? "PUSH_BUTTON_ILLUMINATED" : "PUSH_BUTTON_FLUSH",
      categoryLabel: isIlluminated ? "Push Button LED" : "Push Button",
      color: color === "slate" ? "green" : color,
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: isIlluminated ? "PB LED Ø22" : "PB FLUSH Ø22",
      cutoutText: "Cutout Ø22mm",
      selectorInfo: null,
      buyingTips: [
        isIlluminated
          ? "Cek tegangan lampu LED (24VDC vs 220VAC) dan warna lensa!"
          : "Cek jenis aksi: Momentary (spring return) atau Latching, serta warna tombol.",
        "Pastikan blok kontak sesuai kebutuhan (1NO, 1NC, atau 1NO+1NC) dan diameter Ø22mm.",
      ],
    };
  }

  // 4. Pilot Lamp & Tower Lamp & Buzzer
  if (/tower\s*lamp|signal\s*tower|patlite|lr6|pte-apz|stack\s*light/i.test(combined)) {
    return {
      archetype: "TOWER_LAMP",
      categoryLabel: "Signal Tower Lamp",
      color: "yellow",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "TOWER R-Y-G",
      cutoutText: "Base Mount",
      selectorInfo: null,
      buyingTips: [
        "Cek tegangan supply (24VDC vs 220VAC) & susunan warna stack (Merah-Kuning-Hijau).",
        "Pastikan apakah dilengkapi internal buzzer (90dB) & tipe bracket/pole mounting.",
      ],
    };
  }
  if (/buzzer|sirine|alarm\s*sound|ad16-22sm/i.test(combined)) {
    return {
      archetype: "BUZZER",
      categoryLabel: "Panel Buzzer",
      color: "red",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "BUZZER Ø22",
      cutoutText: "Cutout Ø22mm",
      selectorInfo: null,
      buyingTips: [
        "Cek tegangan kerja (24VDC atau 220VAC) dan diameter lubang panel Ø22mm.",
      ],
    };
  }
  if (/pilot\s*lamp|pilot\s*light|indicator\s*lamp|indikator\s*led|yw1p|dr22|ad16-22d/i.test(combined)) {
    return {
      archetype: "PILOT_LAMP",
      categoryLabel: "Pilot Lamp LED",
      color: color === "slate" ? "green" : color,
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "PILOT Ø22",
      cutoutText: "Cutout Ø22mm",
      selectorInfo: null,
      buyingTips: [
        "Cek tegangan LED (24VDC vs 220VAC) agar tidak langsung putus saat dipasang!",
        "Pastikan warna lensa sesuai fungsi (Hijau=Run, Kuning=Standby, Merah=Alarm, Putih=Power).",
      ],
    };
  }

  // 5. LOTO / Main Switch Disconnect
  if (/loto|lock\s*out|main\s*switch|ezarote|rotary\s*isolator|vcf1|disconnect\s*switch/i.test(combined)) {
    return {
      archetype: "MAIN_SWITCH_LOTO",
      categoryLabel: "Main Switch LOTO",
      color: "red",
      poleCount: 3,
      sensorThread: "RECT",
      badgeText: "LOTO HANDLE",
      cutoutText: "Door Interlock",
      selectorInfo: null,
      buyingTips: [
        "Pastikan panjang shaft extension & kecocokan dengan body MCCB (misal Schneider EZC100/EZAROTE).",
        "Cek kemampuan padlock (gembok safety LOTO).",
      ],
    };
  }

  // 6. Servo Drive & Servo Motor
  if (/servo\s*drive|servo\s*amp|mr-j[45]|e-dfas|sv660|driver\s*servo/i.test(combined)) {
    return {
      archetype: "SERVO_DRIVE",
      categoryLabel: "Servo Drive",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "SERVO AMP",
      cutoutText: "DIN / Plate",
      selectorInfo: null,
      buyingTips: [
        "Cocokkan kapasitas Watt (mis. 400W / 750W) dan tipe komunikasi (RS-485 vs Pulse Train) dengan Motor Servo-nya!",
        "Pastikan kabel encoder (CN2) & konektor kontrol I/O (CN1) sudah termasuk atau ikut di-PR.",
      ],
    };
  }
  if (/servo\s*motor|stepper\s*motor|motor\s*servo|hg-kr|e-mf/i.test(combined)) {
    return {
      archetype: "SERVO_MOTOR",
      categoryLabel: "Servo Motor",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "MOTOR + ENC",
      cutoutText: "Flange Mount",
      selectorInfo: null,
      buyingTips: [
        "Periksa ada tidaknya Brake (rem penahan Z-axis), diameter shaft, keyway, dan resolusi encoder.",
      ],
    };
  }

  // 7. PLC & I/O Modules
  if (/r35b|r38b|base\s*rack|r04cpu|iq-r|qy41p|qx41|qd75|q03udv|kv-8000|kv-c|kv-nc|ek-c|ec-16/i.test(combined)) {
    return {
      archetype: "PLC_MODULAR",
      categoryLabel: "PLC Modular / I/O",
      color: "blue",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "PLC MODULAR",
      cutoutText: "Base Rack Slot",
      selectorInfo: null,
      buyingTips: [
        "Cek kompatibilitas seri Base Rack & tipe output (Sink NPN vs Source PNP vs Relay) serta konektor MIL/Screw.",
      ],
    };
  }
  if (/\bplc\b|fx5u|fx3u|cp1e|cp2e|cj2m|s7-1200|kv-nano/i.test(combined)) {
    return {
      archetype: "PLC_COMPACT",
      categoryLabel: "PLC Unit",
      color: "blue",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "PLC CPU",
      cutoutText: "DIN Rail TS35",
      selectorInfo: null,
      buyingTips: [
        "Cek akhiran model: MR (Relay Out) vs MT (Transistor NPN/Sink vs PNP/Source) & Tegangan Input (AC vs 24VDC)!",
      ],
    };
  }

  // 8. HMI Touchscreen
  if (/\bhmi\b|touch\s*screen|got2000|gs2107|gs2110|nb7w|weintek|vt5|pro-face/i.test(combined)) {
    return {
      archetype: "HMI_TOUCH",
      categoryLabel: "HMI Touchscreen",
      color: "blue",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: /10|2110/i.test(combined) ? 'HMI 10"' : 'HMI 7"',
      cutoutText: /10|2110/i.test(combined) ? "Cutout 258×199" : "Cutout 191×137",
      selectorInfo: null,
      buyingTips: [
        "Pastikan ukuran layar (7\" vs 10\"), port komunikasi ke PLC (Ethernet RJ45 / RS-422 / RS-485), & supply 24VDC.",
      ],
    };
  }

  // 9. Power Supply
  if (/power\s*supply|\bpsu\b|s8vk|spb-|smps|switching\s*24v|hdr-60|ndr-120/i.test(combined)) {
    return {
      archetype: "POWER_SUPPLY",
      categoryLabel: "Power Supply 24VDC",
      color: "slate",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "24VDC PSU",
      cutoutText: "DIN Rail TS35",
      selectorInfo: null,
      buyingTips: [
        "Cek kapasitas daya (Watt / Ampere: 60W 2.5A, 120W 5A, 240W 10A) agar cukup untuk semua beban + safety margin 30%.",
      ],
    };
  }

  // 10. MCCB & MCB
  if (/mccb|ezc100|nzm|nf63|molded\s*case/i.test(combined)) {
    return {
      archetype: "MCCB",
      categoryLabel: "MCCB Main Breaker",
      color: "slate",
      poleCount: detectMcbPoles(combined) >= 3 ? detectMcbPoles(combined) : 3,
      sensorThread: "RECT",
      badgeText: "MCCB 3P",
      cutoutText: "Plate Screw Mount",
      selectorInfo: null,
      buyingTips: [
        "Pastikan rating Ampere (mis. 40A / 60A / 100A), breaking capacity (kA), dan tipe mounting sekrup.",
      ],
    };
  }
  if (/\bmcb\b|nxb-63|ik60|c60|breaker|miniature\s*circuit|dz47/i.test(combined)) {
    const poles = detectMcbPoles(combined);
    return {
      archetype: "MCB",
      categoryLabel: `MCB ${poles} Pole`,
      color: "orange",
      poleCount: poles,
      sensorThread: "RECT",
      badgeText: `MCB ${poles}P`,
      cutoutText: `${poles * 18}mm DIN Rail`,
      selectorInfo: null,
      buyingTips: [
        `Pastikan jumlah Pole (${poles}P) dan rating Ampere (A) serta kurva trip (Kurva C umum untuk kontrol & motor kecil).`,
      ],
    };
  }

  // 11. Noise Filter
  if (/noise\s*filter|emi\s*filter|rsen|rsan|tdk-lambda/i.test(combined)) {
    return {
      archetype: "NOISE_FILTER",
      categoryLabel: "Noise Filter EMI",
      color: "slate",
      poleCount: /3p|3-phase/i.test(combined) ? 3 : 2,
      sensorThread: "RECT",
      badgeText: "EMI FILTER",
      cutoutText: "Chassis / DIN",
      selectorInfo: null,
      buyingTips: [
        "Cek jumlah fasa (1-Phase 250V vs 3-Phase 440V) dan arus maksimal (A).",
      ],
    };
  }

  // 12. Safety Relay & Relay & Kontaktor
  if (/safety\s*relay|g9sa|g9se|preventa|xps/i.test(combined)) {
    return {
      archetype: "SAFETY_RELAY",
      categoryLabel: "Safety Relay Unit",
      color: "yellow",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "SAFETY RELAY",
      cutoutText: "DIN Rail TS35",
      selectorInfo: null,
      buyingTips: [
        "Perhatikan model G9SA (301/501/321) sesuai jumlah kontak NO safety, off-delay, dan reset manual vs auto.",
      ],
    };
  }
  if (/contactor|kontaktor|lc1d|sc-0|sc-e|sc-n|overload\s*relay|lr[dn]/i.test(combined)) {
    return {
      archetype: "CONTACTOR",
      categoryLabel: "Magnetic Contactor",
      color: "black",
      poleCount: 3,
      sensorThread: "RECT",
      badgeText: "KONTAKTOR",
      cutoutText: "DIN Rail TS35",
      selectorInfo: null,
      buyingTips: [
        "Wajib cek tegangan KOIL Kontaktor (24VDC vs 220VAC) dan kapasitas arus kontak AC-3!",
      ],
    };
  }
  if (/\brelay\b|my2n|my4n|g2r-|pyf08|pyfz|p2rf|socket\s*relay/i.test(combined)) {
    return {
      archetype: "RELAY_MY",
      categoryLabel: "Control Relay & Socket",
      color: "blue",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: /4n/i.test(combined) ? "RELAY MY4N" : /g2r/i.test(combined) ? "SLIM RELAY" : "RELAY MY2N",
      cutoutText: "Socket DIN Rail",
      selectorInfo: null,
      buyingTips: [
        "WAJIB pastikan Relay & Socket berpasangan (8-pin MY2N/PYF08A vs 14-pin MY4N/PYF14A vs 5-pin G2R) & koil 24VDC vs 220VAC!",
      ],
    };
  }

  // 13. Sensors (Proximity, Photoelectric, Reed Switch, Limit Switch)
  if (/reed\s*switch|auto\s*switch|d-m9|d-a93|d-z73|cs1-|cylinder\s*sensor/i.test(combined)) {
    return {
      archetype: "REED_SWITCH",
      categoryLabel: "Reed / Auto Switch Silinder",
      color: "blue",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "REED SWITCH",
      cutoutText: "Slot Silinder",
      selectorInfo: null,
      buyingTips: [
        "Cek tipe mounting groove silinder (D-M9B/P slot bulat vs D-A93 vs D-Z73 bracket) & 2-wire vs 3-wire PNP/NPN!",
      ],
    };
  }
  if (/proximity|induktif|inductive|kapasitif|capacitive|e2e-|pr12|pr08|pr18|px\d/i.test(combined)) {
    const thread = detectSensorThread(combined);
    return {
      archetype: "PROXIMITY_SENSOR",
      categoryLabel: `Proximity Sensor ${thread}`,
      color: "orange",
      poleCount: 1,
      sensorThread: thread,
      badgeText: `PROX ${thread}`,
      cutoutText: thread === "RECT" ? "Bracket" : `Lubang ${thread}`,
      selectorInfo: null,
      buyingTips: [
        `Cek ukuran ulir (${thread}), tipe output (NPN NO vs PNP NO), Shielded vs Unshielded, & jarak deteksi (mm).`,
      ],
    };
  }
  if (/photo\s*sensor|photoelectric|fiber\s*sensor|laser\s*sensor|e3z|e3x|fs-n|lr-z|lv-n|ex-11/i.test(combined)) {
    return {
      archetype: "PHOTO_SENSOR",
      categoryLabel: "Photoelectric / Laser Sensor",
      color: "red",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "OPTICAL SENSOR",
      cutoutText: "Bracket Sensor",
      selectorInfo: null,
      buyingTips: [
        "Cek metode deteksi (Through-beam, Retro-reflective + reflektor, atau Diffuse), output NPN vs PNP, & panjang kabel.",
      ],
    };
  }
  if (/limit\s*switch|micro\s*switch|wlca|z-15g|hl-5000|d4c/i.test(combined)) {
    return {
      archetype: "LIMIT_SWITCH",
      categoryLabel: "Limit Switch Mekanik",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "LIMIT SW",
      cutoutText: "2-Bolt Mount",
      selectorInfo: null,
      buyingTips: [
        "Periksa bentuk tuas aktuator (Roller Lever, Plunger, Adjustable Roller) & kontak 1NO+1NC.",
      ],
    };
  }

  // 14. Solenoid Valve & Cylinder Pneumatik
  if (/solenoid|valve|sy3\d|sy5\d|sy7\d|vq|4v210|4v310|manifold/i.test(combined)) {
    return {
      archetype: "SOLENOID_VALVE",
      categoryLabel: "Solenoid Valve Pneumatik",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "SOLENOID 5/2",
      cutoutText: "Manifold / Fitting",
      selectorInfo: null,
      buyingTips: [
        "Pastikan tegangan koil (24VDC vs 220VAC), fungsi 5/2 Single vs Double Solenoid vs 5/3 Center Exhaust/Closed, & port drat fitting!",
      ],
    };
  }
  if (/cylinder|silinder|pneumatic|cdq2|cq2|mgpm|mxq|cxsm|festo\s*dsbc/i.test(combined)) {
    return {
      archetype: "PNEUMATIC_CYLINDER",
      categoryLabel: "Pneumatic Cylinder",
      color: "slate",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "SILINDER AIR",
      cutoutText: "Mounting Bracket",
      selectorInfo: null,
      buyingTips: [
        "Cek Bore Size (Ømm), Stroke (mm), serta ketersediaan Magnet Ring (kode 'D' pada SMC CDQ2) jika memakai Reed Switch!",
      ],
    };
  }

  // 15. Ethernet Hub / Temperature Controller
  if (/hub\s*switch|ethernet\s*switch|ns-205|ns-208|ies-|switch\s*5\s*port/i.test(combined)) {
    return {
      archetype: "HUB_SWITCH",
      categoryLabel: "Industrial Ethernet Hub",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "HUB 5-PORT",
      cutoutText: "DIN Rail TS35",
      selectorInfo: null,
      buyingTips: [
        "Cek jumlah port RJ45 (5-port / 8-port), kecepatan 10/100/1000Mbps, dan input DC 12–48V.",
      ],
    };
  }
  if (/temp|temperature\s*controller|thermocontrol|e5cc|tk4s|tc4s|meter/i.test(combined)) {
    return {
      archetype: "TEMP_CONTROLLER",
      categoryLabel: "Temperature / Digital Meter",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "METER 48×48",
      cutoutText: "Cutout 45×45mm",
      selectorInfo: null,
      buyingTips: [
        "Cek tipe output kontrol (Relay vs SSR Voltage vs 4-20mA) dan tipe sensor input (Thermocouple K / PT100).",
      ],
    };
  }

  // 16. Cooling Fan, Socket Outlet, Terminal Block, Cable Duct, DIN Rail, Cable
  if (/\bfan\b|kipas|exhaust|blower|xf1232|filter\s*fan/i.test(combined)) {
    return {
      archetype: "COOLING_FAN",
      categoryLabel: "Cooling Fan Panel",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "FAN 120×120",
      cutoutText: "Cutout Ø115mm",
      selectorInfo: null,
      buyingTips: [
        "Cek tegangan kipas (220VAC vs 24VDC), ukuran frame (120×120mm), & apakah perlu tambahan louver/filter grill.",
      ],
    };
  }
  if (/stop\s*kontak|uticon|socket\s*outlet|power\s*outlet|steker/i.test(combined)) {
    return {
      archetype: "SOCKET_OUTLET",
      categoryLabel: "Stop Kontak Maintenance",
      color: "white",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "OUTLET 220V",
      cutoutText: "DIN / Plate",
      selectorInfo: null,
      buyingTips: [
        "Cek tipe mounting (DIN rail module vs tempel plat) dan rating 16A 250V.",
      ],
    };
  }
  if (/terminal\s*block|\btb\b|ptw|ptu|ptf|tbd|sak\s*2\.5|uk\s*2\.5|end\s*plate|stopper/i.test(combined)) {
    return {
      archetype: "TERMINAL_BLOCK",
      categoryLabel: "Terminal Block DIN",
      color: "slate",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "TERMINAL DIN",
      cutoutText: "DIN Rail TS35",
      selectorInfo: null,
      buyingTips: [
        "Pastikan kapasitas arus (15A/20A/30A), ukuran kabel mm², plus End Plate penutup & End Stopper (EW-35)!",
      ],
    };
  }
  if (/duct|wiring\s*duct|cable\s*duct|kabel\s*duct|trunking/i.test(combined)) {
    return {
      archetype: "CABLE_DUCT",
      categoryLabel: "Wiring Cable Duct PVC",
      color: "slate",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "CABLE DUCT",
      cutoutText: "Batang 1.7m–2m",
      selectorInfo: null,
      buyingTips: [
        "Perhatikan ukuran penampang L×T (mis. 45×45, 45×65, 65×65) dan satuan pembelian per batang / meter.",
      ],
    };
  }
  if (/din\s*rail|rel\s*omega|ts35|alumunium\s*rail/i.test(combined)) {
    return {
      archetype: "DIN_RAIL",
      categoryLabel: "DIN Rail TS35",
      color: "slate",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "DIN RAIL TS35",
      cutoutText: "Lebar 35mm",
      selectorInfo: null,
      buyingTips: [
        "Gunakan standar lebar 35mm tipe slotted (berlubang) bahan baja galvanis / aluminium tebal.",
      ],
    };
  }
  if (/gland|cable\s*gland|\bpg\d|\bm\d{2}\s*gland|skun|ferrule|cable\s*tie/i.test(combined)) {
    return {
      archetype: "CABLE_GLAND",
      categoryLabel: "Aksesoris Gland / Skun",
      color: "slate",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "AKSESORIS KABEL",
      cutoutText: "Ukuran Kabel",
      selectorInfo: null,
      buyingTips: [
        "Cocokkan diameter gland (PG7/PG9/PG11/PG13.5/PG16/PG21) dengan diameter luar kabel agar kedap air.",
      ],
    };
  }
  if (/kabel|cable|nyaf|nyyhy|liyy|awg|cat6|shielded\s*cable|spiral\s*wrapping/i.test(combined)) {
    return {
      archetype: "CABLE_WIRE",
      categoryLabel: "Kabel Panel & Wiring",
      color: color === "slate" ? "blue" : color,
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "KABEL WIRING",
      cutoutText: "Roll / Meter",
      selectorInfo: null,
      buyingTips: [
        "Cek penampang luas (0.75 / 1.5 / 2.5 mm²), jumlah inti (core), dan warna isolasi kabel standar!",
      ],
    };
  }
  if (/box\s*panel|enclosure|hinge|lock\s*door|cam\s*lock|kunci\s*panel/i.test(combined)) {
    return {
      archetype: "PANEL_ENCLOSURE",
      categoryLabel: "Box Panel Enclosure",
      color: "slate",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "BOX PANEL",
      cutoutText: "Custom W×H×D",
      selectorInfo: null,
      buyingTips: [
        "Cek dimensi dalam L×T×D (mm), ketebalan plat 1.5–2mm, dan kelengkapan gasket/kunci pintu.",
      ],
    };
  }

  return {
    archetype: "GENERIC_PART",
    categoryLabel: input.kategori?.trim() || "Komponen Otomasi",
    color: "slate",
    poleCount: 1,
    sensorThread: "RECT",
    badgeText: "KOMPONEN PR",
    cutoutText: null,
    selectorInfo: null,
    buyingTips: [
      "Periksa kembali tipe/model lengkap, merek, tegangan kerja, dan dimensi mounting sebelum membeli.",
    ],
  };
}
