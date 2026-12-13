import generatedAssetsJson from "./official-part-assets.generated.json";

export type OfficialAssetStatus =
  | "COMPLETE"
  | "PARTIAL_PHOTO_ONLY"
  | "PARTIAL_CAD_ONLY"
  | "MISSING";

export interface OfficialPartAssetEntry {
  id: string;
  brand: string;
  displayName: string;
  matchRegexes: string[];
  frontImagePath: string | null;
  cad2dPath: string | null;
  sourceUrl: string | null;
  cadSourceUrl: string | null;
  dimensionsMm: {
    w: number;
    h: number;
    d: number;
  };
}

export interface OfficialPortalInfo {
  brandLabel: string;
  cadPortalUrl: string | null;
  requiresLogin: boolean;
  noOfficialCadSite: boolean;
  note: string;
}

export interface OfficialAssetResolution {
  status: OfficialAssetStatus;
  has2dCad: boolean;
  hasPhoto: boolean;
  cad2dPath: string | null;
  frontImagePath: string | null;
  custom2dCadSvg: string | null;
  customPhotoUrl: string | null;
  matchedAssetId: string | null;
  displayName: string | null;
  brand: string;
  sourceUrl: string | null;
  cadSourceUrl: string | null;
  portal: OfficialPortalInfo;
  missingReason: string | null;
}

export const OFFICIAL_MANUFACTURER_PORTALS: Record<string, OfficialPortalInfo> = {
  Mitsubishi: {
    brandLabel: "Mitsubishi Electric FA",
    cadPortalUrl: "https://www.mitsubishielectric.com/fa/download/index.html",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "File 2D CAD (.DXF) Mitsubishi FA tersedia di portal resmi (perlu login akun FA Members gratis).",
  },
  Schneider: {
    brandLabel: "Schneider Electric",
    cadPortalUrl: "https://www.se.com/id/en/work/support/downloads/",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "Gambar studio tersedia dari download.se.com; beberapa file CAD DXF/STEP di se.com memerlukan login mySchneider.",
  },
  Omron: {
    brandLabel: "Omron Industrial Automation",
    cadPortalUrl: "https://www.omron.co.id/en/products/",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "File 2D/3D CAD (.DXF / .STP) di portal Omron memerlukan login akun Omron.",
  },
  IDEC: {
    brandLabel: "IDEC Corporation",
    cadPortalUrl: "https://www.idec.com",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "Foto produk resmi IDEC berasal dari CDN resmi IDEC; CAD 2D/3D tersedia melalui tab CAD Files di idec.com.",
  },
  TDK: {
    brandLabel: "TDK / TDK-Lambda",
    cadPortalUrl: "https://product.tdk.com/en/search/emc/emc/power-line/index.html",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "2D Outline DXF & foto filter EMI tersedia publik di product.tdk.com.",
  },
  Moxa: {
    brandLabel: "Moxa Industrial Networking",
    cadPortalUrl: "https://www.moxa.com/en/support",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "2D CAD (.DXF) & foto resmi Moxa tersedia publik tanpa login.",
  },
  Patlite: {
    brandLabel: "PATLITE Corporation",
    cadPortalUrl: "https://www.patlite.com/support/",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "Foto produk resmi tersedia di patlite.com; beberapa paket CAD memerlukan registrasi / TraceParts.",
  },
  Banner: {
    brandLabel: "Banner Engineering",
    cadPortalUrl: "https://www.bannerengineering.com/us/en/support/cad-drawings.html",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "File gambar & CAD Banner dapat diakses melalui halaman part bannerengineering.com.",
  },
  TOGI: {
    brandLabel: "TOGI (Toyogiken)",
    cadPortalUrl: "https://www.togi.co.jp/download/",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "Download 2D DXF / 3D STEP terminal block TOGI di togi.co.jp memerlukan login anggota.",
  },
  "Fuji Electric": {
    brandLabel: "Fuji Electric",
    cadPortalUrl: "https://www.fujielectric.com/products/",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "Portal CAD Fuji Electric (FE-Library) memerlukan akun terdaftar.",
  },
  Autonics: {
    brandLabel: "Autonics",
    cadPortalUrl: "https://www.autonics.com/download/cad",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "Halaman Autonics menggunakan proteksi sesi/login untuk download CAD dan media.",
  },
  Keyence: {
    brandLabel: "KEYENCE",
    cadPortalUrl: "https://www.keyence.com/support/user/",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "Data CAD 2D/3D Keyence (KV-8000/GC-1000/Sensor) mewajibkan login akun resmi Keyence.",
  },
  MeanWell: {
    brandLabel: "MEAN WELL",
    cadPortalUrl: "https://www.meanwell.com/serviceDownload.aspx",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "Drawing mekanik / 2D CAD tersedia dalam datasheet atau halaman download meanwell.com.",
  },
  "Phoenix Contact": {
    brandLabel: "Phoenix Contact",
    cadPortalUrl: "https://www.phoenixcontact.com/en-pc/service-and-support/cad-data",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "Download CAD 2D/3D tersedia per nomor artikel di portal Phoenix Contact.",
  },
  Weidmuller: {
    brandLabel: "Weidmüller",
    cadPortalUrl: "https://catalog.weidmueller.com/",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "Model DXF/STEP terminal dan relay tersedia di katalog online Weidmüller.",
  },
  Chint: {
    brandLabel: "CHINT Global",
    cadPortalUrl: "https://www.chintglobal.com/global/en/support/download-center.html",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "Brosur & dimensi teknis MCB/MCCB CHINT tersedia di Download Center.",
  },
  Delta: {
    brandLabel: "Delta Electronics",
    cadPortalUrl: "https://downloadcenter.deltaww.com/",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "File 2D CAD PLC/VFD/PSU Delta tersedia di Delta Download Center.",
  },
  SMC: {
    brandLabel: "SMC Corporation",
    cadPortalUrl: "https://www.smcworld.com/cad/",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "Konfigurator CAD 2D/3D tersedia di smcworld.com/cad.",
  },
  Festo: {
    brandLabel: "Festo",
    cadPortalUrl: "https://www.festo.com/cat/en-id_id/",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "Data CAD 2D/3D tersedia pada konfigurator part Festo.",
  },
  Misumi: {
    brandLabel: "MISUMI",
    cadPortalUrl: "https://id.misumi-ec.com/",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "Download 2D DXF & 3D STEP part MISUMI (termasuk Servo E-DFAS & aksesoris) memerlukan login MISUMI.",
  },
  "Oriental Motor": {
    brandLabel: "Oriental Motor",
    cadPortalUrl: "https://www.orientalmotor.com/downloads/cad-drawings.html",
    requiresLogin: true,
    noOfficialCadSite: false,
    note: "File DXF/STEP Oriental Motor memerlukan registrasi akun.",
  },
  "LS Electric": {
    brandLabel: "LS ELECTRIC",
    cadPortalUrl: "https://www.ls-electric.com/support/download-center",
    requiresLogin: false,
    noOfficialCadSite: false,
    note: "CAD produk LS Electric tersedia di Download Center.",
  },
  FORT: {
    brandLabel: "FORT (OEM Lokal)",
    cadPortalUrl: null,
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Merek OEM / distributor lokal tanpa portal CAD 2D resmi pabrikan — upload DXF atau foto manual jika diperlukan.",
  },
  TBR: {
    brandLabel: "TBR Terminal / OEM",
    cadPortalUrl: null,
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Terminal block standar / OEM tanpa repository CAD 2D publik — gunakan dimensi aktual fisik atau upload DXF.",
  },
  Flexindomas: {
    brandLabel: "Flexindomas / Cable Gland OEM",
    cadPortalUrl: null,
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Aksesoris kabel/duct lokal tanpa portal CAD resmi pabrikan.",
  },
  Uticon: {
    brandLabel: "UTICON",
    cadPortalUrl: null,
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Stop kontak lokal UTICON tidak menyediakan file CAD 2D/3D publik.",
  },
  PM: {
    brandLabel: "PM / OEM Lokal",
    cadPortalUrl: null,
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Merek OEM/lokal tanpa portal CAD resmi pabrikan.",
  },
  Custom: {
    brandLabel: "Custom / Non-Brand",
    cadPortalUrl: null,
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Item kustom/fabrikasi — silakan upload file DXF 2D atau foto aktual perangkat.",
  },
  Hexa: {
    brandLabel: "Hexa / Aksesoris Lokal",
    cadPortalUrl: null,
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Aksesoris mekanik/wiring lokal tanpa repository CAD resmi.",
  },
  Kasuga: {
    brandLabel: "KASUGA",
    cadPortalUrl: "https://www.kasuga.co.jp/",
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Terminal/komponen Kasuga tidak menyediakan arsip DXF/foto terindeks publik.",
  },
  Local: {
    brandLabel: "Umum / Lokal OEM",
    cadPortalUrl: null,
    requiresLogin: false,
    noOfficialCadSite: true,
    note: "Tidak ada situs download CAD resmi yang teridentifikasi untuk komponen ini.",
  },
};

const generatedAssets = generatedAssetsJson as OfficialPartAssetEntry[];

const COMPILED_ASSETS = generatedAssets.map((entry) => ({
  entry,
  regexes: entry.matchRegexes.map((pat) => new RegExp(pat, "i")),
}));

const BRAND_ALIASES: Array<[RegExp, string]> = [
  [/mitsubishi/i, "Mitsubishi"],
  [/schneider|telemecanique|merlin\s*gerin/i, "Schneider"],
  [/omron/i, "Omron"],
  [/idec/i, "IDEC"],
  [/tdk/i, "TDK"],
  [/moxa/i, "Moxa"],
  [/patlite/i, "Patlite"],
  [/banner/i, "Banner"],
  [/togi|toyogiken/i, "TOGI"],
  [/fuji/i, "Fuji Electric"],
  [/autonics/i, "Autonics"],
  [/keyence/i, "Keyence"],
  [/mean\s*well|meanwell/i, "MeanWell"],
  [/phoenix/i, "Phoenix Contact"],
  [/weidm[uü]ller/i, "Weidmuller"],
  [/chint/i, "Chint"],
  [/delta/i, "Delta"],
  [/\bsmc\b/i, "SMC"],
  [/festo/i, "Festo"],
  [/misumi/i, "Misumi"],
  [/oriental/i, "Oriental Motor"],
  [/ls\s*electric|\bls\b/i, "LS Electric"],
  [/\bfort\b/i, "FORT"],
  [/\btbr\b/i, "TBR"],
  [/flexindomas/i, "Flexindomas"],
  [/uticon/i, "Uticon"],
  [/\bpm\b/i, "PM"],
  [/\bhexa\b/i, "Hexa"],
  [/kasuga/i, "Kasuga"],
  [/custom/i, "Custom"],
];

function normalizeBrandName(rawBrand: string): string | null {
  const trimmed = rawBrand.trim();
  if (!trimmed) return null;
  for (const [re, canonical] of BRAND_ALIASES) {
    if (re.test(trimmed)) return canonical;
  }
  return null;
}

export function inferBrandFromPart(input: {
  partType?: string | null;
  partName?: string | null;
  brand?: string | null;
  specificModel?: string | null;
}): string {
  if (input.brand) {
    const normalized = normalizeBrandName(input.brand);
    if (normalized) return normalized;
  }

  const hay = `${input.partType || ""} ${input.partName || ""} ${input.specificModel || ""}`;

  // Cek nama merek eksplisit di dalam teks nama/tipe part
  for (const [re, canonical] of BRAND_ALIASES) {
    if (re.test(hay)) return canonical;
  }

  // Deteksi dari prefiks kode part standar industri
  if (/(?:^|\b)(?:fx5u|fx5uc|fx5uj|fx5-\d|fx3[ug]|gt2[1357]\d{2}|gs21\d{2}|mr-j[e45t]?|fr-[eda f][78]\d{2}|r(0[01248]|16|32|120)(en)?cpu|r[36][358]b|r6[1234]p|rx[14]\d|ry[14]\d|rj\d{2}|rd[67]\d|q0\dud|q\d{2}ud|q3[58]b|q6\dp)/i.test(hay)) {
    return "Mitsubishi";
  }
  if (/(?:^|\b)(?:xb[245]b|lc1[de]\d|a9f74|a9k24|a9n61|ezc\d+|cvs\d+|nsx\d+|lrd\d+|lre\d+|ezarote)/i.test(hay)) {
    return "Schneider";
  }
  if (/(?:^|\b)(?:s8vk|g9sa|my[24]n|pyf0?8|g2r-|p2rf-)/i.test(hay)) {
    return "Omron";
  }
  if (/(?:^|\b)(?:yw1[bslkp]|hw1b|xn4e|ru4s|su4s|ps5r-)/i.test(hay)) {
    return "IDEC";
  }
  if (/(?:^|\b)(?:rten-|rsen-|rsal-|rshn-)/i.test(hay)) {
    return "TDK";
  }
  if (/(?:^|\b)(?:eds-?20[58]|eds-?g2)/i.test(hay)) {
    return "Moxa";
  }
  if (/(?:^|\b)(?:lr6-|me5-|ls7)/i.test(hay)) {
    return "Patlite";
  }
  if (/(?:^|\b)(?:tl50|k50l|otbvn6)/i.test(hay)) {
    return "Banner";
  }
  if (/(?:^|\b)(?:pt-\d|bt-\d|puc-)/i.test(hay)) {
    return "TOGI";
  }
  if (/(?:^|\b)(?:kv-?8000|kv-?n|kv-?x|gc-?1000)/i.test(hay)) {
    return "Keyence";
  }
  if (/(?:^|\b)(?:spb-\d|sp-?\d|tk4|mt4w)/i.test(hay)) {
    return "Autonics";
  }
  if (/(?:^|\b)(?:mdr-\d|hdr-\d|ndr-\d|edr-\d)/i.test(hay)) {
    return "MeanWell";
  }
  if (/(?:^|\b)(?:sc-?e|bz6|ar22|dr22)/i.test(hay)) {
    return "Fuji Electric";
  }
  if (/(?:^|\b)e-?dfas/i.test(hay)) {
    return "Misumi";
  }
  if (/(?:^|\b)tbr-?\d+/i.test(hay)) {
    return "TBR";
  }

  return "Local";
}

function getPortalInfo(brand: string): OfficialPortalInfo {
  return (
    OFFICIAL_MANUFACTURER_PORTALS[brand] ||
    OFFICIAL_MANUFACTURER_PORTALS.Local
  );
}

export function resolveOfficialPartAsset(input: {
  partType?: string | null;
  partName?: string | null;
  brand?: string | null;
  specificModel?: string | null;
  custom2dCadSvg?: string | null;
  customPhotoUrl?: string | null;
}): OfficialAssetResolution {
  const haystack = `${input.partType || ""} ${input.partName || ""} ${input.specificModel || ""}`.trim();

  let matched: OfficialPartAssetEntry | null = null;
  if (haystack.length > 0) {
    for (const item of COMPILED_ASSETS) {
      if (item.regexes.some((re) => re.test(haystack))) {
        matched = item.entry;
        break;
      }
    }
  }

  const resolvedBrand =
    matched?.brand === "TDK-Lambda"
      ? "TDK"
      : matched?.brand ||
        inferBrandFromPart({
          partType: input.partType,
          partName: input.partName,
          brand: input.brand,
          specificModel: input.specificModel,
        });

  const portal = getPortalInfo(resolvedBrand);

  const cleanCustomCad =
    typeof input.custom2dCadSvg === "string" &&
    input.custom2dCadSvg.trim().includes("<svg")
      ? input.custom2dCadSvg.trim()
      : null;

  const cleanCustomPhoto =
    typeof input.customPhotoUrl === "string" &&
    input.customPhotoUrl.trim().length > 0
      ? input.customPhotoUrl.trim()
      : null;

  const cad2dPath = matched?.cad2dPath || null;
  const frontImagePath = matched?.frontImagePath || null;

  const has2dCad = Boolean(cleanCustomCad || cad2dPath);
  const hasPhoto = Boolean(cleanCustomPhoto || frontImagePath);

  let status: OfficialAssetStatus;
  if (has2dCad && hasPhoto) {
    status = "COMPLETE";
  } else if (hasPhoto && !has2dCad) {
    status = "PARTIAL_PHOTO_ONLY";
  } else if (!hasPhoto && has2dCad) {
    status = "PARTIAL_CAD_ONLY";
  } else {
    status = "MISSING";
  }

  let missingReason: string | null = null;
  if (status === "PARTIAL_PHOTO_ONLY") {
    missingReason = portal.requiresLogin
      ? `Foto resmi tersedia, namun file 2D CAD (.DXF) dari ${portal.brandLabel} memerlukan login portal / upload manual DXF.`
      : `Foto resmi tersedia, namun 2D CAD (.DXF) belum terunduh otomatis. Anda dapat upload file .DXF resmi secara manual.`;
  } else if (status === "PARTIAL_CAD_ONLY") {
    missingReason = `2D CAD (.DXF) resmi tersedia, namun foto produk resmi belum terunduh. Silakan upload foto resmi jika diperlukan.`;
  } else if (status === "MISSING") {
    missingReason = portal.noOfficialCadSite
      ? `${portal.note}`
      : portal.requiresLogin
        ? `Belum ada foto & 2D CAD publik — ${portal.note}`
        : `Belum ada foto & 2D CAD resmi yang terindeks untuk part ini. Silakan unduh dari portal ${portal.brandLabel} atau upload manual.`;
  }

  return {
    status,
    has2dCad,
    hasPhoto,
    cad2dPath,
    frontImagePath,
    custom2dCadSvg: cleanCustomCad,
    customPhotoUrl: cleanCustomPhoto,
    matchedAssetId: matched?.id || null,
    displayName: matched?.displayName || null,
    brand: resolvedBrand,
    sourceUrl: matched?.sourceUrl || portal.cadPortalUrl || null,
    cadSourceUrl: matched?.cadSourceUrl || portal.cadPortalUrl || null,
    portal,
    missingReason,
  };
}
