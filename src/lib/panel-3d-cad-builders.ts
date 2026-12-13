import * as THREE from "three";
import {
  getFanCutoutSpec,
  resolveFanCutoutPosition,
  type OuterPanelLayoutData,
  type PanelLayoutData,
  type PanelLayoutItem,
} from "./panel-layout-template";

export type SolidModelKind =
  | "DIN_RAIL"
  | "DUCT"
  | "GROUND_BUSBAR"
  | "PLC_COMPACT"
  | "PLC_MODULAR"
  | "PLC_BASE_RACK"
  | "SERVO_DRIVE"
  | "POWER_SUPPLY"
  | "TRAFO"
  | "MCB"
  | "MCCB"
  | "CONTACTOR"
  | "THERMAL_OVERLOAD"
  | "RELAY"
  | "SAFETY_RELAY"
  | "NOISE_FILTER"
  | "HUB_SWITCH"
  | "TERMINAL"
  | "SOCKET_OUTLET"
  | "HMI"
  | "EMERGENCY_STOP"
  | "PUSH_BUTTON"
  | "SELECTOR_SWITCH"
  | "KEY_SWITCH"
  | "PILOT_LAMP"
  | "BUZZER"
  | "MAIN_SWITCH"
  | "TOWER_LAMP"
  | "DIGITAL_METER"
  | "COOLING_FAN"
  | "GENERIC";

export interface SolidModelProfile {
  kind: SolidModelKind;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  zBaseMm: number;
  rearDepthMm: number;
  isDoorMounted: boolean;
  label: string;
}

export interface CadBuildOptions {
  wireframe?: boolean;
  showEdges?: boolean;
}

function getItemLabel(item: Pick<PanelLayoutItem, "tagLabel" | "partType" | "partName" | "name">): string {
  return (
    item.tagLabel ||
    item.partType ||
    item.partName ||
    item.name ||
    "PART"
  )
    .trim()
    .slice(0, 18);
}

export function getSolidModelProfile(item: PanelLayoutItem): SolidModelProfile {
  const w = Math.max(8, item.widthMm);
  const h = Math.max(8, item.heightMm);
  const spec = item.specificModel || "";
  const cat = item.category;
  const hay = `${spec} ${item.partType || ""} ${item.partName || ""} ${item.name || ""}`;
  const label = getItemLabel(item);

  if (item.type === "DIN_RAIL") {
    return {
      kind: "DIN_RAIL",
      widthMm: w,
      heightMm: h,
      depthMm: 7.5,
      zBaseMm: 0,
      rearDepthMm: 0,
      isDoorMounted: false,
      label: item.tagLabel || "DIN TS35",
    };
  }

  if (item.type === "DUCT_HORIZONTAL" || item.type === "DUCT_VERTICAL") {
    const parts = (item.profileSize || "").toLowerCase().split("x");
    const parsedDepth = Number(parts[1]);
    const depth =
      Number.isFinite(parsedDepth) && parsedDepth >= 25 && parsedDepth <= 100
        ? parsedDepth
        : 60;
    return {
      kind: "DUCT",
      widthMm: w,
      heightMm: h,
      depthMm: depth,
      zBaseMm: 0,
      rearDepthMm: 0,
      isDoorMounted: false,
      label: item.tagLabel || "DUCT",
    };
  }

  if (item.type === "GROUND_BUSBAR") {
    return {
      kind: "GROUND_BUSBAR",
      widthMm: w,
      heightMm: h,
      depthMm: 12,
      zBaseMm: 0,
      rearDepthMm: 0,
      isDoorMounted: false,
      label: item.tagLabel || "PE BAR",
    };
  }

  if (spec === "PLC_BASE_RACK") {
    return {
      kind: "PLC_BASE_RACK",
      widthMm: w,
      heightMm: h,
      depthMm: 14,
      zBaseMm: 0,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (spec.startsWith("PLC_") && spec !== "FX5_EXT") {
    return {
      kind: "PLC_MODULAR",
      widthMm: w,
      heightMm: h,
      depthMm: 90,
      zBaseMm: 14,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (spec === "SERVO_DRIVE_E_DFAS" || /SERVO|E-DFAS|MR-J|MINAS|ASDA|INVERTER|VFD/i.test(hay)) {
    return {
      kind: "SERVO_DRIVE",
      widthMm: w,
      heightMm: h,
      depthMm: 148,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "PLC" || /FX5U|FX3|CPU|PLC/i.test(hay)) {
    return {
      kind: "PLC_COMPACT",
      widthMm: w,
      heightMm: h,
      depthMm: 83,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (spec === "TRAFO_STEPDOWN") {
    return {
      kind: "TRAFO",
      widthMm: w,
      heightMm: h,
      depthMm: 95,
      zBaseMm: 0,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "POWER_SUPPLY" || spec.includes("S8VK")) {
    return {
      kind: "POWER_SUPPLY",
      widthMm: w,
      heightMm: h,
      depthMm: 108,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "MCCB") {
    return {
      kind: "MCCB",
      widthMm: w,
      heightMm: h,
      depthMm: 78,
      zBaseMm: 0,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "MCB") {
    return {
      kind: "MCB",
      widthMm: w,
      heightMm: h,
      depthMm: 72,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (spec === "THERMAL_OVERLOAD" || (spec !== "CONTACTOR_3P" && /LRD|OVERLOAD|\bTOR\b/i.test(hay))) {
    return {
      kind: "THERMAL_OVERLOAD",
      widthMm: w,
      heightMm: h,
      depthMm: 74,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "CONTACTOR" || spec === "CONTACTOR_3P" || /LC1D|CONTACTOR/i.test(hay)) {
    return {
      kind: "CONTACTOR",
      widthMm: w,
      heightMm: h,
      depthMm: 86,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "SAFETY_RELAY" || /G9SA|G9SE|XPS|SAFETY RELAY/i.test(hay)) {
    return {
      kind: "SAFETY_RELAY",
      widthMm: w,
      heightMm: h,
      depthMm: 76,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "RELAY" || /MY2|MY4|G2R|PYF|RELAY/i.test(hay)) {
    return {
      kind: "RELAY",
      widthMm: w,
      heightMm: h,
      depthMm: 62,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "NOISE_FILTER" || /RSAL|RTEN|FILTER/i.test(hay)) {
    return {
      kind: "NOISE_FILTER",
      widthMm: w,
      heightMm: h,
      depthMm: 46,
      zBaseMm: 0,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "HUB_SWITCH" || /MOXA|EDS-/i.test(hay)) {
    return {
      kind: "HUB_SWITCH",
      widthMm: w,
      heightMm: h,
      depthMm: 78,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "TERMINAL" || spec === "DIN_STOPPER") {
    return {
      kind: "TERMINAL",
      widthMm: w,
      heightMm: h,
      depthMm: 44,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (
    cat === "SOCKET_OUTLET" ||
    /UTICON|SOCKET|STOP KONTAK|SN[-\s]?0?16|FTK[-\s]?250/i.test(hay)
  ) {
    return {
      kind: "SOCKET_OUTLET",
      widthMm: w,
      heightMm: h,
      depthMm: 62,
      zBaseMm: 7.5,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "HMI") {
    return {
      kind: "HMI",
      widthMm: w,
      heightMm: h,
      depthMm: 10,
      zBaseMm: 0,
      rearDepthMm: 46,
      isDoorMounted: true,
      label,
    };
  }

  if (cat === "EMERGENCY_STOP") {
    return {
      kind: "EMERGENCY_STOP",
      widthMm: w,
      heightMm: h,
      depthMm: 34,
      zBaseMm: 0,
      rearDepthMm: 32,
      isDoorMounted: true,
      label,
    };
  }

  if (cat === "SELECTOR_SWITCH") {
    const isKey = spec.includes("KEY") || /KEY/i.test(hay);
    return {
      kind: isKey ? "KEY_SWITCH" : "SELECTOR_SWITCH",
      widthMm: w,
      heightMm: h,
      depthMm: 26,
      zBaseMm: 0,
      rearDepthMm: 30,
      isDoorMounted: true,
      label,
    };
  }

  if (cat === "MAIN_SWITCH") {
    return {
      kind: "MAIN_SWITCH",
      widthMm: w,
      heightMm: h,
      depthMm: 38,
      zBaseMm: 0,
      rearDepthMm: 36,
      isDoorMounted: true,
      label,
    };
  }

  if (cat === "PUSH_BUTTON") {
    return {
      kind: "PUSH_BUTTON",
      widthMm: w,
      heightMm: h,
      depthMm: 16,
      zBaseMm: 0,
      rearDepthMm: 30,
      isDoorMounted: true,
      label,
    };
  }

  if (cat === "PILOT_LAMP") {
    return {
      kind: "PILOT_LAMP",
      widthMm: w,
      heightMm: h,
      depthMm: 16,
      zBaseMm: 0,
      rearDepthMm: 30,
      isDoorMounted: true,
      label,
    };
  }

  if (cat === "BUZZER") {
    return {
      kind: "BUZZER",
      widthMm: w,
      heightMm: h,
      depthMm: 16,
      zBaseMm: 0,
      rearDepthMm: 30,
      isDoorMounted: true,
      label,
    };
  }

  if (cat === "TOWER_LAMP") {
    return {
      kind: "TOWER_LAMP",
      widthMm: w,
      heightMm: h,
      depthMm: 52,
      zBaseMm: 0,
      rearDepthMm: 0,
      isDoorMounted: false,
      label,
    };
  }

  if (cat === "METER_DISPLAY") {
    return {
      kind: "DIGITAL_METER",
      widthMm: w,
      heightMm: h,
      depthMm: 14,
      zBaseMm: 0,
      rearDepthMm: 62,
      isDoorMounted: true,
      label,
    };
  }

  if (cat === "FAN" || spec === "COOLING_FAN") {
    return {
      kind: "COOLING_FAN",
      widthMm: w,
      heightMm: h,
      depthMm: 22,
      zBaseMm: 0,
      rearDepthMm: 16,
      isDoorMounted: true,
      label,
    };
  }

  return {
    kind: "GENERIC",
    widthMm: w,
    heightMm: h,
    depthMm: 48,
    zBaseMm: 7.5,
    rearDepthMm: 0,
    isDoorMounted: false,
    label,
  };
}

export function addSolidWorksEdges(
  mesh: THREE.Mesh,
  color = 0x1e293b,
  thresholdAngle = 22
): THREE.LineSegments {
  const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const edgeMat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.72,
  });
  const lines = new THREE.LineSegments(edgesGeo, edgeMat);
  lines.raycast = () => {};
  mesh.add(lines);
  return lines;
}

export function buildCanvasFaceplateTexture(opts: {
  bg: string;
  title: string;
  subtitle?: string;
  accent?: string;
  textColor?: string;
  widthPx?: number;
  heightPx?: number;
  ledDisplayText?: string;
}): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const cw = opts.widthPx ?? 256;
  const ch = opts.heightPx ?? 256;
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = opts.bg;
  ctx.fillRect(0, 0, cw, ch);

  if (opts.accent) {
    ctx.fillStyle = opts.accent;
    ctx.fillRect(0, 0, cw, Math.max(10, Math.round(ch * 0.08)));
  }

  ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, cw - 4, ch - 4);

  if (opts.ledDisplayText) {
    ctx.fillStyle = "#090d16";
    ctx.fillRect(cw * 0.14, ch * 0.14, cw * 0.72, ch * 0.2);
    ctx.fillStyle = "#ef4444";
    ctx.font = `bold ${Math.round(ch * 0.13)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.ledDisplayText, cw / 2, ch * 0.24, cw * 0.66);
  }

  ctx.fillStyle = opts.textColor ?? "#f8fafc";
  ctx.font = `bold ${Math.round(Math.min(cw, ch) * 0.15)}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(opts.title, cw / 2, ch * (opts.ledDisplayText ? 0.56 : 0.46), cw * 0.86);

  if (opts.subtitle) {
    ctx.fillStyle = "rgba(148, 163, 184, 0.95)";
    ctx.font = `bold ${Math.round(Math.min(cw, ch) * 0.1)}px monospace`;
    ctx.fillText(opts.subtitle, cw / 2, ch * (opts.ledDisplayText ? 0.72 : 0.66), cw * 0.84);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeMat(
  color: number,
  wireframe: boolean,
  opts?: {
    metalness?: number;
    roughness?: number;
    transparent?: boolean;
    opacity?: number;
    emissive?: number;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    wireframe,
    metalness: opts?.metalness ?? 0.22,
    roughness: opts?.roughness ?? 0.48,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    emissive: opts?.emissive ?? 0x000000,
  });
}

function addSolidBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  zCenter: number,
  material: THREE.Material | THREE.Material[],
  opts: CadBuildOptions,
  edgeColor = 0x1e293b
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(Math.max(0.5, w), Math.max(0.5, h), Math.max(0.5, d));
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, zCenter);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (opts.showEdges !== false) {
    addSolidWorksEdges(mesh, edgeColor);
  }
  parent.add(mesh);
  return mesh;
}

function addSolidCylinder(
  parent: THREE.Group,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments: number,
  x: number,
  y: number,
  zCenter: number,
  material: THREE.Material,
  opts: CadBuildOptions,
  rotateAxis: "Z_AXIS" | "Y_AXIS" = "Z_AXIS",
  edgeColor = 0x1e293b
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(
    Math.max(0.25, radiusTop),
    Math.max(0.25, radiusBottom),
    Math.max(0.5, height),
    radialSegments
  );
  if (rotateAxis === "Z_AXIS") {
    geo.rotateX(Math.PI / 2);
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, zCenter);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (opts.showEdges !== false) {
    addSolidWorksEdges(mesh, edgeColor, 28);
  }
  parent.add(mesh);
  return mesh;
}

function addDinClipAndChassis(
  group: THREE.Group,
  w: number,
  h: number,
  zBase: number,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  if (zBase <= 0) return;
  const clipMat = makeMat(0x334155, wireframe, { roughness: 0.6 });
  const latchMat = makeMat(0x64748b, wireframe, { metalness: 0.4 });
  addSolidBox(
    group,
    Math.min(w * 0.72, w - 3),
    Math.min(h * 0.56, 36),
    zBase,
    0,
    0,
    zBase / 2,
    clipMat,
    opts
  );
  addSolidBox(
    group,
    Math.min(12, w * 0.45),
    6,
    2.5,
    0,
    -Math.min(h * 0.34, 21),
    1.25,
    latchMat,
    opts
  );
}

function createFrontStickerMaterialArray(
  baseMat: THREE.MeshStandardMaterial,
  faceOpts: Parameters<typeof buildCanvasFaceplateTexture>[0],
  wireframe: boolean
): THREE.Material | THREE.Material[] {
  const tex = buildCanvasFaceplateTexture(faceOpts);
  if (!tex) return baseMat;
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    wireframe,
    roughness: 0.42,
    metalness: 0.08,
  });
  return [baseMat, baseMat, baseMat, baseMat, frontMat, baseMat];
}

function buildDinRail3D(
  group: THREE.Group,
  w: number,
  h: number,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const isVertical = h > w;
  const length = isVertical ? h : w;
  const railW = isVertical ? w : h;
  const half = railW / 2;
  const inner = Math.max(4, half - 4.5);
  const t = 1.25;

  const shape = new THREE.Shape();
  shape.moveTo(-half, 7.5);
  shape.lineTo(-inner, 7.5);
  shape.lineTo(-inner, t);
  shape.lineTo(inner, t);
  shape.lineTo(inner, 7.5);
  shape.lineTo(half, 7.5);
  shape.lineTo(half, 7.5 - t);
  shape.lineTo(inner + t, 7.5 - t);
  shape.lineTo(inner + t, 0);
  shape.lineTo(-(inner + t), 0);
  shape.lineTo(-(inner + t), 7.5 - t);
  shape.lineTo(-half, 7.5 - t);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -length / 2);
  if (isVertical) {
    geo.rotateX(Math.PI / 2);
  } else {
    geo.rotateY(Math.PI / 2);
    geo.rotateX(Math.PI / 2);
  }

  const steelMat = makeMat(0xcbd5e1, wireframe, {
    metalness: 0.72,
    roughness: 0.3,
  });
  const railMesh = new THREE.Mesh(geo, steelMat);
  railMesh.castShadow = true;
  railMesh.receiveShadow = true;
  if (opts.showEdges !== false) {
    addSolidWorksEdges(railMesh, 0x334155);
  }
  group.add(railMesh);

  // Lubang slot oval mounting pada tulang belakang DIN rail
  const slotMat = makeMat(0x475569, wireframe, { roughness: 0.7 });
  const slotCount = Math.max(2, Math.floor((length - 20) / 36));
  const step = (length - 24) / Math.max(1, slotCount - 1);
  for (let i = 0; i < slotCount; i++) {
    const pos = -length / 2 + 12 + i * step;
    addSolidBox(
      group,
      isVertical ? 5 : 14,
      isVertical ? 14 : 5,
      1.6,
      isVertical ? 0 : pos,
      isVertical ? pos : 0,
      0.85,
      slotMat,
      opts
    );
  }
}

function buildDuct3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const isHoriz = w >= h;
  const length = isHoriz ? w : h;
  const span = isHoriz ? h : w;
  const wallT = 2.2;
  const bodyMat = makeMat(0x475569, wireframe, { roughness: 0.58, metalness: 0.1 });
  const lidMat = makeMat(0x64748b, wireframe, { roughness: 0.45, metalness: 0.12 });

  // Pelat dasar U-channel duct
  addSolidBox(group, w, h, 3, 0, 0, 1.5, bodyMat, opts);

  // Gigi-gigi berlubang (slotted fingers) di kedua dinding samping
  const finDepth = Math.max(12, depth - 6);
  const pitch = 14;
  const finCount = Math.max(2, Math.floor((length - 6) / pitch));
  const startOffset = -((finCount - 1) * pitch) / 2;

  for (let i = 0; i < finCount; i++) {
    const u = startOffset + i * pitch;
    for (const side of [-1, 1]) {
      const sPos = side * (span / 2 - wallT / 2);
      addSolidBox(
        group,
        isHoriz ? 5.5 : wallT,
        isHoriz ? wallT : 5.5,
        finDepth,
        isHoriz ? u : sPos,
        isHoriz ? sPos : u,
        3 + finDepth / 2,
        bodyMat,
        opts
      );
    }
  }

  // Tutup penutup PVC snap-on di puncak duct
  addSolidBox(group, w, h, 3.5, 0, 0, depth - 1.75, lidMat, opts);
}

function buildBusbar3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const standMat = makeMat(0x334155, wireframe, { roughness: 0.65 });
  const copperMat = makeMat(0xd97706, wireframe, { metalness: 0.78, roughness: 0.28 });
  const screwMat = makeMat(0xe2e8f0, wireframe, { metalness: 0.8, roughness: 0.25 });

  for (const sx of [-w * 0.38, w * 0.38]) {
    addSolidBox(group, 10, h, 6, sx, 0, 3, standMat, opts);
  }
  addSolidBox(group, w, Math.max(8, h * 0.7), depth - 6, 0, 0, 6 + (depth - 6) / 2, copperMat, opts);

  const bolts = Math.max(4, Math.min(10, Math.floor(w / 24)));
  for (let i = 0; i < bolts; i++) {
    const bx = -w * 0.4 + (i * (w * 0.8)) / Math.max(1, bolts - 1);
    addSolidCylinder(group, 2, 2, 3, 12, bx, 0, depth + 1, screwMat, opts);
  }
}

function buildMcb3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const poles = w >= 48 ? 3 : w >= 30 ? 2 : 1;
  const poleW = w / poles;
  const bodyMat = makeMat(0xf1f5f9, wireframe, { roughness: 0.42 });
  const noseMat = createFrontStickerMaterialArray(
    makeMat(0xffffff, wireframe, { roughness: 0.35 }),
    { bg: "#ffffff", accent: "#059669", title: label, subtitle: "400V~", textColor: "#0f172a" },
    wireframe
  );
  const toggleMat = makeMat(0x1e293b, wireframe, { roughness: 0.4 });
  const screwMat = makeMat(0xcbd5e1, wireframe, { metalness: 0.75, roughness: 0.25 });
  const winMat = makeMat(0xdc2626, wireframe, { roughness: 0.3 });

  // Profil bertingkat MCB: bodi belakang + bahu + hidung escutcheon 45mm
  addSolidBox(group, w, h, depth * 0.56, 0, 0, zBase + depth * 0.28, bodyMat, opts);
  addSolidBox(group, w - 0.5, h * 0.68, depth * 0.24, 0, 0, zBase + depth * 0.68, bodyMat, opts);
  addSolidBox(
    group,
    w - 1,
    h * 0.5,
    depth * 0.2,
    0,
    0,
    zBase + depth * 0.9,
    noseMat,
    opts
  );

  // Palang tuas toggle terkopel dan jendela status
  addSolidBox(
    group,
    w * 0.78,
    7,
    11,
    0,
    -h * 0.08,
    zBase + depth + 4.5,
    toggleMat,
    opts
  );
  addSolidBox(
    group,
    w * 0.6,
    3.5,
    1.5,
    0,
    h * 0.05,
    zBase + depth + 0.5,
    winMat,
    opts
  );

  // Sekrup klem atas & bawah per kutub
  for (let i = 0; i < poles; i++) {
    const px = -w / 2 + (i + 0.5) * poleW;
    addSolidCylinder(group, 2.8, 2.8, 4, 12, px, h * 0.36, zBase + depth * 0.57, screwMat, opts);
    addSolidCylinder(group, 2.8, 2.8, 4, 12, px, -h * 0.36, zBase + depth * 0.57, screwMat, opts);
  }
}

function buildMccb3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const bodyMat = makeMat(0x334155, wireframe, { roughness: 0.45 });
  const coverMat = createFrontStickerMaterialArray(
    makeMat(0xf8fafc, wireframe, { roughness: 0.38 }),
    { bg: "#f8fafc", accent: "#0f172a", title: label, subtitle: "MCCB", textColor: "#0f172a" },
    wireframe
  );
  const toggleMat = makeMat(0x0f172a, wireframe, { roughness: 0.35 });
  const screwMat = makeMat(0xe2e8f0, wireframe, { metalness: 0.8, roughness: 0.25 });

  addSolidBox(group, w, h, depth * 0.72, 0, 0, depth * 0.36, bodyMat, opts);
  addSolidBox(group, w - 4, h * 0.6, depth * 0.26, 0, 0, depth * 0.85, coverMat, opts);
  addSolidBox(group, w * 0.24, 14, 16, 0, 0, depth + 6, toggleMat, opts);

  for (const sx of [-w / 3, 0, w / 3]) {
    addSolidCylinder(group, 4.2, 4.2, 6, 14, sx, h * 0.39, depth * 0.74, screwMat, opts);
    addSolidCylinder(group, 4.2, 4.2, 6, 14, sx, -h * 0.39, depth * 0.74, screwMat, opts);
  }
}

function buildPlcCompact3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const bodyMat = makeMat(0xe2e8f0, wireframe, { roughness: 0.42 });
  const termMat = makeMat(0x1e293b, wireframe, { roughness: 0.55 });
  const bezelMat = createFrontStickerMaterialArray(
    makeMat(0x0f172a, wireframe, { roughness: 0.35 }),
    { bg: "#0f172a", accent: "#dc2626", title: label, subtitle: "PLC UNIT" },
    wireframe
  );
  const screwMat = makeMat(0xcbd5e1, wireframe, { metalness: 0.78, roughness: 0.22 });
  const rj45Mat = makeMat(0x334155, wireframe, { roughness: 0.4 });
  const ledGreen = makeMat(0x22c55e, wireframe, { emissive: 0x15803d });

  addSolidBox(group, w, h, depth * 0.74, 0, 0, zBase + depth * 0.37, bodyMat, opts);
  // Bank terminal atas & bawah dengan cover pelindung
  addSolidBox(group, w - 4, h * 0.24, depth * 0.2, 0, h * 0.35, zBase + depth * 0.84, termMat, opts);
  addSolidBox(group, w - 4, h * 0.24, depth * 0.2, 0, -h * 0.35, zBase + depth * 0.84, termMat, opts);
  // Bay kontrol gelap tengah + port Ethernet + LED status
  addSolidBox(group, w - 3, h * 0.44, depth * 0.26, 0, 0, zBase + depth * 0.87, bezelMat, opts);
  addSolidBox(group, 11, 11, 5, -w * 0.32, 0, zBase + depth + 1.5, rj45Mat, opts);
  addSolidCylinder(group, 1.4, 1.4, 2, 10, -w * 0.14, h * 0.08, zBase + depth + 0.5, ledGreen, opts);

  const screws = Math.max(5, Math.min(12, Math.floor((w - 14) / 10)));
  for (let i = 0; i < screws; i++) {
    const sx = -(w - 16) / 2 + (i * (w - 16)) / Math.max(1, screws - 1);
    addSolidCylinder(group, 1.8, 1.8, 2.5, 10, sx, h * 0.35, zBase + depth * 0.94, screwMat, opts);
    addSolidCylinder(group, 1.8, 1.8, 2.5, 10, sx, -h * 0.35, zBase + depth * 0.94, screwMat, opts);
  }
}

function buildPlcModular3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const mat = createFrontStickerMaterialArray(
    makeMat(0x1e293b, wireframe, { roughness: 0.4 }),
    { bg: "#1e293b", accent: "#dc2626", title: label, subtitle: "MOD" },
    wireframe
  );
  const latchMat = makeMat(0x475569, wireframe, { roughness: 0.5 });
  const plugMat = makeMat(0x059669, wireframe, { roughness: 0.45 });
  addSolidBox(group, w, h, depth, 0, 0, zBase + depth / 2, mat, opts);
  addSolidBox(group, w * 0.75, 10, 4, 0, h * 0.44, zBase + depth + 2, latchMat, opts);
  addSolidBox(group, w * 0.56, 18, 8, 0, -h * 0.18, zBase + depth + 3, plugMat, opts);
}

function buildServoDrive3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const heatsinkMat = makeMat(0x94a3b8, wireframe, { metalness: 0.75, roughness: 0.32 });
  const bodyMat = createFrontStickerMaterialArray(
    makeMat(0x1e293b, wireframe, { roughness: 0.42 }),
    {
      bg: "#0f172a",
      accent: "#38bdf8",
      title: label,
      subtitle: "SERVO",
      ledDisplayText: "8.8.8.8",
    },
    wireframe
  );
  const shieldMat = makeMat(0xcbd5e1, wireframe, { metalness: 0.78, roughness: 0.25 });
  const termMat = makeMat(0x047857, wireframe, { roughness: 0.45 });
  const screwMat = makeMat(0xe2e8f0, wireframe, { metalness: 0.8, roughness: 0.22 });

  // Sirip pendingin heatsink aluminium nyata di bagian belakang servo
  const hsDepth = Math.min(34, depth * 0.24);
  addSolidBox(group, w, h, 6, 0, 0, zBase + 3, heatsinkMat, opts);
  const finCount = Math.max(5, Math.min(10, Math.floor(w / 5)));
  const finPitch = (w - 4) / Math.max(1, finCount - 1);
  for (let i = 0; i < finCount; i++) {
    addSolidBox(
      group,
      2,
      h - 2,
      hsDepth - 6,
      -(w - 4) / 2 + i * finPitch,
      0,
      zBase + 6 + (hsDepth - 6) / 2,
      heatsinkMat,
      opts
    );
  }

  // Bodi utama + layar 7-segmen + konektor CN3/CN1/CN2 bertingkat
  const mainD = depth - hsDepth;
  addSolidBox(group, w, h, mainD, 0, 0, zBase + hsDepth + mainD / 2, bodyMat, opts);
  for (const cy of [h * 0.08, -h * 0.08, -h * 0.22]) {
    addSolidBox(group, w * 0.48, 12, 7, 0, cy, zBase + depth + 3.5, shieldMat, opts);
  }
  addSolidBox(group, w * 0.76, h * 0.14, 10, 0, -h * 0.38, zBase + depth + 4, termMat, opts);
  addSolidCylinder(group, 2, 2, 3, 10, -w * 0.25, -h * 0.46, zBase + depth + 1, screwMat, opts);
}

function buildPowerSupply3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const bodyMat = createFrontStickerMaterialArray(
    makeMat(0x1e293b, wireframe, { metalness: 0.3, roughness: 0.42 }),
    { bg: "#0f172a", accent: "#0284c7", title: label, subtitle: "24VDC" },
    wireframe
  );
  const trimMat = makeMat(0xfacc15, wireframe, { roughness: 0.35 });
  const ledMat = makeMat(0x22c55e, wireframe, { emissive: 0x15803d });
  const termMat = makeMat(0x0f172a, wireframe, { roughness: 0.5 });
  const screwMat = makeMat(0xd1d5db, wireframe, { metalness: 0.75, roughness: 0.25 });

  // Bodi belakang SMPS & bagian atas bersudut ramping
  addSolidBox(group, w, h, depth * 0.78, 0, 0, zBase + depth * 0.39, bodyMat, opts);
  addSolidBox(group, w - 1, h * 0.65, depth * 0.22, 0, h * 0.04, zBase + depth * 0.89, bodyMat, opts);
  // LED DC ON & Trimmer V.ADJ kuning
  addSolidCylinder(group, 1.8, 1.8, 2.2, 12, -w * 0.22, -h * 0.14, zBase + depth + 0.6, ledMat, opts);
  addSolidCylinder(group, 2.8, 2.8, 3, 14, w * 0.22, -h * 0.14, zBase + depth + 1.2, trimMat, opts);
  // Terminal strip terbenam bawah
  addSolidBox(group, w - 2, h * 0.24, depth * 0.16, 0, -h * 0.36, zBase + depth * 0.86, termMat, opts);
  const tCount = w >= 42 ? 5 : 4;
  for (let i = 0; i < tCount; i++) {
    const sx = -(w - 10) / 2 + (i * (w - 10)) / Math.max(1, tCount - 1);
    addSolidCylinder(group, 2, 2, 3, 10, sx, -h * 0.36, zBase + depth * 0.94, screwMat, opts);
  }
}

function buildTrafo3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const ironMat = makeMat(0x64748b, wireframe, { metalness: 0.65, roughness: 0.4 });
  const copperMat = makeMat(0xb45309, wireframe, { metalness: 0.7, roughness: 0.32 });
  const capMat = createFrontStickerMaterialArray(
    makeMat(0x1e293b, wireframe, { roughness: 0.5 }),
    { bg: "#1e293b", title: label, subtitle: "TRAFO" },
    wireframe
  );
  addSolidBox(group, w, h - 10, depth * 0.45, 0, 0, depth * 0.225, ironMat, opts);
  addSolidBox(group, w * 0.72, h * 0.68, depth * 0.52, 0, 0, depth * 0.71, copperMat, opts);
  addSolidBox(group, w * 0.85, 16, 18, 0, h * 0.42, depth * 0.78, capMat, opts);
  addSolidBox(group, w * 0.85, 16, 18, 0, -h * 0.42, depth * 0.78, capMat, opts);
}

function buildContactor3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const baseMat = makeMat(0x334155, wireframe, { roughness: 0.5 });
  const frontMat = createFrontStickerMaterialArray(
    makeMat(0xf8fafc, wireframe, { roughness: 0.38 }),
    { bg: "#f8fafc", accent: "#10b981", title: label, subtitle: "CONTACTOR", textColor: "#0f172a" },
    wireframe
  );
  const plungerMat = makeMat(0x1e293b, wireframe, { roughness: 0.35 });
  const screwMat = makeMat(0xcbd5e1, wireframe, { metalness: 0.75, roughness: 0.25 });

  addSolidBox(group, w, h, depth * 0.65, 0, 0, zBase + depth * 0.325, baseMat, opts);
  addSolidBox(group, w - 3, h * 0.54, depth * 0.35, 0, 0, zBase + depth * 0.825, frontMat, opts);
  addSolidBox(group, w * 0.48, h * 0.18, 5, 0, 0, zBase + depth + 2, plungerMat, opts);
  for (let i = 0; i < 4; i++) {
    const sx = -(w - 10) / 2 + (i * (w - 10)) / 3;
    addSolidCylinder(group, 2, 2, 3, 10, sx, h * 0.36, zBase + depth * 0.66, screwMat, opts);
    addSolidCylinder(group, 2, 2, 3, 10, sx, -h * 0.36, zBase + depth * 0.66, screwMat, opts);
  }
}

function buildOverload3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const bodyMat = createFrontStickerMaterialArray(
    makeMat(0x334155, wireframe, { roughness: 0.45 }),
    { bg: "#334155", accent: "#2563eb", title: label, subtitle: "OVERLOAD" },
    wireframe
  );
  const copperMat = makeMat(0xd97706, wireframe, { metalness: 0.78, roughness: 0.28 });
  const resetMat = makeMat(0x2563eb, wireframe, { roughness: 0.35 });
  const stopMat = makeMat(0xdc2626, wireframe, { roughness: 0.35 });
  const dialMat = makeMat(0xe2e8f0, wireframe, { roughness: 0.3 });

  addSolidBox(group, w, h - 8, depth, 0, -4, zBase + depth / 2, bodyMat, opts);
  for (const px of [-w * 0.3, 0, w * 0.3]) {
    addSolidBox(group, 3.2, 10, 8, px, h / 2 - 2, zBase + depth * 0.65, copperMat, opts);
  }
  addSolidCylinder(group, 5.5, 5.5, 4, 16, -w * 0.22, 4, zBase + depth + 2, dialMat, opts);
  addSolidCylinder(group, 3.6, 3.6, 7, 14, w * 0.14, 6, zBase + depth + 3.5, resetMat, opts);
  addSolidBox(group, 6, 8, 5, w * 0.32, 6, zBase + depth + 2.5, stopMat, opts);
}

function buildRelay3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const socketMat = makeMat(0x1e293b, wireframe, { roughness: 0.55 });
  const screwMat = makeMat(0xcbd5e1, wireframe, { metalness: 0.78, roughness: 0.24 });
  const hoodMat = makeMat(0xe0f2fe, wireframe, {
    transparent: !wireframe,
    opacity: wireframe ? 1 : 0.34,
    roughness: 0.12,
    metalness: 0.08,
  });
  const coilMat = makeMat(0xb45309, wireframe, { metalness: 0.72, roughness: 0.3 });
  const brassMat = makeMat(0xf59e0b, wireframe, { metalness: 0.75, roughness: 0.28 });
  const clipMat = makeMat(0x94a3b8, wireframe, { metalness: 0.8, roughness: 0.25 });

  // Soket PYF dasar
  addSolidBox(group, w, h, 22, 0, 0, zBase + 11, socketMat, opts);
  const cols = w >= 26 ? 4 : 2;
  for (let i = 0; i < cols; i++) {
    const sx = -(w - 8) / 2 + (i * (w - 8)) / Math.max(1, cols - 1);
    addSolidCylinder(group, 1.8, 1.8, 2.5, 10, sx, h * 0.38, zBase + 22.5, screwMat, opts);
    addSolidCylinder(group, 1.8, 1.8, 2.5, 10, sx, -h * 0.38, zBase + 22.5, screwMat, opts);
  }

  // Jeroan relay di dalam tutup polikarbonat (kumparan tembaga + kontak kuningan)
  const relW = Math.max(6, w * 0.78);
  const relH = Math.max(10, h * 0.54);
  const relD = depth - 22;
  addSolidCylinder(
    group,
    Math.min(relW * 0.28, 6.5),
    Math.min(relW * 0.28, 6.5),
    relD * 0.65,
    16,
    0,
    -relH * 0.15,
    zBase + 22 + relD * 0.38,
    coilMat,
    opts
  );
  addSolidBox(group, relW * 0.55, 6, relD * 0.55, 0, relH * 0.2, zBase + 22 + relD * 0.42, brassMat, opts);

  // Tutup transparan relay + kawat klip penahan
  addSolidBox(group, relW, relH, relD, 0, 0, zBase + 22 + relD / 2, hoodMat, opts, 0x38bdf8);
  for (const side of [-1, 1]) {
    addSolidBox(group, 1.2, relH * 0.85, relD + 3, side * (relW / 2 + 1), 0, zBase + 22 + relD / 2, clipMat, opts);
  }
  if (!label) {
    // Label disimpan via metadata
  }
}

function buildSafetyRelay3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const bodyMat = createFrontStickerMaterialArray(
    makeMat(0xfacc15, wireframe, { roughness: 0.42 }),
    { bg: "#facc15", accent: "#dc2626", title: label, subtitle: "SAFETY", textColor: "#0f172a" },
    wireframe
  );
  const plugMat = makeMat(0x15803d, wireframe, { roughness: 0.45 });
  addSolidBox(group, w, h, depth, 0, 0, zBase + depth / 2, bodyMat, opts);
  addSolidBox(group, w - 2, 12, 14, 0, h * 0.4, zBase + depth - 5, plugMat, opts);
  addSolidBox(group, w - 2, 12, 14, 0, -h * 0.4, zBase + depth - 5, plugMat, opts);
}

function buildNoiseFilter3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const metalMat = createFrontStickerMaterialArray(
    makeMat(0xcbd5e1, wireframe, { metalness: 0.72, roughness: 0.3 }),
    { bg: "#cbd5e1", accent: "#0f172a", title: label, subtitle: "EMI FILTER", textColor: "#0f172a" },
    wireframe
  );
  const termMat = makeMat(0x1e293b, wireframe, { roughness: 0.5 });
  const brassMat = makeMat(0xd97706, wireframe, { metalness: 0.75, roughness: 0.3 });

  addSolidBox(group, w, h - 4, 2.5, 0, 0, 1.25, metalMat, opts);
  addSolidBox(group, w - 6, h - 10, depth - 2.5, 0, 0, 2.5 + (depth - 2.5) / 2, metalMat, opts);
  addSolidBox(group, w - 8, 12, 18, 0, h * 0.38, depth * 0.65, termMat, opts);
  addSolidBox(group, w - 8, 12, 18, 0, -h * 0.38, depth * 0.65, termMat, opts);
  addSolidCylinder(group, 2.5, 2.5, 5, 12, w * 0.3, -h * 0.42, 4, brassMat, opts);
}

function buildHubSwitch3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const bodyMat = createFrontStickerMaterialArray(
    makeMat(0x1e293b, wireframe, { metalness: 0.45, roughness: 0.38 }),
    { bg: "#1e293b", accent: "#0284c7", title: label, subtitle: "ETHERNET" },
    wireframe
  );
  const jackMat = makeMat(0x090d16, wireframe, { roughness: 0.4 });
  const rimMat = makeMat(0x94a3b8, wireframe, { metalness: 0.7, roughness: 0.3 });

  addSolidBox(group, w, h, depth, 0, 0, zBase + depth / 2, bodyMat, opts);
  for (let i = 0; i < 5; i++) {
    const jy = h * 0.28 - i * (h * 0.14);
    addSolidBox(group, w * 0.56, 10, 4, w * 0.08, jy, zBase + depth + 1, rimMat, opts);
    addSolidBox(group, w * 0.42, 7.5, 3, w * 0.08, jy, zBase + depth + 2, jackMat, opts);
  }
}

function buildTerminal3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  item: PanelLayoutItem,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);
  const isStopper = item.specificModel === "DIN_STOPPER";
  const isTwoStep = item.specificModel === "TERMINAL_2STEP";
  const slices = isStopper ? 1 : Math.max(1, Math.min(12, Math.floor(w / 6)));
  const sliceW = w / slices;
  const screwMat = makeMat(0xe2e8f0, wireframe, { metalness: 0.75, roughness: 0.25 });

  for (let i = 0; i < slices; i++) {
    const sx = -w / 2 + (i + 0.5) * sliceW;
    const hex = isStopper
      ? 0x64748b
      : slices >= 4 && i === slices - 1
        ? 0x84cc16
        : slices >= 5 && i === slices - 2
          ? 0x60a5fa
          : i % 2 === 0
            ? 0xcbd5e1
            : 0xe2e8f0;
    const sMat = makeMat(hex, wireframe, { roughness: 0.48 });

    addSolidBox(group, sliceW - 0.3, h, depth * 0.75, sx, 0, zBase + depth * 0.375, sMat, opts);
    if (isTwoStep) {
      addSolidBox(group, sliceW - 0.3, h * 0.55, depth * 0.25, sx, 0, zBase + depth * 0.875, sMat, opts);
    } else {
      addSolidBox(group, sliceW - 0.3, h * 0.34, depth * 0.25, sx, 0, zBase + depth * 0.875, sMat, opts);
    }
    addSolidCylinder(group, 1.5, 1.5, 2.5, 10, sx, h * 0.3, zBase + depth * 0.78, screwMat, opts);
    addSolidCylinder(group, 1.5, 1.5, 2.5, 10, sx, -h * 0.3, zBase + depth * 0.78, screwMat, opts);
  }
}

function buildSocketOutlet3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  zBase: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(group, w, h, zBase, wireframe, opts);

  const rearBodyMat = makeMat(0xe5e7e2, wireframe, { roughness: 0.42 });
  const shoulderMat = makeMat(0xdcdfd9, wireframe, { roughness: 0.46 });
  const frontMat = makeMat(0xf4f5f0, wireframe, { roughness: 0.36 });
  const boreMat = makeMat(0x0f172a, wireframe, { roughness: 0.65 });
  const screwMat = makeMat(0xcbd5e1, wireframe, { metalness: 0.78, roughness: 0.24 });
  const chromeMat = makeMat(0xcbd5e1, wireframe, { metalness: 0.85, roughness: 0.2 });
  const latchMat = makeMat(0x2563eb, wireframe, { roughness: 0.4 });

  // Klip biru pelepas DIN rail di bagian tengah bawah
  addSolidBox(group, 8, 6, 4, 0, -h / 2 - 2, 2.5, latchMat, opts);

  // Bodi utama polyamide belakang (modular 45 x 75mm)
  const rearD = Math.max(18, depth * 0.55);
  const shD = 8;
  const frontD = Math.max(12, depth - rearD - shD);
  addSolidBox(group, w, h, rearD, 0, 0, zBase + rearD / 2, rearBodyMat, opts);

  // Bahu terminal atas (1 sekrup PE di kiri + silkscreen merek FORT/tag di kanan)
  const shZ = zBase + rearD + shD / 2;
  const topShH = h * 0.2;
  const topTag =
    /^(SOCKET|SN-16|FTK-250|STOP)/i.test(label) ? "FORT" : label.slice(0, 8);
  const topSilkMat = createFrontStickerMaterialArray(
    shoulderMat,
    {
      bg: "#dcdfd9",
      title: `  ${topTag}`,
      textColor: "#0f172a",
      widthPx: 256,
      heightPx: 128,
    },
    wireframe
  );
  addSolidBox(group, w, topShH, shD, 0, h * 0.4, shZ, topSilkMat, opts);
  addSolidCylinder(group, 3.8, 3.8, 2.5, 16, -w * 0.22, h * 0.4, zBase + rearD + shD - 0.5, boreMat, opts);
  addSolidCylinder(group, 2.3, 2.3, 3.2, 12, -w * 0.22, h * 0.4, zBase + rearD + shD, screwMat, opts);

  // Bahu terminal bawah (2 lubang terowongan sekrup L & N)
  addSolidBox(group, w, topShH, shD, 0, -h * 0.4, shZ, shoulderMat, opts);
  for (const sx of [-w * 0.22, w * 0.22]) {
    addSolidCylinder(group, 3.8, 3.8, 2.5, 16, sx, -h * 0.4, zBase + rearD + shD - 0.5, boreMat, opts);
    addSolidCylinder(group, 2.3, 2.3, 3.2, 12, sx, -h * 0.4, zBase + rearD + shD, screwMat, opts);
  }

  // Blok tengah 45x45mm menonjol depan dengan SUMUR LINGKARAN SCHUKO BERLUBANG NYATA
  const midH = h * 0.6;
  const r = Math.min(w * 0.4, h * 0.26);
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-w / 2, -midH / 2);
  wallShape.lineTo(w / 2, -midH / 2);
  wallShape.lineTo(w / 2, midH / 2);
  wallShape.lineTo(-w / 2, midH / 2);
  wallShape.closePath();

  const holePath = new THREE.Path();
  holePath.absarc(0, 0, r, 0, Math.PI * 2, true);
  wallShape.holes.push(holePath);

  const shroudGeo = new THREE.ExtrudeGeometry(wallShape, {
    depth: frontD,
    bevelEnabled: false,
    curveSegments: 28,
  });
  const shroudZStart = zBase + rearD + shD;
  const shroudMesh = new THREE.Mesh(shroudGeo, frontMat);
  shroudMesh.position.set(0, 0, shroudZStart);
  shroudMesh.castShadow = true;
  shroudMesh.receiveShadow = true;
  if (opts.showEdges !== false) {
    addSolidWorksEdges(shroudMesh, 0x1e293b);
  }
  group.add(shroudMesh);

  // Pelat dasar sumur Schuko + lubang pin horizontal + sekrup tengah + klip arde krom
  addSolidCylinder(group, r + 0.5, r + 0.5, 1.5, 24, 0, 0, shroudZStart + 0.5, shoulderMat, opts);
  addSolidCylinder(group, r * 0.14, r * 0.14, 2.5, 12, -r * 0.45, 0, shroudZStart + 1.2, boreMat, opts);
  addSolidCylinder(group, r * 0.14, r * 0.14, 2.5, 12, r * 0.45, 0, shroudZStart + 1.2, boreMat, opts);
  addSolidCylinder(group, 1.4, 1.4, 2.2, 10, 0, 0, shroudZStart + 1.4, screwMat, opts);

  const earthLen = Math.max(8, frontD * 0.72);
  for (const side of [-1, 1]) {
    addSolidBox(
      group,
      4.5,
      2.2,
      earthLen,
      0,
      side * (r - 1.3),
      shroudZStart + 2 + earthLen / 2,
      chromeMat,
      opts
    );
    addSolidBox(
      group,
      2.2,
      4.5,
      earthLen * 0.8,
      side * (r - 0.9),
      0,
      shroudZStart + 2 + earthLen * 0.4,
      shoulderMat,
      opts
    );
  }
}

function buildHmi3D(
  group: THREE.Group,
  w: number,
  h: number,
  depth: number,
  rearDepth: number,
  label: string,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const rearMat = makeMat(0x334155, wireframe, { metalness: 0.55, roughness: 0.38 });
  const bezelMat = makeMat(0x1e293b, wireframe, { roughness: 0.32, metalness: 0.25 });
  const screenMat = createFrontStickerMaterialArray(
    makeMat(0x0f172a, wireframe, { roughness: 0.2 }),
    { bg: "#0f172a", accent: "#1d4ed8", title: label, subtitle: "TOUCH HMI" },
    wireframe
  );

  // Rumah bodi belakang aluminium menembus ke dalam pintu (-Z)
  addSolidBox(group, w - 16, h - 16, rearDepth, 0, 0, -rearDepth / 2, rearMat, opts);
  // Bezel depan di luar pintu (+Z)
  addSolidBox(group, w, h, depth, 0, 0, depth / 2, bezelMat, opts);
  addSolidBox(group, w - 18, h - 18, 2.5, 0, 2, depth + 0.5, screenMat, opts);
}

function buildDoorPilot3D(
  group: THREE.Group,
  profile: SolidModelProfile,
  item: PanelLayoutItem,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const { widthMm: w, heightMm: h, depthMm: depth, rearDepthMm: rearDepth, kind, label } = profile;
  const r = Math.min(w, h) * 0.42;
  const chromeMat = makeMat(0x94a3b8, wireframe, { metalness: 0.72, roughness: 0.28 });
  const rearMat = makeMat(0x15803d, wireframe, { roughness: 0.45 });
  const nutMat = makeMat(0x334155, wireframe, { roughness: 0.5 });

  // Bodi blok kontak & mur pengikat di sisi belakang pintu (-Z)
  if (rearDepth > 0) {
    addSolidCylinder(group, r * 0.62, r * 0.62, 10, 18, 0, 0, -5, nutMat, opts);
    addSolidBox(
      group,
      Math.max(16, w * 0.65),
      Math.max(18, h * 0.68),
      Math.max(10, rearDepth - 10),
      0,
      0,
      -(10 + (rearDepth - 10) / 2),
      rearMat,
      opts
    );
  }

  if (kind === "MAIN_SWITCH") {
    const yellowMat = makeMat(0xfacc15, wireframe, { roughness: 0.35 });
    const redMat = makeMat(0xdc2626, wireframe, { roughness: 0.35 });
    addSolidBox(group, w, h, 10, 0, 0, 5, yellowMat, opts);
    addSolidCylinder(group, r * 0.65, r * 0.72, 14, 24, 0, 0, 17, redMat, opts);
    const handle = addSolidBox(group, 10, r * 1.4, 14, 0, 0, depth - 7, redMat, opts);
    handle.rotation.z = -Math.PI / 5;
    return;
  }

  if (kind === "DIGITAL_METER") {
    const faceMat = createFrontStickerMaterialArray(
      makeMat(0x1e293b, wireframe, { roughness: 0.35 }),
      { bg: "#020617", title: label, ledDisplayText: "24.0 V" },
      wireframe
    );
    addSolidBox(group, w, h, depth, 0, 0, depth / 2, faceMat, opts);
    return;
  }

  if (kind === "TOWER_LAMP") {
    const baseMat = makeMat(0x1e293b, wireframe, { roughness: 0.45 });
    addSolidCylinder(group, r * 0.75, r * 0.8, 10, 20, 0, 0, 5, baseMat, opts);
    addSolidCylinder(group, r * 0.68, r * 0.68, 12, 20, 0, 0, 16, makeMat(0x22c55e, wireframe, { roughness: 0.25 }), opts);
    addSolidCylinder(group, r * 0.68, r * 0.68, 12, 20, 0, 0, 28, makeMat(0xfacc15, wireframe, { roughness: 0.25 }), opts);
    addSolidCylinder(group, r * 0.68, r * 0.68, 12, 20, 0, 0, 40, makeMat(0xef4444, wireframe, { roughness: 0.25 }), opts);
    addSolidCylinder(group, r * 0.7, r * 0.68, 6, 20, 0, 0, 49, baseMat, opts);
    return;
  }

  if (kind === "EMERGENCY_STOP") {
    const yellowMat = makeMat(0xfacc15, wireframe, { roughness: 0.35 });
    const redCap = makeMat(0xdc2626, wireframe, { roughness: 0.28 });
    addSolidCylinder(group, r * 1.05, r * 1.05, 4, 24, 0, 0, 2, yellowMat, opts);
    addSolidCylinder(group, r * 0.55, r * 0.62, 16, 24, 0, 0, 12, chromeMat, opts);
    addSolidCylinder(group, r * 0.85, r * 0.74, 14, 28, 0, 0, depth - 7, redCap, opts);
    return;
  }

  if (kind === "SELECTOR_SWITCH" || kind === "KEY_SWITCH") {
    const blackMat = makeMat(0x1e293b, wireframe, { roughness: 0.38 });
    addSolidCylinder(group, r * 0.9, r * 0.95, 7, 24, 0, 0, 3.5, chromeMat, opts);
    addSolidCylinder(group, r * 0.72, r * 0.75, 8, 24, 0, 0, 11, blackMat, opts);
    const wing = addSolidBox(
      group,
      kind === "KEY_SWITCH" ? 5 : 8,
      r * 1.45,
      12,
      0,
      0,
      depth - 6,
      kind === "KEY_SWITCH" ? chromeMat : blackMat,
      opts
    );
    wing.rotation.z = kind === "KEY_SWITCH" ? 0 : -Math.PI / 6;
    return;
  }

  const model = item.specificModel || "";
  let capHex = 0x22c55e;
  if (model.includes("RED") || model.includes("STOP")) capHex = 0xef4444;
  else if (model.includes("YELLOW") || model.includes("RESET")) capHex = 0xfacc15;
  else if (model.includes("BLUE")) capHex = 0x2563eb;
  else if (model.includes("WHITE")) capHex = 0xf8fafc;
  else if (model.includes("BLACK") || kind === "BUZZER") capHex = 0x1e293b;
  else if (model.includes("ORANGE")) capHex = 0xf97316;

  addSolidCylinder(group, r * 0.9, r * 0.95, 7, 24, 0, 0, 3.5, chromeMat, opts);
  addSolidCylinder(
    group,
    r * 0.66,
    r * 0.72,
    depth - 7,
    24,
    0,
    0,
    7 + (depth - 7) / 2,
    makeMat(capHex, wireframe, {
      roughness: kind === "PILOT_LAMP" ? 0.2 : 0.38,
      emissive: kind === "PILOT_LAMP" ? capHex : 0x000000,
    }),
    opts
  );
}

function buildCoolingFan3D(
  group: THREE.Group,
  profile: SolidModelProfile,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  const { widthMm: w, heightMm: h, depthMm: depth, rearDepthMm: rearDepth } = profile;
  const spec = getFanCutoutSpec(Math.max(w, h));
  const scaleF = Math.min(w, h) / Math.max(1, spec.nominalSizeMm);
  const rOut = Math.min((spec.cutoutDiaMm / 2) * scaleF, Math.min(w, h) * 0.44);
  const frameMat = makeMat(0x1e293b, wireframe, { roughness: 0.45 });
  const bladeMat = makeMat(0x475569, wireframe, { roughness: 0.35 });

  // Rumah motor di belakang pelat + bingkai louver depan
  addSolidCylinder(group, rOut, rOut, rearDepth, 24, 0, 0, -rearDepth / 2, frameMat, opts);
  addSolidBox(group, w, h, depth * 0.45, 0, 0, depth * 0.225, frameMat, opts);
  addSolidCylinder(group, rOut * 0.3, rOut * 0.3, depth * 0.7, 16, 0, 0, depth * 0.35, bladeMat, opts);

  for (let i = 0; i < 7; i++) {
    const angle = (i * Math.PI * 2) / 7;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(rOut * 0.28, rOut * 0.65, 3),
      bladeMat
    );
    blade.position.set(
      Math.cos(angle) * rOut * 0.56,
      Math.sin(angle) * rOut * 0.56,
      depth * 0.42
    );
    blade.rotation.z = angle + Math.PI / 2;
    blade.rotation.y = 0.35;
    if (opts.showEdges !== false) addSolidWorksEdges(blade, 0x0f172a);
    group.add(blade);
  }
}

function buildGeneric3D(
  group: THREE.Group,
  profile: SolidModelProfile,
  wireframe: boolean,
  opts: CadBuildOptions
) {
  addDinClipAndChassis(
    group,
    profile.widthMm,
    profile.heightMm,
    profile.zBaseMm,
    wireframe,
    opts
  );
  const bodyMat = createFrontStickerMaterialArray(
    makeMat(0xe2e8f0, wireframe, { roughness: 0.42 }),
    {
      bg: "#f1f5f9",
      accent: "#334155",
      title: profile.label,
      subtitle: `${Math.round(profile.widthMm)}×${Math.round(profile.heightMm)}`,
      textColor: "#0f172a",
    },
    wireframe
  );
  addSolidBox(
    group,
    profile.widthMm,
    profile.heightMm,
    profile.depthMm,
    0,
    0,
    profile.zBaseMm + profile.depthMm / 2,
    bodyMat,
    opts
  );
}

/**
 * Membangun model CAD 3D solid bertingkat (SolidWorks style) untuk setiap komponen panel listrik.
 */
export function buildPanelItem3DGroup(
  item: PanelLayoutItem,
  options: CadBuildOptions = {}
): THREE.Group {
  const opts: CadBuildOptions = {
    wireframe: options.wireframe ?? false,
    showEdges: options.showEdges ?? true,
  };
  const wf = Boolean(opts.wireframe);
  const profile = getSolidModelProfile(item);
  const group = new THREE.Group();
  group.userData = { itemId: item.id, kind: profile.kind, profile };

  switch (profile.kind) {
    case "DIN_RAIL":
      buildDinRail3D(group, profile.widthMm, profile.heightMm, wf, opts);
      break;
    case "DUCT":
      buildDuct3D(group, profile.widthMm, profile.heightMm, profile.depthMm, wf, opts);
      break;
    case "GROUND_BUSBAR":
      buildBusbar3D(group, profile.widthMm, profile.heightMm, profile.depthMm, wf, opts);
      break;
    case "PLC_COMPACT":
      buildPlcCompact3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "PLC_MODULAR":
    case "PLC_BASE_RACK":
      buildPlcModular3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "SERVO_DRIVE":
      buildServoDrive3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "POWER_SUPPLY":
      buildPowerSupply3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "TRAFO":
      buildTrafo3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.label, wf, opts);
      break;
    case "MCB":
      buildMcb3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "MCCB":
      buildMccb3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.label, wf, opts);
      break;
    case "CONTACTOR":
      buildContactor3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "THERMAL_OVERLOAD":
      buildOverload3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "RELAY":
      buildRelay3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "SAFETY_RELAY":
      buildSafetyRelay3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "NOISE_FILTER":
      buildNoiseFilter3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.label, wf, opts);
      break;
    case "HUB_SWITCH":
      buildHubSwitch3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "TERMINAL":
      buildTerminal3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, item, wf, opts);
      break;
    case "SOCKET_OUTLET":
      buildSocketOutlet3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.zBaseMm, profile.label, wf, opts);
      break;
    case "HMI":
      buildHmi3D(group, profile.widthMm, profile.heightMm, profile.depthMm, profile.rearDepthMm, profile.label, wf, opts);
      break;
    case "EMERGENCY_STOP":
    case "PUSH_BUTTON":
    case "SELECTOR_SWITCH":
    case "KEY_SWITCH":
    case "PILOT_LAMP":
    case "BUZZER":
    case "MAIN_SWITCH":
    case "TOWER_LAMP":
    case "DIGITAL_METER":
      buildDoorPilot3D(group, profile, item, wf, opts);
      break;
    case "COOLING_FAN":
      buildCoolingFan3D(group, profile, wf, opts);
      break;
    default:
      buildGeneric3D(group, profile, wf, opts);
      break;
  }

  return group;
}

export function buildMountingPlate3D(
  widthMm: number,
  heightMm: number,
  thicknessMm: number,
  isDarkDoor: boolean,
  options: CadBuildOptions = {}
): THREE.Group {
  const wf = Boolean(options.wireframe);
  const group = new THREE.Group();
  const plateMat = makeMat(isDarkDoor ? 0x334155 : 0xe2e8f0, wf, {
    metalness: isDarkDoor ? 0.35 : 0.48,
    roughness: isDarkDoor ? 0.5 : 0.38,
  });
  addSolidBox(group, widthMm, heightMm, thicknessMm, 0, 0, -thicknessMm / 2, plateMat, options);

  // 4 lubang baut & mur standoff di sudut plat mounting
  const studMat = makeMat(0x94a3b8, wf, { metalness: 0.75, roughness: 0.25 });
  const pad = 12;
  for (const sx of [-widthMm / 2 + pad, widthMm / 2 - pad]) {
    for (const sy of [-heightMm / 2 + pad, heightMm / 2 - pad]) {
      addSolidCylinder(group, 3.5, 3.5, 3, 12, sx, sy, 1.5, studMat, options);
    }
  }
  return group;
}

export function buildFullCabinetAssembly3D(params: {
  outerPanel: OuterPanelLayoutData;
  mainLayout: PanelLayoutData;
  doorOpenDeg: number;
  xrayDoor: boolean;
  selectableItemMap?: Map<string, THREE.Group>;
  interactiveMainMode?: boolean;
  options?: CadBuildOptions;
}): {
  root: THREE.Group;
  doorPivot: THREE.Group;
  doorPanelMesh: THREE.Mesh;
} {
  const {
    outerPanel,
    mainLayout,
    doorOpenDeg,
    xrayDoor,
    selectableItemMap,
    interactiveMainMode = true,
    options = {},
  } = params;
  const wf = Boolean(options.wireframe);
  const cw = outerPanel.enclosure.widthMm;
  const ch = outerPanel.enclosure.heightMm;
  const cd = outerPanel.enclosure.depthMm || 265;
  const wallT = 4;

  const root = new THREE.Group();
  const steelCab = makeMat(0xcbd5e1, wf, { metalness: 0.45, roughness: 0.42 });
  const plateOffsetZ = 22;

  // Dinding belakang, kiri, kanan, atas, bawah enclosure RAL 7035
  addSolidBox(root, cw, ch, wallT, 0, 0, -plateOffsetZ + wallT / 2, steelCab, options);
  addSolidBox(root, wallT, ch, cd, -cw / 2 + wallT / 2, 0, cd / 2 - plateOffsetZ, steelCab, options);
  addSolidBox(root, wallT, ch, cd, cw / 2 - wallT / 2, 0, cd / 2 - plateOffsetZ, steelCab, options);
  addSolidBox(root, cw, wallT, cd, 0, ch / 2 - wallT / 2, cd / 2 - plateOffsetZ, steelCab, options);
  addSolidBox(root, cw, wallT, cd, 0, -ch / 2 + wallT / 2, cd / 2 - plateOffsetZ, steelCab, options);

  // Standoff M6 & subplate pemasangan dalam (berada tepat pada bidang Z = 0)
  const plateGrp = buildMountingPlate3D(
    mainLayout.enclosure.widthMm,
    mainLayout.enclosure.heightMm,
    3,
    false,
    options
  );
  root.add(plateGrp);

  for (const item of mainLayout.items) {
    const itemGrp = buildPanelItem3DGroup(item, options);
    const cx = -mainLayout.enclosure.widthMm / 2 + item.xMm + item.widthMm / 2;
    const cy = mainLayout.enclosure.heightMm / 2 - (item.yMm + item.heightMm / 2);
    itemGrp.position.set(cx, cy, 0);
    if (interactiveMainMode && selectableItemMap) {
      selectableItemMap.set(item.id, itemGrp);
    }
    root.add(itemGrp);
  }

  // Fan samping kabinet jika diaktifkan
  if (outerPanel.features.hasFan) {
    const fSize = outerPanel.features.fanSizeMm || 120;
    const fanPos = resolveFanCutoutPosition(
      cd,
      ch,
      fSize,
      outerPanel.features.fanY
    );
    const fanGrp = buildPanelItem3DGroup(
      {
        id: "cabinet-fan-3d",
        type: "COMPONENT",
        name: "Cooling Fan",
        category: "FAN",
        specificModel: "COOLING_FAN",
        xMm: 0,
        yMm: 0,
        widthMm: fSize,
        heightMm: fSize,
      },
      options
    );
    const isLeft = outerPanel.features.fanSide === "LEFT";
    fanGrp.position.set(
      isLeft ? -cw / 2 : cw / 2,
      ch / 2 - fanPos.cyFromTopMm,
      cd / 2 - plateOffsetZ
    );
    fanGrp.rotation.y = isLeft ? -Math.PI / 2 : Math.PI / 2;
    root.add(fanGrp);
  }

  // Pintu depan berengsel pada sisi kiri (-cw/2, Z = cd - plateOffsetZ)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-cw / 2, 0, cd - plateOffsetZ);
  doorPivot.rotation.y = -((doorOpenDeg * Math.PI) / 180);

  const doorMat = makeMat(0xe2e8f0, wf, {
    metalness: 0.4,
    roughness: 0.38,
    transparent: xrayDoor && !wf,
    opacity: xrayDoor && !wf ? 0.25 : 1,
  });
  const doorPanelMesh = addSolidBox(
    doorPivot,
    cw,
    ch,
    5,
    cw / 2,
    0,
    2.5,
    doorMat,
    options
  );

  // Main Switch LOTO & kunci cam pintu pada pintu
  if (outerPanel.features.hasLoto) {
    const loto = buildPanelItem3DGroup(
      {
        id: "cabinet-loto-door",
        type: "COMPONENT",
        name: "MAIN LOTO",
        category: "MAIN_SWITCH",
        specificModel: "MAIN_SWITCH_ROTARY",
        xMm: 0,
        yMm: 0,
        widthMm: 60,
        heightMm: 60,
      },
      options
    );
    const lx = outerPanel.features.lotoX ?? 68;
    const ly = outerPanel.features.lotoY ?? 95;
    loto.position.set(lx, ch / 2 - ly, 5);
    doorPivot.add(loto);
  }

  const lockX = outerPanel.features.lockDoorX ?? cw - 45;
  const lockY = outerPanel.features.lockDoorY ?? ch / 2;
  addSolidBox(
    doorPivot,
    18,
    66,
    12,
    lockX,
    ch / 2 - lockY,
    11,
    makeMat(0x1e293b, wf, { roughness: 0.4 }),
    options
  );

  root.add(doorPivot);
  return { root, doorPivot, doorPanelMesh };
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const meshOrLine = obj as THREE.Mesh | THREE.LineSegments;
    if (meshOrLine.geometry) {
      meshOrLine.geometry.dispose();
    }
    const mat = (meshOrLine as { material?: THREE.Material | THREE.Material[] })
      .material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      });
    } else if (mat) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map) std.map.dispose();
      mat.dispose();
    }
  });
}
