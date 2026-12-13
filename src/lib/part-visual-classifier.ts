export type SelectorPositionVariant = "1_POSISI" | "2_POSISI" | "3_POSISI";

export type SwitchDeviceCategory =
  | "KEY_SWITCH"
  | "SELECTOR_SWITCH"
  | "PUSH_BUTTON"
  | "EMERGENCY_STOP";

export type SwitchActionMechanism =
  | "SPRING_RETURN"
  | "STAY_PUT"
  | "MOMENTARY"
  | "LATCHING"
  | "TURN_RELEASE"
  | "PULL_RELEASE"
  | "KEY_RELEASE"
  | "UNKNOWN";

export interface SwitchActionSpec {
  deviceCategory: SwitchDeviceCategory;
  mechanism: SwitchActionMechanism;
  isSpringOrMomentary: boolean | null;
  shortBadge: string;
  microStamp: string;
  detailLabel: string;
  contactSpec: string | null;
  keyWithdrawal: string | null;
  counterpartHint: string | null;
  decodedFromModelCode: boolean;
  hasTextConflict: boolean;
  conflictMessage: string | null;
  needsConfirmation: boolean;
}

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
  switchAction: SwitchActionSpec | null;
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

const NON_SWITCH_ACCESSORY_KEYWORDS = [
  "legend plate",
  "nameplate",
  "hnav",
  "pilot lamp",
  "pilot light",
  "indicator lamp",
  "indikator led",
  "yw1p",
  "dr22",
  "ad16",
  "ad22",
  "buzzer",
  "sirine",
  "tower lamp",
  "signal tower",
];

const SCHNEIDER_CONTACT_MAP: Record<string, string> = {
  "1": "1NO",
  "2": "1NC",
  "3": "2NO",
  "4": "2NC",
  "5": "1NO + 1NC",
  "6": "2NO + 2NC",
};

const IDEC_CONTACT_MAP: Record<string, string> = {
  "10": "1NO",
  "01": "1NC",
  "11": "1NO + 1NC",
  "20": "2NO",
  "02": "2NC",
  "22": "2NO + 2NC",
};

function extractTextContacts(text: string): string | null {
  if (/2no\s*\+?\s*2nc/i.test(text)) return "2NO + 2NC";
  if (/(1no\s*\+\s*1nc|\b1no\s+1nc\b|\b1no\/1nc\b)/i.test(text)) {
    return "1NO + 1NC";
  }
  if (/\b2no\b/i.test(text)) return "2NO";
  if (/\b2nc\b/i.test(text)) return "2NC";
  if (/\b1no\b/i.test(text)) return "1NO";
  if (/\b1nc\b/i.test(text)) return "1NC";
  return null;
}

function buildSwitchActionResult(
  partial: Omit<
    SwitchActionSpec,
    "hasTextConflict" | "conflictMessage" | "needsConfirmation"
  > & { needsConfirmation?: boolean }
): SwitchActionSpec {
  return {
    ...partial,
    hasTextConflict: false,
    conflictMessage: null,
    needsConfirmation:
      partial.needsConfirmation ?? partial.mechanism === "UNKNOWN",
  };
}

function decodeSchneiderSelectorCode(text: string): SwitchActionSpec | null {
  const m = text.match(
    /\b(xb[2457]|xa2|zb[45]|lay5|np2|la38)[\s-]?(b[djg]|a[djg]|n[dg]|e[djg])(\d)(\d)?([a-z0-9]*)/i
  );
  if (!m) return null;

  const prefixRaw = m[1].toUpperCase();
  const headRaw = m[2].toUpperCase();
  const opDigit = m[3];
  const contactDigit = m[4] ?? "";
  const rawSuffix = (m[5] ?? "").toUpperCase();
  const headLower = headRaw.toLowerCase();
  const isKey = headLower.endsWith("g");
  const deviceCategory: SwitchDeviceCategory = isKey
    ? "KEY_SWITCH"
    : "SELECTOR_SWITCH";
  const contactSpec = contactDigit
    ? SCHNEIDER_CONTACT_MAP[contactDigit] ?? null
    : null;
  const normalizedSuffix =
    rawSuffix.startsWith("C") || prefixRaw === "XB2"
      ? rawSuffix.match(/^[A-Z]*/)?.[0] ?? ""
      : "";

  const makeCounterpart = (stayDigit: string) =>
    `Butuh non-spring (Stay-Put)? Pakai ${prefixRaw}${headRaw}${stayDigit}${contactDigit}${normalizedSuffix}`;

  if (isKey) {
    switch (opDigit) {
      case "2":
        return buildSwitchActionResult({
          deviceCategory,
          mechanism: "STAY_PUT",
          isSpringOrMomentary: false,
          shortBadge: "KEY • STAY-PUT (Tidak Spring)",
          microStamp: "STAY",
          detailLabel:
            "Key Switch Stay-Put — Tuas/kunci tetap di posisi (tidak balik otomatis)",
          contactSpec,
          keyWithdrawal: "Kunci cabut: Kiri saja",
          counterpartHint: null,
          decodedFromModelCode: true,
        });
      case "4":
        return buildSwitchActionResult({
          deviceCategory,
          mechanism: "STAY_PUT",
          isSpringOrMomentary: false,
          shortBadge: "KEY • STAY-PUT (Tidak Spring)",
          microStamp: "STAY",
          detailLabel:
            "Key Switch Stay-Put — Tuas/kunci tetap di posisi (tidak balik otomatis)",
          contactSpec,
          keyWithdrawal: "Kunci cabut: Kiri & Kanan (2 sisi)",
          counterpartHint: null,
          decodedFromModelCode: true,
        });
      case "6":
        return buildSwitchActionResult({
          deviceCategory,
          mechanism: "SPRING_RETURN",
          isSpringOrMomentary: true,
          shortBadge: "KEY • SPRING RETURN (Kanan → Kiri)",
          microStamp: "SPR",
          detailLabel:
            "Key Switch Spring Return — Otomatis balik dari kanan ke kiri saat dilepas",
          contactSpec,
          keyWithdrawal: "Kunci cabut: Kiri saja",
          counterpartHint: `Butuh non-spring (Stay-Put)? Pakai ${prefixRaw}${headRaw}2${contactDigit}${normalizedSuffix} atau ${prefixRaw}${headRaw}4${contactDigit}${normalizedSuffix}`,
          decodedFromModelCode: true,
        });
      case "3":
        return buildSwitchActionResult({
          deviceCategory,
          mechanism: "STAY_PUT",
          isSpringOrMomentary: false,
          shortBadge: "KEY • STAY-PUT (Tidak Spring)",
          microStamp: "STAY",
          detailLabel:
            "Key Switch Stay-Put — Mengunci di semua posisi (tidak spring)",
          contactSpec,
          keyWithdrawal: "Kunci cabut: Tengah saja",
          counterpartHint: null,
          decodedFromModelCode: true,
        });
      case "0":
        return buildSwitchActionResult({
          deviceCategory,
          mechanism: "STAY_PUT",
          isSpringOrMomentary: false,
          shortBadge: "KEY • STAY-PUT (Tidak Spring)",
          microStamp: "STAY",
          detailLabel:
            "Key Switch Stay-Put — Mengunci di semua posisi (tidak spring)",
          contactSpec,
          keyWithdrawal: "Kunci cabut: Semua posisi",
          counterpartHint: null,
          decodedFromModelCode: true,
        });
      case "5":
      case "7":
      case "8": {
        const dirDesc =
          opDigit === "7"
            ? "Kiri → Tengah balik otomatis"
            : opDigit === "8"
              ? "Kanan → Tengah balik otomatis"
              : "Kiri & Kanan → Tengah balik otomatis";
        return buildSwitchActionResult({
          deviceCategory,
          mechanism: "SPRING_RETURN",
          isSpringOrMomentary: true,
          shortBadge: `KEY • SPRING RETURN (${opDigit === "5" ? "Ke Tengah" : dirDesc.replace(" balik otomatis", "")})`,
          microStamp: "SPR",
          detailLabel: `Key Switch Spring Return — ${dirDesc}`,
          contactSpec,
          keyWithdrawal: "Kunci cabut: Tengah saja",
          counterpartHint: makeCounterpart("3"),
          decodedFromModelCode: true,
        });
      }
      default:
        break;
    }
  }

  // Selector switch (BD / AD / BJ / AJ / ND)
  switch (opDigit) {
    case "2":
    case "3":
      return buildSwitchActionResult({
        deviceCategory: "SELECTOR_SWITCH",
        mechanism: "STAY_PUT",
        isSpringOrMomentary: false,
        shortBadge: "STAY-PUT (Tidak Spring)",
        microStamp: "STAY",
        detailLabel:
          "Selector Switch Stay-Put — Tuas tetap diam di posisi yang dipilih",
        contactSpec,
        keyWithdrawal: null,
        counterpartHint: null,
        decodedFromModelCode: true,
      });
    case "4":
      return buildSwitchActionResult({
        deviceCategory: "SELECTOR_SWITCH",
        mechanism: "SPRING_RETURN",
        isSpringOrMomentary: true,
        shortBadge: "SPRING RETURN (Kanan → Kiri)",
        microStamp: "SPR",
        detailLabel:
          "Selector Switch Spring Return — Otomatis balik dari kanan ke kiri saat dilepas",
        contactSpec,
        keyWithdrawal: null,
        counterpartHint: makeCounterpart("2"),
        decodedFromModelCode: true,
      });
    case "5":
      return buildSwitchActionResult({
        deviceCategory: "SELECTOR_SWITCH",
        mechanism: "SPRING_RETURN",
        isSpringOrMomentary: true,
        shortBadge: "SPRING RETURN (Kiri & Kanan → Tengah)",
        microStamp: "SPR",
        detailLabel:
          "Selector Switch Spring Return ke Tengah — Kedua sisi otomatis balik ke tengah saat dilepas",
        contactSpec,
        keyWithdrawal: null,
        counterpartHint: makeCounterpart("3"),
        decodedFromModelCode: true,
      });
    case "7":
    case "8": {
      const dir = opDigit === "7" ? "Kiri → Tengah" : "Kanan → Tengah";
      return buildSwitchActionResult({
        deviceCategory: "SELECTOR_SWITCH",
        mechanism: "SPRING_RETURN",
        isSpringOrMomentary: true,
        shortBadge: `SPRING RETURN (${dir})`,
        microStamp: "SPR",
        detailLabel: `Selector Switch Spring Return — Sisi ${dir.toLowerCase()} balik otomatis ke tengah`,
        contactSpec,
        keyWithdrawal: null,
        counterpartHint: makeCounterpart("3"),
        decodedFromModelCode: true,
      });
    }
    default:
      return null;
  }
}

function decodeIdecAndAswCode(text: string): SwitchActionSpec | null {
  // 1. IDEC Key Selector Switch: YW1K / YW4K / HW1K / HW4K
  const keyMatch = text.match(
    /\b(yw|hw)([14])k-(21|31|32|33|2[abc]e|3[abc]e)([a-z0-9]*)/i
  );
  if (keyMatch) {
    const seriesPrefix = `${keyMatch[1].toUpperCase()}${keyMatch[2]}K`;
    const op = keyMatch[3].toLowerCase();
    const rest = keyMatch[4] ?? "";
    const contactMatch = rest.match(/^e?(10|01|11|20|02|22)/i);
    const contactSpec = contactMatch
      ? IDEC_CONTACT_MAP[contactMatch[1]] ?? null
      : null;

    if (op === "21" || op === "31" || op === "32" || op === "33") {
      const dirMap: Record<string, { short: string; detail: string; alt: string }> = {
        "21": {
          short: "KEY • SPRING RETURN (Kanan → Kiri)",
          detail: "Key Switch Spring Return — Kanan otomatis balik ke kiri",
          alt: `${seriesPrefix}-2AE11`,
        },
        "31": {
          short: "KEY • SPRING RETURN (Kanan → Tengah)",
          detail: "Key Switch Spring Return — Kanan otomatis balik ke tengah",
          alt: `${seriesPrefix}-3AE20`,
        },
        "32": {
          short: "KEY • SPRING RETURN (Kiri → Tengah)",
          detail: "Key Switch Spring Return — Kiri otomatis balik ke tengah",
          alt: `${seriesPrefix}-3AE20`,
        },
        "33": {
          short: "KEY • SPRING RETURN (Kiri & Kanan → Tengah)",
          detail:
            "Key Switch Spring Return — Kedua sisi otomatis balik ke tengah",
          alt: `${seriesPrefix}-3AE20`,
        },
      };
      const d = dirMap[op];
      return buildSwitchActionResult({
        deviceCategory: "KEY_SWITCH",
        mechanism: "SPRING_RETURN",
        isSpringOrMomentary: true,
        shortBadge: d.short,
        microStamp: "SPR",
        detailLabel: d.detail,
        contactSpec,
        keyWithdrawal: "Kunci cabut hanya di posisi normal/tengah",
        counterpartHint: `Butuh non-spring (Stay-Put)? Pakai ${d.alt}`,
        decodedFromModelCode: true,
      });
    }

    const removalLetter = op[1];
    const isThree = op.startsWith("3");
    const removalLabel =
      removalLetter === "a"
        ? "Kunci cabut: Semua posisi"
        : removalLetter === "b"
          ? isThree
            ? "Kunci cabut: Kiri & Tengah"
            : "Kunci cabut: Kiri saja"
          : isThree
            ? "Kunci cabut: Kanan & Tengah"
            : "Kunci cabut: Kanan saja";

    return buildSwitchActionResult({
      deviceCategory: "KEY_SWITCH",
      mechanism: "STAY_PUT",
      isSpringOrMomentary: false,
      shortBadge: "KEY • STAY-PUT (Tidak Spring)",
      microStamp: "STAY",
      detailLabel:
        "Key Switch Stay-Put — Posisi kunci terkunci tetap (tidak balik otomatis)",
      contactSpec,
      keyWithdrawal: removalLabel,
      counterpartHint: null,
      decodedFromModelCode: true,
    });
  }

  // 2. IDEC Selector Switch: YW1S / YW4S / HW1S / HW4S
  const selMatch = text.match(
    /\b(yw|hw)([14])s-(21|31|32|33|[23][et])([a-z0-9]*)/i
  );
  if (selMatch) {
    const seriesPrefix = `${selMatch[1].toUpperCase()}${selMatch[2]}S`;
    const op = selMatch[3].toLowerCase();
    const rest = selMatch[4] ?? "";
    const contactMatch = rest.match(/^(10|01|11|20|02|22)/i);
    const contactSpec = contactMatch
      ? IDEC_CONTACT_MAP[contactMatch[1]] ?? null
      : null;

    if (op === "21" || op === "31" || op === "32" || op === "33") {
      const dirMap: Record<string, { short: string; detail: string; alt: string }> = {
        "21": {
          short: "SPRING RETURN (Kanan → Kiri)",
          detail: "Selector Spring Return — Kanan otomatis balik ke kiri",
          alt: `${seriesPrefix}-2E11`,
        },
        "31": {
          short: "SPRING RETURN (Kanan → Tengah)",
          detail: "Selector Spring Return — Kanan otomatis balik ke tengah",
          alt: `${seriesPrefix}-3E20`,
        },
        "32": {
          short: "SPRING RETURN (Kiri → Tengah)",
          detail: "Selector Spring Return — Kiri otomatis balik ke tengah",
          alt: `${seriesPrefix}-3E20`,
        },
        "33": {
          short: "SPRING RETURN (Kiri & Kanan → Tengah)",
          detail:
            "Selector Spring Return — Kedua sisi otomatis balik ke tengah",
          alt: `${seriesPrefix}-3E20`,
        },
      };
      const d = dirMap[op];
      return buildSwitchActionResult({
        deviceCategory: "SELECTOR_SWITCH",
        mechanism: "SPRING_RETURN",
        isSpringOrMomentary: true,
        shortBadge: d.short,
        microStamp: "SPR",
        detailLabel: d.detail,
        contactSpec,
        keyWithdrawal: null,
        counterpartHint: `Butuh non-spring (Stay-Put)? Pakai ${d.alt}`,
        decodedFromModelCode: true,
      });
    }

    return buildSwitchActionResult({
      deviceCategory: "SELECTOR_SWITCH",
      mechanism: "STAY_PUT",
      isSpringOrMomentary: false,
      shortBadge: "STAY-PUT (Tidak Spring)",
      microStamp: "STAY",
      detailLabel:
        "Selector Switch Stay-Put — Tuas tetap diam di posisi yang dipilih",
      contactSpec,
      keyWithdrawal: null,
      counterpartHint: null,
      decodedFromModelCode: true,
    });
  }

  // 3. FORT / IDEC TW ASW Series
  const aswSpringMatch = text.match(
    /\basw(?:(21)e(10|01|11|20|02|22)|3([123])(10|01|11|20|02|22))\b/i
  );
  if (aswSpringMatch) {
    const isTwo = Boolean(aswSpringMatch[1]);
    const dir = aswSpringMatch[3];
    const contactCode = aswSpringMatch[2] || aswSpringMatch[4] || "";
    const contactSpec = IDEC_CONTACT_MAP[contactCode] ?? null;
    const shortBadge = isTwo
      ? "SPRING RETURN (Kanan → Kiri)"
      : dir === "1"
        ? "SPRING RETURN (Kanan → Tengah)"
        : dir === "2"
          ? "SPRING RETURN (Kiri → Tengah)"
          : "SPRING RETURN (Kiri & Kanan → Tengah)";
    return buildSwitchActionResult({
      deviceCategory: "SELECTOR_SWITCH",
      mechanism: "SPRING_RETURN",
      isSpringOrMomentary: true,
      shortBadge,
      microStamp: "SPR",
      detailLabel:
        "Selector Switch Spring Return — Tuas otomatis kembali saat dilepas",
      contactSpec,
      keyWithdrawal: null,
      counterpartHint: isTwo
        ? "Butuh non-spring (Stay-Put)? Pakai ASW210 / ASW211"
        : "Butuh non-spring (Stay-Put)? Pakai ASW320",
      decodedFromModelCode: true,
    });
  }

  const aswStayMatch = text.match(/\basw([23])(k)?(10|01|11|20|02|22)\b/i);
  if (aswStayMatch) {
    const isKey = Boolean(aswStayMatch[2]);
    const contactSpec = IDEC_CONTACT_MAP[aswStayMatch[3]] ?? null;
    return buildSwitchActionResult({
      deviceCategory: isKey ? "KEY_SWITCH" : "SELECTOR_SWITCH",
      mechanism: "STAY_PUT",
      isSpringOrMomentary: false,
      shortBadge: isKey
        ? "KEY • STAY-PUT (Tidak Spring)"
        : "STAY-PUT (Tidak Spring)",
      microStamp: "STAY",
      detailLabel: isKey
        ? "Key Switch Stay-Put — Posisi tetap (tidak spring)"
        : "Selector Switch Stay-Put — Tuas tetap di posisi (tidak spring)",
      contactSpec,
      keyWithdrawal: isKey ? "Periksa posisi cabut kunci pada kode sub-varian" : null,
      counterpartHint: null,
      decodedFromModelCode: true,
    });
  }

  return null;
}

function decodeManufacturerModelAction(text: string): SwitchActionSpec | null {
  if (!text.trim()) return null;

  // 1. Schneider / Chint / Fort Selector & Key Switches
  const schneider = decodeSchneiderSelectorCode(text);
  if (schneider) return schneider;

  // 2. IDEC YW/HW & FORT ASW Selector & Key Switches
  const idec = decodeIdecAndAswCode(text);
  if (idec) return idec;

  // 3. Fuji Electric AR22 / AR30 Selector & Key Switches
  const fuji = text.match(
    /\bar(22|30)(pr|pcr|jr|wr)[\s-]?([012367])([abc])?\s*(10|01|11|20|02|22)?/i
  );
  if (fuji) {
    const size = fuji[1];
    const head = fuji[2].toLowerCase();
    const opDigit = fuji[3];
    const keyLetter = (fuji[4] ?? "").toLowerCase();
    const contactSpec = fuji[5] ? IDEC_CONTACT_MAP[fuji[5]] ?? null : null;
    const isKey = head === "jr";
    const deviceCategory: SwitchDeviceCategory = isKey
      ? "KEY_SWITCH"
      : "SELECTOR_SWITCH";

    let keyWithdrawal: string | null = null;
    if (isKey) {
      if (keyLetter === "a") {
        keyWithdrawal =
          opDigit === "2"
            ? "Kunci cabut: Kiri (Kode A)"
            : "Kunci cabut: Kode A";
      } else if (keyLetter === "b") {
        keyWithdrawal = "Kunci cabut: Kiri & Kanan / Semua (Kode B)";
      } else if (keyLetter === "c") {
        keyWithdrawal =
          opDigit === "3" || opDigit === "1" || opDigit === "6" || opDigit === "7"
            ? "Kunci cabut: Tengah (Kode C)"
            : "Kunci cabut: Kode C";
      }
    }

    if (opDigit === "2" || opDigit === "3") {
      return buildSwitchActionResult({
        deviceCategory,
        mechanism: "STAY_PUT",
        isSpringOrMomentary: false,
        shortBadge: isKey
          ? "KEY • STAY-PUT (Tidak Spring)"
          : "STAY-PUT (Tidak Spring)",
        microStamp: "STAY",
        detailLabel: isKey
          ? "Key Switch Stay-Put (Manual) — Posisi tetap, tidak balik otomatis"
          : "Selector Switch Stay-Put (Manual) — Posisi tetap, tidak spring",
        contactSpec,
        keyWithdrawal,
        counterpartHint: null,
        decodedFromModelCode: true,
      });
    }

    const dirLabel =
      opDigit === "0"
        ? "Kanan → Kiri"
        : opDigit === "1"
          ? "Kiri & Kanan → Tengah"
          : opDigit === "6"
            ? "Kiri → Tengah"
            : "Kanan → Tengah";
    const stayAltOp = opDigit === "0" ? "2" : "3";
    return buildSwitchActionResult({
      deviceCategory,
      mechanism: "SPRING_RETURN",
      isSpringOrMomentary: true,
      shortBadge: isKey
        ? `KEY • SPRING RETURN (${dirLabel})`
        : `SPRING RETURN (${dirLabel})`,
      microStamp: "SPR",
      detailLabel: `Spring Return Fuji Electric — Tuas otomatis balik (${dirLabel.toLowerCase()})`,
      contactSpec,
      keyWithdrawal,
      counterpartHint: `Butuh non-spring (Stay-Put)? Pakai AR${size}${head.toUpperCase()}-${stayAltOp}${keyLetter.toUpperCase()}${fuji[5] ?? ""}`,
      decodedFromModelCode: true,
    });
  }

  // 4. Omron A22NS / A22NK Selector & Key Switches
  const omronSel = text.match(/\ba22n([sk])[\s-]?([23])[bmr]([mlrb])(?=-|\s|$)/i);
  if (omronSel) {
    const isKey = omronSel[1].toLowerCase() === "k";
    const resetCode = omronSel[3].toLowerCase();
    const deviceCategory: SwitchDeviceCategory = isKey
      ? "KEY_SWITCH"
      : "SELECTOR_SWITCH";

    if (resetCode === "m") {
      return buildSwitchActionResult({
        deviceCategory,
        mechanism: "STAY_PUT",
        isSpringOrMomentary: false,
        shortBadge: isKey
          ? "KEY • STAY-PUT (Tidak Spring)"
          : "STAY-PUT (Tidak Spring)",
        microStamp: "STAY",
        detailLabel:
          "Omron Manual/Maintained — Tuas tetap diam di posisi yang dipilih",
        contactSpec: null,
        keyWithdrawal: isKey ? "Cek suffix huruf cabut kunci Omron (A/B/C)" : null,
        counterpartHint: null,
        decodedFromModelCode: true,
      });
    }

    const dir =
      resetCode === "l"
        ? "Kanan → Kiri/Tengah"
        : resetCode === "r"
          ? "Kiri → Kanan/Tengah"
          : "Kiri & Kanan → Tengah";
    return buildSwitchActionResult({
      deviceCategory,
      mechanism: "SPRING_RETURN",
      isSpringOrMomentary: true,
      shortBadge: isKey
        ? `KEY • SPRING RETURN (${dir})`
        : `SPRING RETURN (${dir})`,
      microStamp: "SPR",
      detailLabel: `Omron Automatic Reset (${dir}) — Balik otomatis saat dilepas`,
      contactSpec: null,
      keyWithdrawal: isKey ? "Cek suffix huruf cabut kunci Omron" : null,
      counterpartHint: `Butuh non-spring (Stay-Put)? Gunakan kode reset M (A22N${omronSel[1].toUpperCase()}-${omronSel[2]}BM...)`,
      decodedFromModelCode: true,
    });
  }

  // 5. Autonics S2SR Selector Switch
  const autonicsSel = text.match(/\bs2sr[\s-]?(s1|s3|s5|s7|sa|sc)([a-z0-9]*)/i);
  if (autonicsSel) {
    const op = autonicsSel[1].toLowerCase();
    const rest = autonicsSel[2] ?? "";
    const contactSpec = /2a/i.test(rest)
      ? "2NO"
      : /2b/i.test(rest)
        ? "2NC"
        : /ab/i.test(rest)
          ? "1NO + 1NC"
          : /(1a|a(?:m)?$)/i.test(rest)
            ? "1NO"
            : /(1b|b(?:m)?$)/i.test(rest)
              ? "1NC"
              : null;

    if (op === "s3" || op === "s7") {
      return buildSwitchActionResult({
        deviceCategory: "SELECTOR_SWITCH",
        mechanism: "STAY_PUT",
        isSpringOrMomentary: false,
        shortBadge: "STAY-PUT (Tidak Spring)",
        microStamp: "STAY",
        detailLabel:
          "Autonics S2SR Maintained — Posisi tetap diam (tidak spring return)",
        contactSpec,
        keyWithdrawal: null,
        counterpartHint: null,
        decodedFromModelCode: true,
      });
    }

    const dir =
      op === "s1"
        ? "Balik otomatis"
        : op === "s5"
          ? "Kiri & Kanan → Tengah"
          : op === "sa"
            ? "Kanan → Tengah"
            : "Kiri → Tengah";
    return buildSwitchActionResult({
      deviceCategory: "SELECTOR_SWITCH",
      mechanism: "SPRING_RETURN",
      isSpringOrMomentary: true,
      shortBadge: `SPRING RETURN (${dir})`,
      microStamp: "SPR",
      detailLabel: `Autonics S2SR Spring Return — Tuas otomatis kembali (${dir.toLowerCase()})`,
      contactSpec,
      keyWithdrawal: null,
      counterpartHint:
        op === "s1"
          ? "Butuh non-spring (Stay-Put)? Pakai S2SR-S3..."
          : "Butuh non-spring (Stay-Put)? Pakai S2SR-S7...",
      decodedFromModelCode: true,
    });
  }

  // 6. Emergency Stop model codes
  if (
    /\b(xb[2457]|xa2|zb[45]|lay5|np2)[\s-]?[bane]([st])(\d*)/i.test(text) ||
    /\b(yw[14]b-v|xn4e|avw4|s2er|ar22v|a22e|xalk)/i.test(text)
  ) {
    const isKeyRel =
      /\b(xb[2457]|xa2|zb[45])[\s-]?[bane]s9/i.test(text) ||
      /key[\s-]*(release|reset)/i.test(text);
    const isPullRel = /\b(xb[2457]|xa2|zb[45])[\s-]?[bane]t/i.test(text);
    const mechanism: SwitchActionMechanism = isKeyRel
      ? "KEY_RELEASE"
      : isPullRel
        ? "PULL_RELEASE"
        : "TURN_RELEASE";
    const shortBadge =
      mechanism === "KEY_RELEASE"
        ? "LATCHING • Kunci Reset"
        : mechanism === "PULL_RELEASE"
          ? "LATCHING • Tarik Reset"
          : "LATCHING • Putar Reset";

    return buildSwitchActionResult({
      deviceCategory: "EMERGENCY_STOP",
      mechanism,
      isSpringOrMomentary: false,
      shortBadge,
      microStamp: "LOCK",
      detailLabel:
        mechanism === "KEY_RELEASE"
          ? "Emergency Stop mengunci saat ditekan — reset pakai anak kunci"
          : mechanism === "PULL_RELEASE"
            ? "Emergency Stop mengunci saat ditekan — reset dengan ditarik"
            : "Emergency Stop mengunci saat ditekan — reset dengan diputar",
      contactSpec: extractTextContacts(text),
      keyWithdrawal: null,
      counterpartHint: null,
      decodedFromModelCode: true,
    });
  }

  // 7. Push Button Latching vs Momentary model codes
  if (
    /\b(yw|hw)[14][bl]-a/i.test(text) ||
    /\bar(22|30)[femg]5/i.test(text) ||
    /\babw2\d/i.test(text) ||
    /\b(xb[245]|zb[45])[\s-]?[ab]h\d/i.test(text) ||
    /\bla38-\d+[a-z]*zs/i.test(text) ||
    /\ba22n[nl]-[^-\s]*a(?=-|\s|$)/i.test(text)
  ) {
    return buildSwitchActionResult({
      deviceCategory: "PUSH_BUTTON",
      mechanism: "LATCHING",
      isSpringOrMomentary: false,
      shortBadge: "LATCHING (Tekan Mengunci)",
      microStamp: "LOCK",
      detailLabel:
        "Push Button Latching / Alternate — Sekali tekan mengunci, tekan lagi baru lepas",
      contactSpec: extractTextContacts(text),
      keyWithdrawal: null,
      counterpartHint: "Butuh tombol tekan-balik (Momentary)? Gunakan tipe Momentary",
      decodedFromModelCode: true,
    });
  }

  if (
    /\b(yw|hw)[14][bl]-m/i.test(text) ||
    /\bar(22|30)[femg]0/i.test(text) ||
    /\babw1\d/i.test(text) ||
    /\b(xb[2457]|xa2|zb[45]|lay5|np2)[\s-]?[bane][alwp]\d/i.test(text) ||
    /\bs2pr/i.test(text) ||
    /\bsdl16/i.test(text) ||
    /\botbvn/i.test(text) ||
    /\ba22n[nl]-[^-\s]*m(?=-|\s|$)/i.test(text) ||
    /\bla38-\d+[a-z]*dn/i.test(text)
  ) {
    return buildSwitchActionResult({
      deviceCategory: "PUSH_BUTTON",
      mechanism: "MOMENTARY",
      isSpringOrMomentary: true,
      shortBadge: "MOMENTARY (Tekan-Balik)",
      microStamp: "MOM",
      detailLabel:
        "Push Button Momentary — Aktif selama ditekan, otomatis balik saat dilepas",
      contactSpec: extractTextContacts(text),
      keyWithdrawal: null,
      counterpartHint: null,
      decodedFromModelCode: true,
    });
  }

  return null;
}

/**
 * Mendeteksi mekanisme aksi switch & pushbutton (Spring Return vs Stay-Put,
 * Momentary vs Latching, tipe reset E-Stop, posisi cabut anak kunci, & konflik deskripsi)
 * langsung dari kode model pabrikan atau deskripsi PR agar tidak pernah salah beli.
 */
export function detectSwitchActionSpec(
  input: PartVisualInput
): SwitchActionSpec | null {
  const codeText = (input.partType ?? "").trim();
  const metaText = [
    input.partName ?? "",
    input.merek ?? "",
    input.spesifikasi ?? "",
    input.kategori ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  const combined = `${codeText} ${metaText}`.trim();

  if (!combined) return null;

  const combinedLower = combined.toLowerCase();
  for (const excluded of EXCLUDED_SWITCH_KEYWORDS) {
    if (combinedLower.includes(excluded)) return null;
  }
  for (const accessory of NON_SWITCH_ACCESSORY_KEYWORDS) {
    if (combinedLower.includes(accessory)) return null;
  }

  // Priority 1: Decode dari kode model pabrikan (utamakan partType agar tidak tertipu partName salah)
  const decodedFromCode = decodeManufacturerModelAction(codeText);
  const decoded =
    decodedFromCode ?? decodeManufacturerModelAction(combined);

  if (decoded) {
    // Fallback contact spec dari deskripsi hanya jika kode model tidak menyertakan jumlah kontak
    const resolvedContacts =
      decoded.contactSpec ?? extractTextContacts(combined);

    // Priority 3: Deteksi kontradiksi antara kode model vs teks deskripsi
    let hasTextConflict = false;
    let conflictMessage: string | null = null;

    if (
      decoded.deviceCategory === "SELECTOR_SWITCH" ||
      decoded.deviceCategory === "KEY_SWITCH"
    ) {
      const metaSpring =
        /spring(\s*return)?|auto[\s-]*reset|self[\s-]*reset|balik\s*otomatis|\bmomentary\b/i.test(
          metaText
        );
      const metaStay =
        /stay[\s-]*put|maintained|non[\s-]*spring|tidak\s*spring|tanpa\s*spring|latching/i.test(
          metaText
        );
      if (decoded.mechanism === "SPRING_RETURN" && metaStay && !metaSpring) {
        hasTextConflict = true;
        conflictMessage =
          "Perhatian: Kode model adalah SPRING RETURN (balik otomatis), tetapi deskripsi tertulis Stay-Put/Maintained!";
      } else if (
        decoded.mechanism === "STAY_PUT" &&
        metaSpring &&
        !metaStay
      ) {
        hasTextConflict = true;
        conflictMessage =
          "Perhatian: Kode model adalah STAY-PUT (tidak spring), tetapi deskripsi tertulis Spring Return!";
      }
    } else if (decoded.deviceCategory === "PUSH_BUTTON") {
      const metaMomentary = /momentary|tekan[\s-]*balik|spring(\s*return)?/i.test(
        metaText
      );
      const metaLatching =
        /latching|alternate|push[\s-]*lock|push[\s-]*push|mengunci/i.test(
          metaText
        );
      if (decoded.mechanism === "MOMENTARY" && metaLatching && !metaMomentary) {
        hasTextConflict = true;
        conflictMessage =
          "Perhatian: Kode model adalah MOMENTARY (tekan-balik), tetapi deskripsi tertulis Latching/Alternate!";
      } else if (
        decoded.mechanism === "LATCHING" &&
        metaMomentary &&
        !metaLatching
      ) {
        hasTextConflict = true;
        conflictMessage =
          "Perhatian: Kode model adalah LATCHING (mengunci), tetapi deskripsi tertulis Momentary!";
      }
    }

    return {
      ...decoded,
      contactSpec: resolvedContacts,
      hasTextConflict,
      conflictMessage,
      needsConfirmation: decoded.needsConfirmation || hasTextConflict,
    };
  }

  // Priority 2: Fallback kata kunci teks untuk item generik tanpa kode model spesifik
  const isEmergency =
    /e-stop|emergency\s*stop|tombol\s*emergency|jamur|mushroom/i.test(
      combined
    );
  if (isEmergency) {
    const isKeyRel = /key[\s-]*(release|reset)|\bkunci\b/i.test(combined);
    const isPullRel = /push[\s-]*pull|pull[\s-]*(reset|release)|\btarik\b/i.test(
      combined
    );
    const mechanism: SwitchActionMechanism = isKeyRel
      ? "KEY_RELEASE"
      : isPullRel
        ? "PULL_RELEASE"
        : "TURN_RELEASE";
    return buildSwitchActionResult({
      deviceCategory: "EMERGENCY_STOP",
      mechanism,
      isSpringOrMomentary: false,
      shortBadge:
        mechanism === "KEY_RELEASE"
          ? "LATCHING • Kunci Reset"
          : mechanism === "PULL_RELEASE"
            ? "LATCHING • Tarik Reset"
            : "LATCHING • Putar Reset",
      microStamp: "LOCK",
      detailLabel:
        mechanism === "KEY_RELEASE"
          ? "Emergency Stop mengunci saat ditekan — reset pakai anak kunci"
          : mechanism === "PULL_RELEASE"
            ? "Emergency Stop mengunci saat ditekan — reset dengan ditarik"
            : "Emergency Stop mengunci saat ditekan — reset dengan diputar",
      contactSpec: extractTextContacts(combined),
      keyWithdrawal: null,
      counterpartHint: null,
      decodedFromModelCode: false,
    });
  }

  const isKeySwitch =
    /key\s*switch|key\s*selector|saklar\s*kunci|\b(yw[14]k|hw[14]k|ar22jr|asw[23]k|s2kr)\b/i.test(
      combined
    );
  const isSelectorSwitch =
    isKeySwitch ||
    /selector|selektor|saklar\s*putar|\bss\s+(power|auto|man|mode|1\s*pos|2\s*pos|3\s*pos)/i.test(
      combined
    );

  if (isSelectorSwitch) {
    const deviceCategory: SwitchDeviceCategory = isKeySwitch
      ? "KEY_SWITCH"
      : "SELECTOR_SWITCH";
    const claimsSpring =
      /spring(\s*return)?|auto[\s-]*reset|self[\s-]*reset|balik\s*otomatis|\bmomentary\b/i.test(
        combined
      );
    const claimsStayPut =
      /stay[\s-]*put|maintained|non[\s-]*spring|tidak\s*spring|tanpa\s*spring|latching|tetap/i.test(
        combined
      );
    const contactSpec = extractTextContacts(combined);
    const keyWithdrawal = isKeySwitch
      ? /cabut\s*semua|all\s*pos/i.test(combined)
        ? "Kunci cabut: Semua posisi"
        : /cabut\s*tengah|center/i.test(combined)
          ? "Kunci cabut: Tengah"
          : /cabut\s*kiri|left/i.test(combined)
            ? "Kunci cabut: Kiri"
            : null
      : null;

    if (claimsSpring && !claimsStayPut) {
      return buildSwitchActionResult({
        deviceCategory,
        mechanism: "SPRING_RETURN",
        isSpringOrMomentary: true,
        shortBadge: isKeySwitch ? "KEY • SPRING RETURN" : "SPRING RETURN",
        microStamp: "SPR",
        detailLabel:
          "Tipe Spring Return — Tuas otomatis balik saat dilepas",
        contactSpec,
        keyWithdrawal,
        counterpartHint: null,
        decodedFromModelCode: false,
      });
    }

    if (claimsStayPut && !claimsSpring) {
      return buildSwitchActionResult({
        deviceCategory,
        mechanism: "STAY_PUT",
        isSpringOrMomentary: false,
        shortBadge: isKeySwitch
          ? "KEY • STAY-PUT (Tidak Spring)"
          : "STAY-PUT (Tidak Spring)",
        microStamp: "STAY",
        detailLabel:
          "Tipe Stay-Put — Posisi tetap diam (tidak spring return)",
        contactSpec,
        keyWithdrawal,
        counterpartHint: null,
        decodedFromModelCode: false,
      });
    }

    return buildSwitchActionResult({
      deviceCategory,
      mechanism: "UNKNOWN",
      isSpringOrMomentary: null,
      shortBadge: isKeySwitch
        ? "KEY SWITCH — CEK: Spring atau Stay-Put?"
        : "CEK: Spring atau Stay-Put?",
      microStamp: "CEK?",
      detailLabel:
        "Kode belum menjelaskan apakah tipe Spring Return (balik otomatis) atau Stay-Put (tetap)!",
      contactSpec,
      keyWithdrawal,
      counterpartHint:
        "Tulis di catatan PR sebelum checkout: pilih STAY-PUT (non-spring) atau SPRING RETURN!",
      decodedFromModelCode: false,
      needsConfirmation: true,
    });
  }

  const isPushButton =
    /push[\s-]*button|button\s*with\s*lamp|\bpb\b|tombol/i.test(combined);
  if (isPushButton) {
    const claimsLatching =
      /latching|alternate|self[\s-]*lock|push[\s-]*lock|push[\s-]*push|maintained|stay[\s-]*put|mengunci/i.test(
        combined
      );
    const claimsMomentary =
      /momentary|spring(\s*return)?|self[\s-]*reset|tekan[\s-]*balik|touch\s*button/i.test(
        combined
      );
    const contactSpec = extractTextContacts(combined);

    if (claimsLatching && !claimsMomentary) {
      return buildSwitchActionResult({
        deviceCategory: "PUSH_BUTTON",
        mechanism: "LATCHING",
        isSpringOrMomentary: false,
        shortBadge: "LATCHING (Tekan Mengunci)",
        microStamp: "LOCK",
        detailLabel:
          "Push Button Latching — Sekali tekan mengunci, tekan lagi untuk melepas",
        contactSpec,
        keyWithdrawal: null,
        counterpartHint: null,
        decodedFromModelCode: false,
      });
    }

    if (claimsMomentary && !claimsLatching) {
      return buildSwitchActionResult({
        deviceCategory: "PUSH_BUTTON",
        mechanism: "MOMENTARY",
        isSpringOrMomentary: true,
        shortBadge: "MOMENTARY (Tekan-Balik)",
        microStamp: "MOM",
        detailLabel:
          "Push Button Momentary — Otomatis kembali saat jari dilepas",
        contactSpec,
        keyWithdrawal: null,
        counterpartHint: null,
        decodedFromModelCode: false,
      });
    }

    return buildSwitchActionResult({
      deviceCategory: "PUSH_BUTTON",
      mechanism: "UNKNOWN",
      isSpringOrMomentary: null,
      shortBadge: "CEK: Momentary atau Latching?",
      microStamp: "CEK?",
      detailLabel:
        "Belum tercantum apakah tombol ini Momentary (tekan-balik) atau Latching (mengunci)!",
      contactSpec,
      keyWithdrawal: null,
      counterpartHint:
        "Pastikan di deskripsi PR apakah butuh MOMENTARY atau LATCHING sebelum membeli!",
      decodedFromModelCode: false,
      needsConfirmation: true,
    });
  }

  return null;
}

/**
 * Mendeteksi varian posisi & label untuk visualisasi Layout Panel 2D/3D.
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
    /\b(yw1s|yw1k|yw4s|yw4k|asw[23]\d*|ar22pr|ar22pcr|ar22jr|s2sr|s2kr|a22ns|a22nk)\b/i.test(
      combined
    ) ||
    /\b(xb[2457]|xa2|zb[45]|lay5|np2|la38)[\s-]?(b[djg]|a[djg]|n[dg])/i.test(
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
    /\b(yw1k|yw4k|ar22jr|asw2k|asw3k|s2kr|a22nk)\b/i.test(combined) ||
    /\b(xb[2457]|xa2|zb[45]|lay5|np2)[\s-]?(bg|ag|ng)/i.test(combined);

  const isIlluminated =
    combined.includes("illuminated") ||
    combined.includes("led") ||
    combined.includes("lampu");

  const codeThreePos =
    /\b(yw1s-3|yw1k-3|asw3\d*|ar22pcr-3|ar22jr-3|s2sr-s3|s2sr-s5|s2sr-s7|s2sr-sa|s2sr-sc)\b/i.test(
      combined
    ) ||
    /\b(xb[2457]|xa2|zb[45]|lay5|np2|la38)[\s-]?(b[djg]|a[djg]|n[dg])[03578]/i.test(
      combined
    );
  const codeTwoPos =
    /\b(yw1s-2e11|yw1s-2e20|yw1s-21|yw1k-2ae11|yw1k-2be11|yw1k-21|asw211|asw220|ar22pr-211|ar22jr-2a\s*11|s2sr-s7r2)\b/i.test(
      combined
    ) ||
    /\b(xb[2457]|xa2|zb[45]|lay5|np2|la38)[\s-]?(b[djg]|a[djg]|n[dg])[246](?!1\b)/i.test(
      combined
    );
  const codeOnePos =
    /\b(yw1s-2e10|yw1k-2ae10|asw210|ar22pr-210|ar22jr-2a10|s2sr-s1)\b/i.test(
      combined
    ) ||
    /\b(xb[2457]|xa2|zb[45]|lay5|np2|la38)[\s-]?(b[djg]|a[djg]|n[dg])21/i.test(
      combined
    );

  // 1. Cek 3 Posisi (hanya jika tidak ada kode 2-pos / 1-pos eksplisit yang bertentangan)
  const isThreePos =
    codeThreePos ||
    (!codeTwoPos &&
      !codeOnePos &&
      (/3[\s-]*(posisi|pos|position|step|arah)/i.test(combined) ||
        /(1\s*-\s*off\s*-\s*2|man\s*-\s*off\s*-\s*auto|kiri\s*-\s*off\s*-\s*kanan)/i.test(
          combined
        )));

  // 2. Cek 1 Posisi Kerja / ON-OFF / 1 Output (1NO)
  const isOnePosExplicit =
    codeOnePos ||
    (!codeTwoPos &&
      (/1[\s-]*(posisi|pos|position|output|arah|out)\b/i.test(combined) ||
        /\b(on[\s/-]+off|off[\s/-]+on)\b/i.test(combined) ||
        (/\b1no\b/i.test(combined) &&
          !/1no\s*\+\s*1nc|1no\s*1nc|2no|2[\s-]*(posisi|pos|position|output|arah)/i.test(
            combined
          ))));

  // 3. Cek 2 Posisi / 2 Output / Auto-Manual (1NO+1NC atau 2NO)
  const isTwoPosExplicit =
    codeTwoPos ||
    /2[\s-]*(posisi|pos|position|output|arah|out)\b/i.test(combined) ||
    /(auto\s*[/-]\s*man|man\s*[/-]\s*auto|manual\s*[/-]\s*auto)/i.test(
      combined
    ) ||
    /\b(1no\s*\+\s*1nc|1no\s*1nc|2no\b)/i.test(combined);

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

type BasePartVisualSpec = Omit<PartVisualSpec, "switchAction">;

/**
 * Mengklasifikasikan setiap part PR menjadi archetype visual yang spesifik lengkap
 * dengan informasi mekanisme aksi (Spring Return vs Stay-Put / Momentary vs Latching)
 * serta checklist teknis agar tidak pernah salah membeli.
 */
export function resolvePartVisualSpec(input: PartVisualInput): PartVisualSpec {
  const switchAction = detectSwitchActionSpec(input);
  const baseSpec = resolveBasePartVisualSpec(input, switchAction);
  return {
    ...baseSpec,
    switchAction,
  };
}

function resolveBasePartVisualSpec(
  input: PartVisualInput,
  switchAction: SwitchActionSpec | null
): BasePartVisualSpec {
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
  if (
    switchAction?.deviceCategory === "KEY_SWITCH" ||
    switchAction?.deviceCategory === "SELECTOR_SWITCH" ||
    selectorInfo
  ) {
    const isKey =
      switchAction?.deviceCategory === "KEY_SWITCH" ||
      Boolean(selectorInfo?.isKeySwitch);
    const tips: string[] = [];

    if (switchAction) {
      tips.push(switchAction.detailLabel);
      tips.push(
        switchAction.contactSpec
          ? `Blok kontak: ${switchAction.contactSpec} (lubang mounting Ø22mm).`
          : "Periksa kebutuhan kontak (1NO, 2NO, atau 1NO+1NC) & lubang mounting Ø22mm."
      );
      if (isKey) {
        tips.push(
          switchAction.keyWithdrawal
            ? `${switchAction.keyWithdrawal}.`
            : "Periksa di posisi mana anak kunci dapat dicabut (kiri, tengah, atau semua posisi)."
        );
      }
      if (switchAction.counterpartHint) {
        tips.push(`${switchAction.counterpartHint}.`);
      } else {
        tips.push(
          "Pastikan mekanisme tuas (Spring Return balik otomatis vs Stay-Put tetap mengunci) sesuai fungsi rangkaian."
        );
      }
      if (switchAction.hasTextConflict && switchAction.conflictMessage) {
        tips.push(switchAction.conflictMessage);
      }
    } else if (selectorInfo) {
      tips.push(`Cek blok kontak: ${selectorInfo.contactSpec} (lubang Ø22mm).`);
    }

    return {
      archetype: isKey ? "KEY_SELECTOR_SWITCH" : "SELECTOR_SWITCH",
      categoryLabel: isKey ? "Key Selector Switch" : "Selector Switch Ø22",
      color: "black",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText:
        switchAction?.shortBadge ??
        (isKey ? "KEY SWITCH Ø22" : "SELECTOR Ø22"),
      cutoutText: "Cutout Ø22mm",
      selectorInfo,
      buyingTips: tips,
    };
  }

  // 2. Legend Plate / Nameplate aksesoris tombol (jangan tertukar dengan tombolnya)
  if (/legend\s*plate|nameplate|\bhnav\b/i.test(combined)) {
    return {
      archetype: "GENERIC_PART",
      categoryLabel: "Legend Plate / Nameplate Ø22",
      color: "yellow",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "NAMEPLATE Ø22",
      cutoutText: "Ring Ø22mm",
      selectorInfo: null,
      buyingTips: [
        "Ini hanya plat label/nameplate saja (bukan unit tombol/switch). Pastikan diameter lubang Ø22mm.",
      ],
    };
  }

  // 3. Emergency Stop
  if (
    switchAction?.deviceCategory === "EMERGENCY_STOP" ||
    /e-stop|emergency\s*stop|tombol\s*emergency|jamur|mushroom|yw[14]b-v|xn4e|xalk|xb[245]bs|xb[245]-bs|xb[245]bt/i.test(
      combined
    )
  ) {
    const tips: string[] = [];
    if (switchAction) {
      tips.push(switchAction.detailLabel);
    }
    tips.push(
      "Wajib pakai kontak NC (atau Dual NC 2NC untuk Safety Relay G9SA)."
    );
    tips.push(
      "Pastikan diameter kepala jamur (umumnya Ø40mm) & mekanisme release (Putar vs Tarik vs Kunci) + ring kuning."
    );
    return {
      archetype: "EMERGENCY_STOP",
      categoryLabel: "Emergency Stop",
      color: "red",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: switchAction?.shortBadge ?? "LATCHING • Putar Reset",
      cutoutText: "Cutout Ø22mm",
      selectorInfo: null,
      buyingTips: tips,
    };
  }

  // 4. Push Button (Illuminated vs Flush)
  if (
    switchAction?.deviceCategory === "PUSH_BUTTON" ||
    /push[\s-]*button|\bpb\b|tombol|yw[14][bl]|ar22[femg]|xb[245]-?b[awhlp]/i.test(
      combined
    )
  ) {
    const isIlluminated =
      /illuminated|\bled\b|lampu|24v|yw[14]l|ar22[fg]5|ar22f0.*e|xb[245]-?[ab]w|s2pr-p3|sdl16/i.test(
        combined
      );
    const tips: string[] = [];
    if (switchAction) {
      tips.push(switchAction.detailLabel);
      if (switchAction.counterpartHint) {
        tips.push(`${switchAction.counterpartHint}.`);
      }
      if (switchAction.hasTextConflict && switchAction.conflictMessage) {
        tips.push(switchAction.conflictMessage);
      }
    } else {
      tips.push(
        "Cek jenis aksi: MOMENTARY (tekan-balik otomatis) atau LATCHING / ALTERNATE (tekan mengunci)."
      );
    }
    if (isIlluminated) {
      tips.push("Cek tegangan lampu LED (24VDC vs 220VAC) dan warna lensa!");
    }
    tips.push(
      `Pastikan blok kontak (${switchAction?.contactSpec ?? "1NO, 1NC, atau 1NO+1NC"}) & cutout Ø22mm.`
    );

    return {
      archetype: isIlluminated ? "PUSH_BUTTON_ILLUMINATED" : "PUSH_BUTTON_FLUSH",
      categoryLabel: isIlluminated ? "Push Button LED" : "Push Button",
      color: color === "slate" ? "green" : color,
      poleCount: 1,
      sensorThread: "RECT",
      badgeText:
        switchAction?.shortBadge ??
        (isIlluminated ? "PB LED Ø22" : "PB FLUSH Ø22"),
      cutoutText: "Cutout Ø22mm",
      selectorInfo: null,
      buyingTips: tips,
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
  if (/stop\s*kontak|uticon|socket\s*outlet|power\s*outlet|steker|sn[-\s]?0?16|ftk[-\s]?250/i.test(combined)) {
    return {
      archetype: "SOCKET_OUTLET",
      categoryLabel: "Stop Kontak DIN Rail 1 Hole",
      color: "white",
      poleCount: 1,
      sensorThread: "RECT",
      badgeText: "OUTLET 220V",
      cutoutText: "DIN Rail TS35 (45×75mm)",
      selectorInfo: null,
      buyingTips: [
        "Cek tipe mounting (DIN rail module FTK-250 / SN-16 vs tempel plat) dan rating 16A 250V.",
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
