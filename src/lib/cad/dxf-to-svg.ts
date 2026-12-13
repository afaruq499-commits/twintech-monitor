export interface DxfToSvgOptions {
  targetAspectRatio?: number;
  strokeColor?: string;
  maxEntities?: number;
}

export interface DxfToSvgResult {
  svg: string;
  width: number;
  height: number;
  entityCount: number;
}

interface Point2D {
  x: number;
  y: number;
}

interface RawEntity {
  kind: "LINE" | "POLY" | "CIRCLE" | "ARC" | "ELLIPSE" | "INSERT";
  layer: string;
  invisible: boolean;
  pts: Point2D[];
  bulges?: number[];
  closed?: boolean;
  cx?: number;
  cy?: number;
  r?: number;
  startDeg?: number;
  endDeg?: number;
  mx?: number;
  my?: number;
  ratio?: number;
  startParam?: number;
  endParam?: number;
  blockName?: string;
  xScale?: number;
  yScale?: number;
  rotDeg?: number;
}

interface SvgPrimitive {
  tag: "line" | "path" | "circle";
  d?: string;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  cx?: number;
  cy?: number;
  r?: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface BlockDef {
  name: string;
  baseX: number;
  baseY: number;
  entities: RawEntity[];
}

const EXCLUDED_ANNOTATION_LAYER_RE =
  /(^dim|dim$|sunpou|text|txt|note|anno|frame|border|title|format|waku|hatch|table|sheet|logo)/i;

function numFmt(n: number): string {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

function parseDxfPairs(dxfText: string): Array<[number, string]> {
  const lines = dxfText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const pairs: Array<[number, string]> = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number.parseInt(lines[i].trim(), 10);
    if (Number.isNaN(code)) continue;
    pairs.push([code, lines[i + 1].trim()]);
  }
  return pairs;
}

function readEntityFromPairs(
  entityType: string,
  pairs: Array<[number, string]>,
  startIndex: number
): { entity: RawEntity | null; nextIndex: number; consumedSeqend: boolean } {
  let layer = "0";
  let invisible = false;
  let x1 = 0;
  let y1 = 0;
  let x2 = 0;
  let y2 = 0;
  let r = 0;
  let startDeg = 0;
  let endDeg = 360;
  let ratio = 1;
  let startParam = 0;
  let endParam = Math.PI * 2;
  let flag70 = 0;
  let blockName = "";
  let xScale = 1;
  let yScale = 1;
  let rotDeg = 0;

  const lwPts: Point2D[] = [];
  const lwBulges: number[] = [];
  let curX: number | null = null;
  let curY: number | null = null;
  let curBulge = 0;

  let i = startIndex;
  while (i < pairs.length && pairs[i][0] !== 0) {
    const [code, val] = pairs[i];
    const num = Number.parseFloat(val);
    switch (code) {
      case 8:
        layer = val || "0";
        break;
      case 60:
        if (Number.parseInt(val, 10) === 1) invisible = true;
        break;
      case 2:
        blockName = val;
        break;
      case 10:
        if (entityType === "LWPOLYLINE") {
          if (curX !== null && curY !== null) {
            lwPts.push({ x: curX, y: curY });
            lwBulges.push(curBulge);
          }
          curX = Number.isFinite(num) ? num : 0;
          curY = 0;
          curBulge = 0;
        } else {
          x1 = Number.isFinite(num) ? num : 0;
        }
        break;
      case 20:
        if (entityType === "LWPOLYLINE") {
          curY = Number.isFinite(num) ? num : 0;
        } else {
          y1 = Number.isFinite(num) ? num : 0;
        }
        break;
      case 11:
        x2 = Number.isFinite(num) ? num : 0;
        break;
      case 21:
        y2 = Number.isFinite(num) ? num : 0;
        break;
      case 40:
        if (entityType === "ELLIPSE") {
          ratio = Number.isFinite(num) && num > 0 ? num : 1;
        } else {
          r = Number.isFinite(num) ? num : 0;
        }
        break;
      case 41:
        if (entityType === "ELLIPSE") {
          startParam = Number.isFinite(num) ? num : 0;
        } else if (entityType === "INSERT") {
          xScale = Number.isFinite(num) && num !== 0 ? num : 1;
        }
        break;
      case 42:
        if (entityType === "LWPOLYLINE") {
          curBulge = Number.isFinite(num) ? num : 0;
        } else if (entityType === "ELLIPSE") {
          endParam = Number.isFinite(num) ? num : Math.PI * 2;
        } else if (entityType === "INSERT") {
          yScale = Number.isFinite(num) && num !== 0 ? num : 1;
        }
        break;
      case 50:
        if (entityType === "INSERT") {
          rotDeg = Number.isFinite(num) ? num : 0;
        } else {
          startDeg = Number.isFinite(num) ? num : 0;
        }
        break;
      case 51:
        endDeg = Number.isFinite(num) ? num : 360;
        break;
      case 70:
        flag70 = Number.isFinite(num) ? num : 0;
        break;
      default:
        break;
    }
    i++;
  }

  if (entityType === "LWPOLYLINE") {
    if (curX !== null && curY !== null) {
      lwPts.push({ x: curX, y: curY });
      lwBulges.push(curBulge);
    }
    if (lwPts.length < 2) {
      return { entity: null, nextIndex: i, consumedSeqend: false };
    }
    return {
      entity: {
        kind: "POLY",
        layer,
        invisible,
        pts: lwPts,
        bulges: lwBulges,
        closed: (flag70 & 1) !== 0,
      },
      nextIndex: i,
      consumedSeqend: false,
    };
  }

  if (entityType === "POLYLINE") {
    const polyPts: Point2D[] = [];
    const polyBulges: number[] = [];
    const closed = (flag70 & 1) !== 0;
    let j = i;
    while (j < pairs.length) {
      const [c, v] = pairs[j];
      if (c !== 0) {
        j++;
        continue;
      }
      if (v === "VERTEX") {
        let vx = 0;
        let vy = 0;
        let vb = 0;
        j++;
        while (j < pairs.length && pairs[j][0] !== 0) {
          const [vc, vv] = pairs[j];
          const vn = Number.parseFloat(vv);
          if (vc === 10 && Number.isFinite(vn)) vx = vn;
          else if (vc === 20 && Number.isFinite(vn)) vy = vn;
          else if (vc === 42 && Number.isFinite(vn)) vb = vn;
          j++;
        }
        polyPts.push({ x: vx, y: vy });
        polyBulges.push(vb);
      } else if (v === "SEQEND") {
        j++;
        while (j < pairs.length && pairs[j][0] !== 0) j++;
        break;
      } else {
        break;
      }
    }
    if (polyPts.length < 2) {
      return { entity: null, nextIndex: j, consumedSeqend: true };
    }
    return {
      entity: {
        kind: "POLY",
        layer,
        invisible,
        pts: polyPts,
        bulges: polyBulges,
        closed,
      },
      nextIndex: j,
      consumedSeqend: true,
    };
  }

  if (entityType === "LINE") {
    return {
      entity: {
        kind: "LINE",
        layer,
        invisible,
        pts: [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ],
      },
      nextIndex: i,
      consumedSeqend: false,
    };
  }

  if (entityType === "CIRCLE") {
    if (r <= 0) return { entity: null, nextIndex: i, consumedSeqend: false };
    return {
      entity: { kind: "CIRCLE", layer, invisible, pts: [], cx: x1, cy: y1, r },
      nextIndex: i,
      consumedSeqend: false,
    };
  }

  if (entityType === "ARC") {
    if (r <= 0) return { entity: null, nextIndex: i, consumedSeqend: false };
    return {
      entity: {
        kind: "ARC",
        layer,
        invisible,
        pts: [],
        cx: x1,
        cy: y1,
        r,
        startDeg,
        endDeg,
      },
      nextIndex: i,
      consumedSeqend: false,
    };
  }

  if (entityType === "ELLIPSE") {
    return {
      entity: {
        kind: "ELLIPSE",
        layer,
        invisible,
        pts: [],
        cx: x1,
        cy: y1,
        mx: x2,
        my: y2,
        ratio,
        startParam,
        endParam,
      },
      nextIndex: i,
      consumedSeqend: false,
    };
  }

  if (entityType === "INSERT" && blockName) {
    return {
      entity: {
        kind: "INSERT",
        layer,
        invisible,
        pts: [{ x: x1, y: y1 }],
        blockName,
        xScale,
        yScale,
        rotDeg,
      },
      nextIndex: i,
      consumedSeqend: false,
    };
  }

  return { entity: null, nextIndex: i, consumedSeqend: false };
}

interface Transform2D {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotRad: number;
}

const IDENTITY_TRANSFORM: Transform2D = {
  offsetX: 0,
  offsetY: 0,
  scaleX: 1,
  scaleY: 1,
  rotRad: 0,
};

function applyTransform(p: Point2D, t: Transform2D): Point2D {
  const sx = p.x * t.scaleX;
  const sy = p.y * t.scaleY;
  const cos = Math.cos(t.rotRad);
  const sin = Math.sin(t.rotRad);
  return {
    x: sx * cos - sy * sin + t.offsetX,
    y: sx * sin + sy * cos + t.offsetY,
  };
}

function toSvgPt(p: Point2D): Point2D {
  return { x: p.x, y: -p.y };
}

function bboxFromPoints(pts: Point2D[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function sampleArcPoints(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  segments = 20
): Point2D[] {
  let sweep = ((endDeg - startDeg) % 360 + 360) % 360;
  if (sweep === 0) sweep = 360;
  const count = Math.max(6, Math.ceil((sweep / 360) * segments));
  const pts: Point2D[] = [];
  for (let i = 0; i <= count; i++) {
    const deg = startDeg + (sweep * i) / count;
    const rad = (deg * Math.PI) / 180;
    pts.push({ x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) });
  }
  return pts;
}

function addBulgeArcPoints(
  p1: Point2D,
  p2: Point2D,
  bulge: number,
  out: Point2D[],
  steps = 8
) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const chord = Math.hypot(dx, dy);
  if (chord < 1e-6 || Math.abs(bulge) < 1e-5) {
    out.push(p2);
    return;
  }
  const theta = 4 * Math.atan(bulge);
  const r = chord / (2 * Math.sin(Math.abs(theta) / 2));
  const sagitta = (chord / 2) * Math.abs(bulge);
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const nx = -dy / chord;
  const ny = dx / chord;
  const distToCenter = Math.max(0, r - sagitta) * (bulge >= 0 ? 1 : -1);
  const cx = mx + nx * distToCenter;
  const cy = my + ny * distToCenter;
  const a1 = Math.atan2(p1.y - cy, p1.x - cx);
  for (let s = 1; s <= steps; s++) {
    const a = a1 + (theta * s) / steps;
    out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
}

function entityToPrimitives(
  e: RawEntity,
  transform: Transform2D,
  blocks: Map<string, BlockDef>,
  depth: number,
  inheritLayer?: string
): Array<{ prim: SvgPrimitive; layer: string }> {
  if (e.invisible) return [];
  const layer = e.layer === "0" && inheritLayer ? inheritLayer : e.layer;

  if (e.kind === "INSERT" && e.blockName && depth < 4) {
    const blk = blocks.get(e.blockName);
    if (!blk || blk.entities.length === 0) return [];
    const insPt = applyTransform(e.pts[0] ?? { x: 0, y: 0 }, transform);
    const subTransform: Transform2D = {
      offsetX:
        insPt.x - blk.baseX * (e.xScale ?? 1) * transform.scaleX,
      offsetY:
        insPt.y - blk.baseY * (e.yScale ?? 1) * transform.scaleY,
      scaleX: transform.scaleX * (e.xScale ?? 1),
      scaleY: transform.scaleY * (e.yScale ?? 1),
      rotRad: transform.rotRad + ((e.rotDeg ?? 0) * Math.PI) / 180,
    };
    const out: Array<{ prim: SvgPrimitive; layer: string }> = [];
    for (const child of blk.entities) {
      out.push(
        ...entityToPrimitives(child, subTransform, blocks, depth + 1, layer)
      );
    }
    return out;
  }

  const isIdentity =
    Math.abs(transform.rotRad) < 1e-6 &&
    Math.abs(transform.scaleX - 1) < 1e-6 &&
    Math.abs(transform.scaleY - 1) < 1e-6;

  if (e.kind === "LINE" && e.pts.length >= 2) {
    const a = toSvgPt(applyTransform(e.pts[0], transform));
    const b = toSvgPt(applyTransform(e.pts[1], transform));
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-5) return [];
    return [
      {
        layer,
        prim: {
          tag: "line",
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          minX: Math.min(a.x, b.x),
          minY: Math.min(a.y, b.y),
          maxX: Math.max(a.x, b.x),
          maxY: Math.max(a.y, b.y),
        },
      },
    ];
  }

  if (e.kind === "POLY" && e.pts.length >= 2) {
    const expanded: Point2D[] = [e.pts[0]];
    for (let idx = 0; idx < e.pts.length - 1; idx++) {
      const b = e.bulges?.[idx] ?? 0;
      addBulgeArcPoints(e.pts[idx], e.pts[idx + 1], b, expanded);
    }
    if (e.closed) {
      const lastB = e.bulges?.[e.pts.length - 1] ?? 0;
      addBulgeArcPoints(e.pts[e.pts.length - 1], e.pts[0], lastB, expanded);
    }
    const svgPts = expanded.map((p) => toSvgPt(applyTransform(p, transform)));
    const bb = bboxFromPoints(svgPts);
    const parts = svgPts.map(
      (p, idx) => `${idx === 0 ? "M" : "L"}${numFmt(p.x)} ${numFmt(p.y)}`
    );
    if (e.closed) parts.push("Z");
    return [
      {
        layer,
        prim: {
          tag: "path",
          d: parts.join(" "),
          ...bb,
        },
      },
    ];
  }

  if (e.kind === "CIRCLE" && e.r && e.r > 0) {
    if (isIdentity) {
      const c = toSvgPt(applyTransform({ x: e.cx ?? 0, y: e.cy ?? 0 }, transform));
      return [
        {
          layer,
          prim: {
            tag: "circle",
            cx: c.x,
            cy: c.y,
            r: e.r,
            minX: c.x - e.r,
            minY: c.y - e.r,
            maxX: c.x + e.r,
            maxY: c.y + e.r,
          },
        },
      ];
    }
    const pts = sampleArcPoints(e.cx ?? 0, e.cy ?? 0, e.r, 0, 360, 24).map((p) =>
      toSvgPt(applyTransform(p, transform))
    );
    const bb = bboxFromPoints(pts);
    const d =
      pts
        .map((p, idx) => `${idx === 0 ? "M" : "L"}${numFmt(p.x)} ${numFmt(p.y)}`)
        .join(" ") + " Z";
    return [{ layer, prim: { tag: "path", d, ...bb } }];
  }

  if (e.kind === "ARC" && e.r && e.r > 0) {
    const startDeg = e.startDeg ?? 0;
    const endDeg = e.endDeg ?? 360;
    if (isIdentity) {
      const cx = e.cx ?? 0;
      const cy = e.cy ?? 0;
      const sweep = ((endDeg - startDeg) % 360 + 360) % 360;
      if (sweep === 0) {
        const c = toSvgPt(applyTransform({ x: cx, y: cy }, transform));
        return [
          {
            layer,
            prim: {
              tag: "circle",
              cx: c.x,
              cy: c.y,
              r: e.r,
              minX: c.x - e.r,
              minY: c.y - e.r,
              maxX: c.x + e.r,
              maxY: c.y + e.r,
            },
          },
        ];
      }
      const sRad = (startDeg * Math.PI) / 180;
      const eRad = (endDeg * Math.PI) / 180;
      const pStart = toSvgPt(
        applyTransform(
          { x: cx + e.r * Math.cos(sRad), y: cy + e.r * Math.sin(sRad) },
          transform
        )
      );
      const pEnd = toSvgPt(
        applyTransform(
          { x: cx + e.r * Math.cos(eRad), y: cy + e.r * Math.sin(eRad) },
          transform
        )
      );
      const largeArc = sweep > 180 ? 1 : 0;
      const pts = sampleArcPoints(cx, cy, e.r, startDeg, endDeg, 16).map((p) =>
        toSvgPt(applyTransform(p, transform))
      );
      const bb = bboxFromPoints(pts);
      const d = `M${numFmt(pStart.x)} ${numFmt(pStart.y)} A${numFmt(e.r)} ${numFmt(e.r)} 0 ${largeArc} 0 ${numFmt(pEnd.x)} ${numFmt(pEnd.y)}`;
      return [{ layer, prim: { tag: "path", d, ...bb } }];
    }

    const pts = sampleArcPoints(
      e.cx ?? 0,
      e.cy ?? 0,
      e.r,
      startDeg,
      endDeg,
      18
    ).map((p) => toSvgPt(applyTransform(p, transform)));
    const bb = bboxFromPoints(pts);
    const d = pts
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${numFmt(p.x)} ${numFmt(p.y)}`)
      .join(" ");
    return [{ layer, prim: { tag: "path", d, ...bb } }];
  }

  if (e.kind === "ELLIPSE") {
    const cx = e.cx ?? 0;
    const cy = e.cy ?? 0;
    const mx = e.mx ?? 1;
    const my = e.my ?? 0;
    const ratio = e.ratio ?? 1;
    const a = Math.hypot(mx, my);
    if (a < 1e-6) return [];
    const rot = Math.atan2(my, mx);
    const b = a * ratio;
    const t0 = e.startParam ?? 0;
    let t1 = e.endParam ?? Math.PI * 2;
    if (t1 <= t0) t1 += Math.PI * 2;
    const steps = 24;
    const pts: Point2D[] = [];
    for (let s = 0; s <= steps; s++) {
      const t = t0 + ((t1 - t0) * s) / steps;
      const ex = a * Math.cos(t);
      const ey = b * Math.sin(t);
      const px = cx + ex * Math.cos(rot) - ey * Math.sin(rot);
      const py = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
      pts.push(toSvgPt(applyTransform({ x: px, y: py }, transform)));
    }
    const bb = bboxFromPoints(pts);
    const d = pts
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${numFmt(p.x)} ${numFmt(p.y)}`)
      .join(" ");
    return [{ layer, prim: { tag: "path", d, ...bb } }];
  }

  return [];
}

function clusterPrimitives(
  prims: SvgPrimitive[],
  margin: number
): SvgPrimitive[][] {
  const n = prims.length;
  if (n === 0) return [];
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => prims[a].minX - prims[b].minX
  );
  for (let idx = 0; idx < n; idx++) {
    const i = order[idx];
    const pi = prims[i];
    const limitX = pi.maxX + margin;
    for (let jdx = idx + 1; jdx < n; jdx++) {
      const j = order[jdx];
      const pj = prims[j];
      if (pj.minX > limitX) break;
      if (
        pj.maxY + margin >= pi.minY &&
        pj.minY - margin <= pi.maxY
      ) {
        unite(i, j);
      }
    }
  }

  const groups = new Map<number, SvgPrimitive[]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    const arr = groups.get(r);
    if (arr) arr.push(prims[i]);
    else groups.set(r, [prims[i]]);
  }
  return Array.from(groups.values());
}

/**
 * Mengonversi isi berkas ASCII DXF (AutoCAD R12/R14/2000/2007+) menjadi SVG bersih.
 * Mendukung ekspansi BLOCK/INSERT, filter layer dimensi/kop kertas, serta pemilihan tampak utama
 * (front view) otomatis bila DXF pabrikan berisi multi-view (depan, samping, atas).
 */
export function dxfToSvg(
  dxfText: string,
  options: DxfToSvgOptions = {}
): DxfToSvgResult | null {
  if (!dxfText || dxfText.length < 20) return null;
  const pairs = parseDxfPairs(dxfText);
  if (pairs.length < 10) return null;

  const maxEntities = options.maxEntities ?? 8000;
  const strokeColor = options.strokeColor ?? "#0f172a";

  const blocks = new Map<string, BlockDef>();
  const modelEntities: RawEntity[] = [];

  let i = 0;
  let currentSection = "";
  while (i < pairs.length) {
    const [code, val] = pairs[i];
    if (code === 0 && val === "SECTION") {
      i++;
      if (i < pairs.length && pairs[i][0] === 2) {
        currentSection = pairs[i][1];
        i++;
      }
      continue;
    }
    if (code === 0 && val === "ENDSEC") {
      currentSection = "";
      i++;
      continue;
    }

    if (currentSection === "BLOCKS" && code === 0 && val === "BLOCK") {
      i++;
      let blkName = "";
      let bx = 0;
      let by = 0;
      while (i < pairs.length && pairs[i][0] !== 0) {
        const [bc, bv] = pairs[i];
        const bn = Number.parseFloat(bv);
        if (bc === 2) blkName = bv;
        else if (bc === 10 && Number.isFinite(bn)) bx = bn;
        else if (bc === 20 && Number.isFinite(bn)) by = bn;
        i++;
      }
      const blkEntities: RawEntity[] = [];
      while (i < pairs.length) {
        const [ec, ev] = pairs[i];
        if (ec === 0 && ev === "ENDBLK") {
          i++;
          while (i < pairs.length && pairs[i][0] !== 0) i++;
          break;
        }
        if (ec === 0 && ev === "ENDSEC") break;
        if (ec === 0) {
          i++;
          const parsed = readEntityFromPairs(ev, pairs, i);
          if (parsed.entity) blkEntities.push(parsed.entity);
          i = parsed.nextIndex;
        } else {
          i++;
        }
      }
      if (blkName && blkEntities.length > 0 && !blkName.startsWith("*")) {
        blocks.set(blkName, {
          name: blkName,
          baseX: bx,
          baseY: by,
          entities: blkEntities,
        });
      }
      continue;
    }

    if (currentSection === "ENTITIES" && code === 0) {
      i++;
      const parsed = readEntityFromPairs(val, pairs, i);
      if (parsed.entity) modelEntities.push(parsed.entity);
      i = parsed.nextIndex;
      if (modelEntities.length >= maxEntities) break;
      continue;
    }

    i++;
  }

  if (modelEntities.length === 0) return null;

  const allExpanded: Array<{ prim: SvgPrimitive; layer: string }> = [];
  for (const ent of modelEntities) {
    allExpanded.push(...entityToPrimitives(ent, IDENTITY_TRANSFORM, blocks, 0));
    if (allExpanded.length >= maxEntities) break;
  }

  if (allExpanded.length === 0) return null;

  const primaryOnly = allExpanded.filter(
    (x) => !EXCLUDED_ANNOTATION_LAYER_RE.test(x.layer)
  );
  let activePrims = (primaryOnly.length >= 6 ? primaryOnly : allExpanded).map(
    (x) => x.prim
  );

  // Hitung bounding box global & bersihkan frame kertas luar jika menyatukan multi-view
  const calcGroupBox = (list: SvgPrimitive[]) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of list) {
      if (p.minX < minX) minX = p.minX;
      if (p.minY < minY) minY = p.minY;
      if (p.maxX > maxX) maxX = p.maxX;
      if (p.maxY > maxY) maxY = p.maxY;
    }
    return {
      minX,
      minY,
      maxX,
      maxY,
      w: Math.max(0.01, maxX - minX),
      h: Math.max(0.01, maxY - minY),
    };
  };

  if (activePrims.length > 25) {
    const globalBox = calcGroupBox(activePrims);
    const withoutSheetBorder = activePrims.filter((p) => {
      const pw = p.maxX - p.minX;
      const ph = p.maxY - p.minY;
      const isBorderLine =
        (pw > globalBox.w * 0.85 && ph < globalBox.h * 0.03) ||
        (ph > globalBox.h * 0.85 && pw < globalBox.w * 0.03) ||
        (pw > globalBox.w * 0.85 && ph > globalBox.h * 0.85);
      return !isBorderLine;
    });
    if (withoutSheetBorder.length >= 15) {
      const probeBox = calcGroupBox(withoutSheetBorder);
      const probeClusters = clusterPrimitives(
        withoutSheetBorder,
        Math.min(probeBox.w, probeBox.h) * 0.035
      );
      if (probeClusters.length >= 2) {
        activePrims = withoutSheetBorder;
      }
    }
  }

  const workBox = calcGroupBox(activePrims);
  const clusters = clusterPrimitives(
    activePrims,
    Math.max(0.5, Math.min(workBox.w, workBox.h) * 0.035)
  );

  const substantial = clusters
    .map((items) => ({ items, box: calcGroupBox(items) }))
    .filter(
      (c) =>
        c.items.length >= Math.max(4, Math.floor(activePrims.length * 0.1)) &&
        c.box.w > 0.5 &&
        c.box.h > 0.5
    );

  let selectedPrims = activePrims;
  if (substantial.length >= 2) {
    if (options.targetAspectRatio && options.targetAspectRatio > 0) {
      const targetAr = options.targetAspectRatio;
      const maxCount = Math.max(...substantial.map((c) => c.items.length));
      substantial.sort((a, b) => {
        const arDiffA = Math.abs(Math.log(a.box.w / a.box.h / targetAr));
        const arDiffB = Math.abs(Math.log(b.box.w / b.box.h / targetAr));
        const densityBonusA = (a.items.length / maxCount) * 0.35;
        const densityBonusB = (b.items.length / maxCount) * 0.35;
        return arDiffA - densityBonusA - (arDiffB - densityBonusB);
      });
      selectedPrims = substantial[0].items;
    } else {
      substantial.sort(
        (a, b) =>
          b.box.w * b.box.h * Math.sqrt(b.items.length) -
          a.box.w * a.box.h * Math.sqrt(a.items.length)
      );
      selectedPrims = substantial[0].items;
    }
  } else if (substantial.length === 1) {
    selectedPrims = substantial[0].items;
  }

  const finalBox = calcGroupBox(selectedPrims);
  const padX = finalBox.w * 0.03;
  const padY = finalBox.h * 0.03;
  const vbX = finalBox.minX - padX;
  const vbY = finalBox.minY - padY;
  const vbW = finalBox.w + padX * 2;
  const vbH = finalBox.h + padY * 2;

  const elements: string[] = [];
  for (const p of selectedPrims) {
    if (p.tag === "line") {
      elements.push(
        `<line x1="${numFmt(p.x1 ?? 0)}" y1="${numFmt(p.y1 ?? 0)}" x2="${numFmt(p.x2 ?? 0)}" y2="${numFmt(p.y2 ?? 0)}"/>`
      );
    } else if (p.tag === "circle") {
      elements.push(
        `<circle cx="${numFmt(p.cx ?? 0)}" cy="${numFmt(p.cy ?? 0)}" r="${numFmt(p.r ?? 0)}"/>`
      );
    } else if (p.tag === "path" && p.d) {
      elements.push(`<path d="${p.d}"/>`);
    }
  }

  if (elements.length === 0) return null;

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${numFmt(vbX)} ${numFmt(vbY)} ${numFmt(vbW)} ${numFmt(vbH)}" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">`,
    `<g fill="none" stroke="${strokeColor}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke">`,
    ...elements,
    `</g>`,
    `</svg>`,
  ].join("");

  return {
    svg,
    width: Math.round(vbW * 100) / 100,
    height: Math.round(vbH * 100) / 100,
    entityCount: elements.length,
  };
}
