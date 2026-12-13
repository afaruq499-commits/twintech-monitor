import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");

// Load pure TypeScript dxfToSvg directly without duplicating parser code
function loadDxfToSvg() {
  const tsPath = path.resolve("src/lib/cad/dxf-to-svg.ts");
  const source = fs.readFileSync(tsPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const fn = new Function(
    "exports",
    "require",
    "module",
    transpiled.outputText
  );
  fn(mod.exports, require, mod);
  return mod.exports.dxfToSvg;
}

const dxfToSvg = loadDxfToSvg();

const CAD_DIR = path.resolve("public/cad-assets/cad2d");
const PHOTO_DIR = path.resolve("public/cad-assets/photos");
fs.mkdirSync(CAD_DIR, { recursive: true });
fs.mkdirSync(PHOTO_DIR, { recursive: true });

const ALLOWED_HOST_SUFFIXES = [
  "mitsubishielectric.com",
  "se.com",
  "omron.co.id",
  "omron.eu",
  "omron.co.jp",
  "idec.com",
  "apem.asset.akeneo.cloud",
  "autonics.com",
  "autonics.se",
  "moxa.com",
  "cdn-cms-frontdoor-dfc8ebanh6bkb3hs.a02.azurefd.net",
  "tdk.com",
  "tdk-lambda.com",
  "patlite.com",
  "togi.co.jp",
  "fujielectric.com",
  "fujielectric.co.jp",
  "chintglobal.com",
  "bannerengineering.com",
  "icpdas.com",
];

function isAllowedOfficialUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return ALLOWED_HOST_SUFFIXES.some(
      (sfx) => host === sfx || host.endsWith(`.${sfx}`)
    );
  } catch {
    return false;
  }
}

const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "*/*",
  "Accept-Language": "en-US,en;q=0.9",
};

async function fetchSafeBuffer(url, timeoutMs = 15000) {
  if (!isAllowedOfficialUrl(url)) {
    return { ok: false, status: 0, reason: `Domain tidak diizinkan: ${url}` };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: REQUEST_HEADERS,
      redirect: "follow",
      signal: controller.signal,
    });
    const finalUrl = res.url || url;
    if (!isAllowedOfficialUrl(finalUrl)) {
      return {
        ok: false,
        status: res.status,
        reason: `Redirect ke domain luar allowlist: ${finalUrl}`,
      };
    }
    const contentType = res.headers.get("content-type") || "";
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        finalUrl,
        contentType,
        reason: `HTTP ${res.status}`,
      };
    }
    const arr = await res.arrayBuffer();
    const buf = Buffer.from(arr);
    return { ok: true, status: res.status, finalUrl, contentType, buf };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      reason: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

function detectImageExtension(buf) {
  if (!buf || buf.length < 16) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return ".png";
  }
  // GIF: GIF87a / GIF89a
  if (buf.subarray(0, 3).toString("ascii") === "GIF") return ".gif";
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Pure Node PKZIP extractor via End of Central Directory (PK 05 06) & Central Directory (PK 01 02)
function extractEntryFromZip(zipBuf, filterFn, sortFn) {
  if (!zipBuf || zipBuf.length < 22) return null;
  if (zipBuf[0] !== 0x50 || zipBuf[1] !== 0x4b) return null;

  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuf.length - 65557);
  for (let off = zipBuf.length - 22; off >= minOffset; off--) {
    if (
      zipBuf[off] === 0x50 &&
      zipBuf[off + 1] === 0x4b &&
      zipBuf[off + 2] === 0x05 &&
      zipBuf[off + 3] === 0x06
    ) {
      eocdOffset = off;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const cdCount = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  let pos = cdOffset;

  const entries = [];
  for (let i = 0; i < cdCount && pos + 46 <= zipBuf.length; i++) {
    if (zipBuf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = zipBuf.readUInt16LE(pos + 10);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const uncompSize = zipBuf.readUInt32LE(pos + 24);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localOffset = zipBuf.readUInt32LE(pos + 42);
    const fileName = zipBuf
      .subarray(pos + 46, pos + 46 + nameLen)
      .toString("utf8");

    entries.push({ fileName, method, compSize, uncompSize, localOffset });
    pos += 46 + nameLen + extraLen + commentLen;
  }

  const candidates = entries.filter(filterFn).sort(sortFn);
  for (const picked of candidates) {
    const lOff = picked.localOffset;
    if (lOff + 30 > zipBuf.length || zipBuf.readUInt32LE(lOff) !== 0x04034b50) {
      continue;
    }
    const lNameLen = zipBuf.readUInt16LE(lOff + 26);
    const lExtraLen = zipBuf.readUInt16LE(lOff + 28);
    const dataStart = lOff + 30 + lNameLen + lExtraLen;
    const compressed = zipBuf.subarray(dataStart, dataStart + picked.compSize);

    let raw;
    if (picked.method === 0) {
      raw = compressed;
    } else if (picked.method === 8) {
      raw = zlib.inflateRawSync(compressed);
    } else {
      continue;
    }

    return {
      fileName: picked.fileName,
      data: raw,
    };
  }
  return null;
}

function extractDxfFromZip(zipBuf) {
  const res = extractEntryFromZip(
    zipBuf,
    (e) => e.fileName.toLowerCase().endsWith(".dxf") && e.uncompSize > 200,
    (a, b) => b.uncompSize - a.uncompSize
  );
  if (!res) return null;
  return {
    fileName: res.fileName,
    dxfText: res.data.toString("latin1"),
  };
}

function extractImageFromZip(zipBuf) {
  const res = extractEntryFromZip(
    zipBuf,
    (e) => {
      const low = e.fileName.toLowerCase();
      return (
        !low.includes("__macosx") &&
        (low.endsWith(".jpg") || low.endsWith(".jpeg") || low.endsWith(".png")) &&
        e.uncompSize > 2000
      );
    },
    (a, b) => b.uncompSize - a.uncompSize
  );
  if (!res) return null;
  const ext = detectImageExtension(res.data);
  if (!ext) return null;
  return {
    fileName: res.fileName,
    ext,
    buf: res.data,
  };
}

function extractMetaImageFromHtml(html, baseUrl) {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) {
      try {
        return new URL(m[1], baseUrl).toString();
      } catch {
        // ignore invalid relative url
      }
    }
  }
  return null;
}

// =========================================================================
// DEFINISI PART TARGET DARI WEBSITE RESMI PABRIKAN
// =========================================================================

const ASSET_SPECS = [
  // ---------- MITSUBISHI ELECTRIC (Foto Resmi dari /fa/products/.../img/ ; 2D CAD DXF memerlukan login FA Members) ----------
  {
    id: "mitsubishi-fx5u-32mr",
    brand: "Mitsubishi",
    displayName: "PLC Compact MELSEC iQ-F (FX5U / FX5UC / FX5UJ)",
    dimensionsMm: { w: 150, h: 90, d: 83 },
    matchRegexes: [
      "fx5u-",
      "fx5uc-",
      "fx5uj-",
      "fx3[ug]-",
    ],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcf/items/img/thumbnail_iqf_cpu.png",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcf/items/index.html",
    ],
  },
  {
    id: "mitsubishi-fx5-io",
    brand: "Mitsubishi",
    displayName: "Extension I/O Module MELSEC iQ-F (FX5-16 / FX5-32 / FX5-8E)",
    dimensionsMm: { w: 40, h: 90, d: 83 },
    matchRegexes: [
      "fx5-\\d+(?:ex|ey|er|et)",
      "fx5-16",
      "fx5-32",
    ],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcf/items/img/thumbnail_iqf_io.png",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcf/items/index.html",
    ],
  },
  {
    id: "mitsubishi-fx5-analog",
    brand: "Mitsubishi",
    displayName: "Analog & Positioning Module MELSEC iQ-F (FX5-4AD / FX5-4DA)",
    dimensionsMm: { w: 40, h: 90, d: 83 },
    matchRegexes: [
      "fx5-\\d+(?:ad|da)",
      "fx5-4ad",
      "fx5-4da",
      "fx5-20pg",
      "fx5-40ssc",
    ],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcf/items/img/thumbnail_iqf_analog.png",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcf/items/index.html",
    ],
  },
  {
    id: "mitsubishi-iqr-cpu",
    brand: "Mitsubishi",
    displayName: "CPU Module MELSEC iQ-R (R00–R120CPU / ENCPU)",
    dimensionsMm: { w: 27.8, h: 106, d: 110 },
    matchRegexes: [
      "\\br(00|01|02|04|08|16|32|120)(en)?cpu\\b",
      "r08sfcpu",
    ],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcr/items/img/thumbnail-cpu.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcr/items/index.html",
    ],
  },
  {
    id: "mitsubishi-r35b",
    brand: "Mitsubishi",
    displayName: "Main Base Rack MELSEC iQ-R (R33B / R35B / R38B / R312B / R65B)",
    dimensionsMm: { w: 245, h: 101, d: 32.5 },
    matchRegexes: ["\\br3[358]b\\b", "\\br31[02]b\\b", "\\br6[58]b\\b", "\\br612b\\b"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcr/items/img/thumbnail-base.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcr/items/index.html",
    ],
  },
  {
    id: "mitsubishi-r61p",
    brand: "Mitsubishi",
    displayName: "Power Supply Module MELSEC iQ-R (R61P / R62P / R63P / R64P)",
    dimensionsMm: { w: 27.8, h: 106, d: 110 },
    matchRegexes: ["\\br6[1234]p\\b", "\\br61p-s1\\b"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcr/items/img/thumbnail-power_supply.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcr/items/index.html",
    ],
  },
  {
    id: "mitsubishi-iqr-io",
    brand: "Mitsubishi",
    displayName: "I/O / Analog / Network Module MELSEC iQ-R (RX / RY / RJ / RD / R60)",
    dimensionsMm: { w: 27.8, h: 106, d: 110 },
    matchRegexes: [
      "\\brx[14][012]",
      "\\brh42",
      "\\brg60\\b",
      "\\bry[14][0128]",
      "\\brj61bt11\\b",
      "\\brj71",
      "\\br60ad",
      "\\br60da",
      "\\br60tcrt",
      "\\brd62",
      "\\brd7[578]",
    ],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcr/items/img/thumbnail-io.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcr/items/index.html",
    ],
  },
  {
    id: "mitsubishi-q-series",
    brand: "Mitsubishi",
    displayName: "PLC Series MELSEC-Q (Q03/04/06UDVCPU / Base / I/O)",
    dimensionsMm: { w: 27.4, h: 98, d: 89.3 },
    matchRegexes: ["\\bq0[0-9]ud", "\\bq[0-9]{2}ud", "\\bq3[58]b\\b", "\\bq6[123]p\\b"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcq/items/img/thumbnail-cpu.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/cnt/plcq/items/index.html",
    ],
  },
  {
    id: "mitsubishi-gs2107-wtbd",
    brand: "Mitsubishi",
    displayName: "HMI 7-Inch / 10-Inch GOT Simple (GS2107-WTBD / GS2110-WTBD)",
    dimensionsMm: { w: 206, h: 155, d: 50 },
    matchRegexes: ["gs2107", "gs2110", "g2110"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got_simple/img/products_thumbnail_got_gotsimple_gs21-n.jpg",
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got_simple/img/products_thumbnail_got_gotsimple_gs21.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got_simple/index.html",
    ],
  },
  {
    id: "mitsubishi-gt27",
    brand: "Mitsubishi",
    displayName: "HMI GOT2000 GT27 Series (GT2708 / GT2710 / GT2712)",
    dimensionsMm: { w: 272, h: 214, d: 56 },
    matchRegexes: ["gt27\\d{2}"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got2000/img/products_thumbnail_got_got2000_gt27.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got2000/index.html",
    ],
  },
  {
    id: "mitsubishi-gt25",
    brand: "Mitsubishi",
    displayName: "HMI GOT2000 GT25 Series (GT2508 / GT2510)",
    dimensionsMm: { w: 241, h: 194, d: 52 },
    matchRegexes: ["gt25\\d{2}"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got2000/img/products_thumbnail_got_got2000_gt25.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got2000/index.html",
    ],
  },
  {
    id: "mitsubishi-gt21-gt23",
    brand: "Mitsubishi",
    displayName: "HMI GOT2000 Compact (GT2107 / GT2104 / GT2308 / GT2310)",
    dimensionsMm: { w: 206, h: 155, d: 48 },
    matchRegexes: ["gt21\\d{2}", "gt23\\d{2}"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got2000/img/products_thumbnail_got_got2000_gt21.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/hmi/got/items/got2000/index.html",
    ],
  },
  {
    id: "mitsubishi-servo-mrj4",
    brand: "Mitsubishi",
    displayName: "AC Servo Amplifier MELSERVO (MR-J4 / MR-JE / MR-J5 / MR-JET)",
    dimensionsMm: { w: 40, h: 168, d: 135 },
    matchRegexes: ["mr-j4-", "mr-je-", "mr-j5-", "mr-jet-"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/drv/servo/img/products_thumbnail_mr_j4.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/drv/servo/index.html",
    ],
  },
  {
    id: "mitsubishi-inverter-fre",
    brand: "Mitsubishi",
    displayName: "Inverter FREQROL (FR-E800 / FR-E700 / FR-D700 / FR-A800)",
    dimensionsMm: { w: 68, h: 128, d: 142.5 },
    matchRegexes: ["fr-e[78]\\d{2}", "fr-d[78]\\d{2}", "fr-a[78]\\d{2}", "fr-f[78]\\d{2}"],
    photoUrls: [
      "https://www.mitsubishielectric.com/fa/products/drv/inv/img/thumbnail_e800.jpg",
    ],
    productPageUrls: [
      "https://www.mitsubishielectric.com/fa/products/drv/inv/index.html",
    ],
  },

  // ---------- SCHNEIDER ELECTRIC (Foto Studio Resmi Resolusi Tinggi dalam ZIP ?p_Doc_Ref=...) ----------
  {
    id: "schneider-ezc100b3040",
    brand: "Schneider",
    displayName: "MCCB EasyPact EZC100B / CVS / NSX 3P",
    dimensionsMm: { w: 75, h: 130, d: 60 },
    matchRegexes: ["ezc100", "ezc250", "cvs100", "nsx100"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=EZC100B3060_Image",
    ],
    productPageUrls: [
      "https://www.se.com/id/en/product/EZC100B3040/",
    ],
  },
  {
    id: "schneider-a9f74206",
    brand: "Schneider",
    displayName: "MCB Acti9 iC60N / iK60N / Domae (A9F74204 / A9F74206 / A9F74216)",
    dimensionsMm: { w: 36, h: 85, d: 78.5 },
    matchRegexes: ["a9f74[1234]", "a9k24", "\\bic60n\\b", "\\bik60n\\b"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=A9F74206_Image",
      "https://download.se.com/files?p_Doc_Ref=A9F74204_Image",
      "https://download.se.com/files?p_Doc_Ref=A9F74216_Image",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/A9F74206/",
    ],
  },
  {
    id: "schneider-lc1d12",
    brand: "Schneider",
    displayName: "Magnetic Contactor TeSys D / E (LC1D09–LC1D32)",
    dimensionsMm: { w: 45, h: 77, d: 86 },
    matchRegexes: ["lc1d\\d+", "lc1e\\d+"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=LC1D12M7_Image",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/LC1D12M7/",
    ],
  },
  {
    id: "schneider-lrd14",
    brand: "Schneider",
    displayName: "Thermal Overload Relay TeSys LRD (LRD08–LRD32)",
    dimensionsMm: { w: 45, h: 66, d: 70 },
    matchRegexes: ["\\blrd\\d+", "\\blre\\d+"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=LRD14_IoP-Default",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/LRD14/",
    ],
  },
  {
    id: "schneider-xb2bd-stay",
    brand: "Schneider",
    displayName: "Selector Switch Stay-Put Harmony XB2 (XB2BD21C / XB2BD25C / XB2BD33C)",
    dimensionsMm: { w: 30, h: 42, d: 52 },
    matchRegexes: ["xb[245]bd[23]\\d", "xb[245]bj\\d"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=XB2BD25C_Top_2022",
      "https://download.se.com/files?p_Doc_Ref=XB2BD21C_Top_2022",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/XB2BD25C/",
    ],
  },
  {
    id: "schneider-xb2bd-spring",
    brand: "Schneider",
    displayName: "Selector Switch Spring Return Harmony XB2 (XB2BD41C / XB2BD45C / XB2BD53C)",
    dimensionsMm: { w: 30, h: 42, d: 52 },
    matchRegexes: ["xb[245]bd[45]\\d"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=XB2B-XA2B_CP22064",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/XB2BD45C/",
    ],
  },
  {
    id: "schneider-xb2bg-key",
    brand: "Schneider",
    displayName: "Key Selector Switch Harmony XB2BG (XB2BG21C/41C/61C)",
    dimensionsMm: { w: 30, h: 42, d: 56 },
    matchRegexes: ["xb[245]bg\\d+"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=XB2BG21C_Top_2022",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/XB2BG21C/",
    ],
  },
  {
    id: "schneider-xb2ba-pb",
    brand: "Schneider",
    displayName: "Push Button Harmony XB2BA (XB2BA21C / XB2BA31C / XB2BA42C)",
    dimensionsMm: { w: 30, h: 40, d: 52 },
    matchRegexes: ["xb[245]ba\\d+", "xb[245]ea\\d+"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=XB2BA31C_Top_2022",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/XB2BA31C/",
    ],
  },
  {
    id: "schneider-xb2bw-pb-illum",
    brand: "Schneider",
    displayName: "Illuminated Push Button & Pilot Lamp Harmony XB2 (XB2BW33B1C / XB2BV)",
    dimensionsMm: { w: 30, h: 40, d: 55 },
    matchRegexes: ["xb[245]bw\\d+", "xb[245]bv[a-z0-9]+"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=XB2BW33B1C_Top_2022",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/XB2BW33B1C/",
    ],
  },
  {
    id: "schneider-xb2bs-estop",
    brand: "Schneider",
    displayName: "Emergency Stop Ø40 Harmony XB2BS / XB2BT (XB2BS542C)",
    dimensionsMm: { w: 40, h: 40, d: 65 },
    matchRegexes: ["xb[245]bs\\d+", "xb[245]bt\\d+"],
    photoUrls: [
      "https://download.se.com/files?p_Doc_Ref=XB2BS542C_Top_2022",
    ],
    productPageUrls: [
      "https://www.se.com/ww/en/product/XB2BS542C/",
    ],
  },

  // ---------- OMRON ----------
  {
    id: "omron-s8vk-c",
    brand: "Omron",
    displayName: "Power Supply DIN Rail Omron S8VK-C / S8VK-G (120W–240W)",
    dimensionsMm: { w: 60, h: 125, d: 140 },
    matchRegexes: ["s8vk-[cg]"],
    photoUrls: [
      "https://www.omron.co.id/Images/l_3201-20-172620-198x198.jpg",
    ],
    productPageUrls: [
      "https://industrial.omron.eu/en/products/S8VK-C24024",
    ],
  },
  {
    id: "omron-my-relay",
    brand: "Omron",
    displayName: "Miniature Power Relay Omron MY2N / MY4N & Socket PYF",
    dimensionsMm: { w: 22, h: 72, d: 62 },
    matchRegexes: ["\\bmy[24]n", "\\bpyf0?8a\\b"],
    photoUrls: [
      "https://www.omron.co.id/Images/l_948-20-118986-198x198.jpg",
    ],
    productPageUrls: [
      "https://industrial.omron.eu/en/products/MY2N",
    ],
  },
  {
    id: "omron-g9sa",
    brand: "Omron",
    displayName: "Safety Relay Unit Omron G9SA-301 / G9SA-501 / G9SA-TH301",
    dimensionsMm: { w: 45, h: 95, d: 96 },
    matchRegexes: ["g9sa"],
    photoUrls: [
      "https://www.omron.co.id/Images/l_389-20-118883-198x198.jpg",
    ],
    productPageUrls: [
      "https://industrial.omron.eu/en/products/G9SA-501",
    ],
  },
  {
    id: "omron-g2r",
    brand: "Omron",
    displayName: "Slim Relay Omron G2R-2-S / Socket P2RF-08-E",
    dimensionsMm: { w: 16, h: 79, d: 64 },
    matchRegexes: ["g2r-2", "p2rf-08"],
    photoUrls: [
      "https://www.omron.co.id/Images/l_811-20-136826-198x198.jpg",
    ],
    productPageUrls: [
      "https://industrial.omron.eu/en/products/G2R-2-S",
    ],
  },

  // ---------- IDEC (apem.asset.akeneo.cloud) ----------
  {
    id: "idec-yw1b-pb",
    brand: "IDEC",
    displayName: "Push Button Flush IDEC YW1B-M (Black/Green/Yellow/Red)",
    dimensionsMm: { w: 30, h: 41.4, d: 54 },
    matchRegexes: ["yw1b-m\\d", "yw1b-a1e"],
    photoUrls: [
      "https://apem.asset.akeneo.cloud/idec_product_images/media/YW1BM1E11B_listing_image.jpg",
    ],
    productPageUrls: ["https://www.idec.com"],
  },
  {
    id: "idec-yw1b-estop",
    brand: "IDEC",
    displayName: "Emergency Stop Ø40 IDEC YW1B-V4 / XN4E",
    dimensionsMm: { w: 40, h: 40, d: 65 },
    matchRegexes: ["yw1b-v4", "yw1l-v4", "xn4e"],
    photoUrls: [
      "https://apem.asset.akeneo.cloud/idec_product_images/media/YW1BA4E01B_listing_image.jpg",
      "https://apem.asset.akeneo.cloud/idec_product_images/media/YW_Serie.jpg",
    ],
    productPageUrls: ["https://www.idec.com"],
  },
  {
    id: "idec-yw-series",
    brand: "IDEC",
    displayName: "IDEC YW Series Switch / Illuminated Pushbutton / Pilot",
    dimensionsMm: { w: 30, h: 41.4, d: 54 },
    matchRegexes: ["yw1[slkp]-", "hw1b-"],
    photoUrls: [
      "https://apem.asset.akeneo.cloud/idec_product_images/media/YW1S2E11_listing_image.jpg",
      "https://apem.asset.akeneo.cloud/idec_product_images/media/YW_Serie.jpg",
    ],
    productPageUrls: ["https://www.idec.com"],
  },
  {
    id: "idec-ru4s",
    brand: "IDEC",
    displayName: "Industrial Relay 14-Pin IDEC RU4S & Socket SU4S",
    dimensionsMm: { w: 28, h: 72, d: 66 },
    matchRegexes: ["ru4s", "su4s"],
    photoUrls: [
      "https://apem.asset.akeneo.cloud/idec_product_images/media/RU4SCA200_listing_image.jpg",
      "https://apem.asset.akeneo.cloud/idec_product_images/media/RU4SCA24_listing_image.jpg",
      "https://apem.asset.akeneo.cloud/idec_product_images/media/RU_Series.jpg",
    ],
    productPageUrls: ["https://www.idec.com"],
  },
  {
    id: "idec-ps5r",
    brand: "IDEC",
    displayName: "Power Supply DIN Rail IDEC PS5R-V Series",
    dimensionsMm: { w: 36, h: 95, d: 108 },
    matchRegexes: ["ps5r-"],
    photoUrls: [
      "https://apem.asset.akeneo.cloud/idec_product_images/media/PS5RVB24_listing_image.jpg",
      "https://apem.asset.akeneo.cloud/idec_product_images/media/PS5R_Series.jpg",
    ],
    productPageUrls: ["https://www.idec.com"],
  },

  // ---------- MOXA (2D DXF CAD + Foto Resmi CDN) ----------
  {
    id: "moxa-eds205a",
    brand: "Moxa",
    displayName: "Industrial Ethernet Switch 5-Port Moxa EDS-205A Series",
    dimensionsMm: { w: 30, h: 115, d: 70 },
    matchRegexes: ["eds-?205a", "eds-?205\\b"],
    dxfZipUrls: [
      "https://cdn-cms-frontdoor-dfc8ebanh6bkb3hs.a02.azurefd.net/getmedia/c68aaa54-f740-482f-abd4-cf1cc380ce50/moxa-eds-205a-series-eds-205a-2d-cad.zip",
    ],
    photoUrls: [
      "https://cdn-cms-frontdoor-dfc8ebanh6bkb3hs.a02.azurefd.net/en/getattachment/Products/INDUSTRIAL-NETWORK-INFRASTRUCTURE/Ethernet-Switches/Unmanaged-Switches/EDS-205A-Series/moxa-eds-205a-series-image-1-(1).jpg",
    ],
    productPageUrls: [
      "https://www.moxa.com/en/products/industrial-network-infrastructure/ethernet-switches/unmanaged-switches/eds-205a-series",
    ],
  },
  {
    id: "moxa-eds208a",
    brand: "Moxa",
    displayName: "Industrial Ethernet Switch 8-Port Moxa EDS-208A Series",
    dimensionsMm: { w: 50, h: 115, d: 70 },
    matchRegexes: ["eds-?208a", "eds-?208\\b", "eds-?g208"],
    dxfZipUrls: [
      "https://cdn-cms-frontdoor-dfc8ebanh6bkb3hs.a02.azurefd.net/getmedia/47e6a4fb-51fe-4b66-86e1-db5d67a92ab1/moxa-eds-208a-series-eds-208a-m-st-2d-cad.zip",
    ],
    photoUrls: [
      "https://cdn-cms-frontdoor-dfc8ebanh6bkb3hs.a02.azurefd.net/en/getattachment/Products/INDUSTRIAL-NETWORK-INFRASTRUCTURE/Ethernet-Switches/Unmanaged-Switches/EDS-208A-Series/moxa-eds-208a-series-image-1-(1).jpg",
    ],
    productPageUrls: [
      "https://www.moxa.com/en/products/industrial-network-infrastructure/ethernet-switches/unmanaged-switches/eds-208a-series",
    ],
  },

  // ---------- TDK (2D DXF Outline CAD + Foto Resmi) ----------
  {
    id: "tdk-rten5020d",
    brand: "TDK",
    displayName: "3-Phase Noise Filter TDK RTEN-5020D",
    dimensionsMm: { w: 94, h: 145, d: 52 },
    matchRegexes: ["rten-?5020d", "rten-?5030d"],
    dxfZipUrls: [
      "https://product.tdk.com/system/files/dam/doc/product/emc/emc/power-line/2doutline_dxf/rten-5020-5030-d_out_dxf.zip",
    ],
    productPageUrls: [
      "https://product.tdk.com/en/search/emc/emc/power-line/info?part_no=RTEN-5020D",
    ],
  },
  {
    id: "tdk-rsen-rsal",
    brand: "TDK-Lambda",
    displayName: "1-Phase Noise Filter TDK RSEN-2006 / RSAL-2006 / RSHN-2010",
    dimensionsMm: { w: 50, h: 72, d: 35 },
    matchRegexes: ["rsen-?20\\d{2}", "rsal-?2006", "rshn-?2010"],
    dxfZipUrls: [
      "https://product.tdk.com/system/files/dam/doc/product/emc/emc/power-line/2doutline_dxf/rsen-2003-2030_out_dxf.zip",
    ],
    productPageUrls: [
      "https://product.tdk.com/en/search/emc/emc/power-line/info?part_no=RSAL-2006",
      "https://product.tdk.com/en/search/emc/emc/power-line/info?part_no=RSEN-2006",
    ],
  },

  // ---------- PATLITE / BANNER / AUTONICS ----------
  {
    id: "patlite-lr6",
    brand: "Patlite",
    displayName: "Signal Tower Lamp Ø60mm Patlite LR6 Series",
    dimensionsMm: { w: 60, h: 60, d: 280 },
    matchRegexes: ["lr6-"],
    productPageUrls: [
      "https://www.patlite.com/product/detail0000000741.html",
    ],
  },
  {
    id: "banner-otbvn6",
    brand: "Banner Eng.",
    displayName: "Optical Touch Button Banner OTBVN6",
    dimensionsMm: { w: 66, h: 89, d: 48 },
    matchRegexes: ["otbvn6", "\\botb[a-z0-9]+"],
    photoUrls: [
      "https://api2d.bannerengineering.com/part/loadimageforpart?apikey=banneraem2927&pn=32287",
    ],
    productPageUrls: [
      "https://www.bannerengineering.com/us/en/products/part.32287.html",
    ],
  },
  {
    id: "autonics-spb",
    brand: "Autonics",
    displayName: "Power Supply DIN Rail Autonics SPB-060 / SPB-120",
    dimensionsMm: { w: 40, h: 115, d: 100 },
    matchRegexes: ["spb-(060|120)-24"],
    productPageUrls: [
      "https://www.autonics.com/product/category/21100",
    ],
  },
];

async function run() {
  const report = {
    fetchedAt: new Date().toISOString(),
    schneiderSentinelVerified: false,
    assets: [],
    failures: [],
  };

  // 1. Ambil SHA-256 sentinel Schneider DefaultProductImage.png agar tidak pernah menyimpan gambar kosong palsu
  let schneiderPlaceholderHash = null;
  const sentinel = await fetchSafeBuffer(
    "https://download.se.com/files?p_Doc_Ref=NONEXISTENT_SENTINEL_12345&p_File_Type=rendition_369_jpg&default_image=DefaultProductImage.png"
  );
  if (sentinel.ok) {
    schneiderPlaceholderHash = sha256(sentinel.buf);
    report.schneiderSentinelVerified = true;
    console.log(
      `[Sentinel] Schneider placeholder hash: ${schneiderPlaceholderHash.slice(0, 12)}... (${sentinel.buf.length} bytes)`
    );
  } else {
    console.log(`[Sentinel] Failed to probe Schneider sentinel: ${sentinel.reason}`);
  }

  const generatedEntries = [];

  for (const spec of ASSET_SPECS) {
    console.log(`\n=== Checking ${spec.id} (${spec.brand}) ===`);
    let cad2dPath = null;
    let cadSourceUrl = null;
    let cadMeta = null;

    let frontImagePath = null;
    let sourceUrl = null;
    const stepErrors = [];

    // A. Coba download & konversi 2D DXF ZIP resmi jika ada (gunakan cache lokal bila sudah ada)
    const cachedSvgPath = path.join(CAD_DIR, `${spec.id}.svg`);
    if (!process.argv.includes("--refresh") && fs.existsSync(cachedSvgPath) && fs.statSync(cachedSvgPath).size > 100) {
      cad2dPath = `/cad-assets/cad2d/${spec.id}.svg`;
      cadSourceUrl = spec.dxfZipUrls?.[0] || spec.productPageUrls?.[0] || null;
      console.log(`  [CACHE CAD 2D] ${cad2dPath}`);
    } else for (const zipUrl of spec.dxfZipUrls || []) {
      const res = await fetchSafeBuffer(zipUrl);
      if (!res.ok) {
        stepErrors.push(`DXF ${zipUrl} -> ${res.reason}`);
        continue;
      }
      try {
        const extracted = extractDxfFromZip(res.buf);
        if (!extracted) {
          stepErrors.push(`DXF ${zipUrl} -> tidak ada entri .dxf dalam ZIP`);
          continue;
        }
        const targetAr =
          spec.dimensionsMm && spec.dimensionsMm.w > 0 && spec.dimensionsMm.h > 0
            ? spec.dimensionsMm.w / spec.dimensionsMm.h
            : undefined;
        const converted = dxfToSvg(extracted.dxfText, {
          targetAspectRatio: targetAr,
          strokeColor: "#0f172a",
        });
        if (!converted || converted.entityCount < 4) {
          stepErrors.push(`DXF ${zipUrl} -> gagal konversi ke SVG (${converted?.entityCount ?? 0} entitas)`);
          continue;
        }
        const svgRel = `/cad-assets/cad2d/${spec.id}.svg`;
        fs.writeFileSync(path.join(CAD_DIR, `${spec.id}.svg`), converted.svg, "utf8");
        cad2dPath = svgRel;
        cadSourceUrl = zipUrl;
        cadMeta = {
          sourceDxfFile: extracted.fileName,
          entityCount: converted.entityCount,
          svgViewW: converted.width,
          svgViewH: converted.height,
        };
        console.log(
          `  [OK CAD 2D] ${svgRel} (${converted.entityCount} entitas dari ${extracted.fileName})`
        );
        break;
      } catch (err) {
        stepErrors.push(`DXF extract error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // B. Cek cache foto lokal dulu agar tidak mengunduh ulang arsip besar
    if (!process.argv.includes("--refresh")) {
      for (const extTry of [".png", ".jpg", ".gif", ".webp"]) {
        const tryFile = path.join(PHOTO_DIR, `${spec.id}${extTry}`);
        if (fs.existsSync(tryFile) && fs.statSync(tryFile).size > 1500) {
          frontImagePath = `/cad-assets/photos/${spec.id}${extTry}`;
          sourceUrl = spec.photoUrls?.[0] || spec.productPageUrls?.[0] || null;
          console.log(`  [CACHE FOTO] ${frontImagePath} (${fs.statSync(tryFile).size} bytes)`);
          break;
        }
      }
    }

    // B2. Coba download foto resmi langsung dari photoUrls
    const candidatePhotos = frontImagePath ? [] : [...(spec.photoUrls || [])];

    // B3. Jika belum ada, cek productPageUrls untuk og:image
    if (!frontImagePath && candidatePhotos.length === 0 && spec.productPageUrls?.length) {
      for (const pageUrl of spec.productPageUrls) {
        const pageRes = await fetchSafeBuffer(pageUrl);
        if (!pageRes.ok) {
          stepErrors.push(`Page ${pageUrl} -> ${pageRes.reason}`);
          continue;
        }
        const html = pageRes.buf.toString("utf8");
        const ogImg = extractMetaImageFromHtml(html, pageRes.finalUrl || pageUrl);
        if (ogImg && isAllowedOfficialUrl(ogImg)) {
          candidatePhotos.push(ogImg);
          break;
        } else {
          stepErrors.push(`Page ${pageUrl} -> og:image tidak ditemukan / domain luar`);
        }
      }
    }

    for (const imgUrl of candidatePhotos) {
      if (imgUrl.includes("download.se.com")) {
        await sleep(350);
      }
      const imgRes = await fetchSafeBuffer(imgUrl, 65000);
      if (!imgRes.ok) {
        stepErrors.push(`Photo ${imgUrl} -> ${imgRes.reason}`);
        continue;
      }
      if (imgRes.finalUrl?.includes("DefaultProductImage.png")) {
        stepErrors.push(`Photo ${imgUrl} -> redirect ke DefaultProductImage.png`);
        continue;
      }

      let finalImgBuf = imgRes.buf;
      let ext = detectImageExtension(finalImgBuf);

      // Schneider ?p_Doc_Ref=... mengembalikan arsip ZIP berisi gambar studio resmi
      if (!ext && finalImgBuf.length > 22 && finalImgBuf[0] === 0x50 && finalImgBuf[1] === 0x4b) {
        try {
          const zippedImg = extractImageFromZip(finalImgBuf);
          if (zippedImg) {
            finalImgBuf = zippedImg.buf;
            ext = zippedImg.ext;
            console.log(`  [ZIP EXTRACT] ${zippedImg.fileName} (${finalImgBuf.length} bytes)`);
          }
        } catch (zipErr) {
          stepErrors.push(`Photo ZIP ${imgUrl} -> ${zipErr instanceof Error ? zipErr.message : String(zipErr)}`);
          continue;
        }
      }

      const hash = sha256(finalImgBuf);
      if (schneiderPlaceholderHash && hash === schneiderPlaceholderHash) {
        stepErrors.push(`Photo ${imgUrl} -> identik dengan placeholder DefaultProductImage.png`);
        continue;
      }
      if (!ext || finalImgBuf.length < 1500) {
        stepErrors.push(`Photo ${imgUrl} -> bukan gambar valid (${finalImgBuf.length} bytes)`);
        continue;
      }
      const photoRel = `/cad-assets/photos/${spec.id}${ext}`;
      fs.writeFileSync(path.join(PHOTO_DIR, `${spec.id}${ext}`), finalImgBuf);
      frontImagePath = photoRel;
      sourceUrl = imgRes.finalUrl || imgUrl;
      console.log(`  [OK FOTO] ${photoRel} (${finalImgBuf.length} bytes)`);
      break;
    }

    // C. Jika belum punya photoUrl yang berhasil & punya productPageUrls belum dicoba, coba productPageUrls sekarang
    if (!frontImagePath && spec.photoUrls?.length && spec.productPageUrls?.length) {
      for (const pageUrl of spec.productPageUrls) {
        const pageRes = await fetchSafeBuffer(pageUrl);
        if (!pageRes.ok) {
          stepErrors.push(`Page ${pageUrl} -> ${pageRes.reason}`);
          continue;
        }
        const html = pageRes.buf.toString("utf8");
        const ogImg = extractMetaImageFromHtml(html, pageRes.finalUrl || pageUrl);
        if (ogImg && isAllowedOfficialUrl(ogImg)) {
          const imgRes = await fetchSafeBuffer(ogImg);
          if (imgRes.ok) {
            const hash = sha256(imgRes.buf);
            const ext = detectImageExtension(imgRes.buf);
            if (
              ext &&
              imgRes.buf.length >= 1500 &&
              (!schneiderPlaceholderHash || hash !== schneiderPlaceholderHash) &&
              !imgRes.finalUrl?.includes("DefaultProductImage.png")
            ) {
              const photoRel = `/cad-assets/photos/${spec.id}${ext}`;
              fs.writeFileSync(path.join(PHOTO_DIR, `${spec.id}${ext}`), imgRes.buf);
              frontImagePath = photoRel;
              sourceUrl = imgRes.finalUrl || ogImg;
              console.log(`  [OK FOTO OG] ${photoRel} (${imgRes.buf.length} bytes)`);
              break;
            }
          }
        }
      }
    }

    // Fallback resmi halaman utama pabrikan jika foto/CAD tetap ada
    if (!sourceUrl && spec.productPageUrls?.length) {
      sourceUrl = spec.productPageUrls[0];
    }

    if (cad2dPath || frontImagePath) {
      const entry = {
        id: spec.id,
        brand: spec.brand,
        displayName: spec.displayName,
        matchRegexes: spec.matchRegexes,
        frontImagePath,
        cad2dPath,
        sourceUrl: sourceUrl || cadSourceUrl || null,
        cadSourceUrl,
        dimensionsMm: spec.dimensionsMm,
      };
      generatedEntries.push(entry);
      report.assets.push({
        id: spec.id,
        brand: spec.brand,
        has2dCad: Boolean(cad2dPath),
        hasPhoto: Boolean(frontImagePath),
        cad2dPath,
        frontImagePath,
        cadMeta,
        sourceUrl: entry.sourceUrl,
        cadSourceUrl,
        notes: stepErrors,
      });
    } else {
      console.log(`  [MISSING] ${spec.id}: ${stepErrors.join(" | ")}`);
      report.failures.push({
        id: spec.id,
        brand: spec.brand,
        displayName: spec.displayName,
        reasons: stepErrors,
      });
    }
  }

  fs.writeFileSync(
    path.resolve("src/lib/official-part-assets.generated.json"),
    JSON.stringify(generatedEntries, null, 2),
    "utf8"
  );
  fs.writeFileSync(
    path.resolve("scripts/fetch-official-cad-report.json"),
    JSON.stringify(report, null, 2),
    "utf8"
  );

  console.log("\n=== RINGKASAN FETCH ASET RESMI ===");
  console.log(`Sukses terdaftar: ${generatedEntries.length}`);
  console.log(`  - Dengan 2D CAD (.dxf -> .svg): ${generatedEntries.filter((x) => x.cad2dPath).length}`);
  console.log(`  - Dengan Foto Resmi: ${generatedEntries.filter((x) => x.frontImagePath).length}`);
  console.log(`Gagal / Tidak tersedia publik: ${report.failures.length}`);
}

run().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
