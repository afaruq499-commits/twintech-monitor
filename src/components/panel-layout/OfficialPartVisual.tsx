"use client";

import React from "react";
import {
  getFanCutoutSpec,
  type PanelLayoutItem,
} from "@/lib/panel-layout-template";
import {
  resolveOfficialPartAsset,
  type OfficialAssetResolution,
} from "@/lib/official-part-assets";

export function sanitizeSvgToDataUri(svgText: string): string {
  const cleaned = String(svgText || "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/data\s*:\s*text\/html/gi, "")
    .trim();

  if (!cleaned.includes("<svg")) {
    return "";
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleaned)}`;
}

function abbreviatePartCode(item: PanelLayoutItem, maxLen = 14): string {
  const raw = (item.tagLabel || item.partType || item.partName || item.name || "").trim();
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, Math.max(4, maxLen - 2))}..`;
}

function getFanCutoutSvg(item: PanelLayoutItem, isSelected: boolean, bomNumber?: number) {
  const w = Math.max(8, item.widthMm);
  const h = Math.max(8, item.heightMm);
  const nominal = Math.max(w, h);
  const fanSpec = getFanCutoutSpec(nominal);
  const scaleFactor = Math.min(w, h) / Math.max(1, fanSpec.nominalSizeMm);
  const cx = w / 2;
  const cy = h / 2;
  const rCutout = Math.min((fanSpec.cutoutDiaMm / 2) * scaleFactor, Math.min(w, h) * 0.44);
  const rScrew = Math.max(1.2, (fanSpec.screwHoleDiaMm / 2) * scaleFactor);
  const hp = Math.min(fanSpec.halfPitchMm * scaleFactor, Math.min(w, h) * 0.44);
  const strokeCol = isSelected ? "#2563eb" : "#0f172a";

  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={Math.max(2, w - 1)}
        height={Math.max(2, h - 1)}
        fill="#ffffff"
        stroke={strokeCol}
        strokeWidth="0.9"
        strokeDasharray="3,2"
      />
      <line x1={cx - rCutout - 4} y1={cy} x2={cx + rCutout + 4} y2={cy} stroke="#64748b" strokeWidth="0.5" strokeDasharray="4,2,1,2" />
      <line x1={cx} y1={cy - rCutout - 4} x2={cx} y2={cy + rCutout + 4} stroke="#64748b" strokeWidth="0.5" strokeDasharray="4,2,1,2" />
      <circle cx={cx} cy={cy} r={rCutout} fill="none" stroke={strokeCol} strokeWidth="1.2" />
      {[
        [-hp, -hp],
        [hp, -hp],
        [-hp, hp],
        [hp, hp],
      ].map(([dx, dy], idx) => (
        <circle
          key={idx}
          cx={cx + dx}
          cy={cy + dy}
          r={rScrew}
          fill="none"
          stroke={strokeCol}
          strokeWidth="0.8"
        />
      ))}
      <text
        x={cx}
        y={cy + 2.2}
        textAnchor="middle"
        fontSize={Math.max(4.5, Math.min(8, w * 0.08))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        Ø{fanSpec.cutoutDiaMm}
      </text>
      {typeof bomNumber === "number" && (
        <g>
          <circle cx="6" cy="6" r="5" fill="#0f172a" />
          <text x="6" y="8" textAnchor="middle" fontSize="5" fontWeight="bold" fill="#ffffff">
            {bomNumber}
          </text>
        </g>
      )}
    </g>
  );
}

function renderMonochromeIsoBox(params: {
  item: PanelLayoutItem;
  isSelected: boolean;
  stampText: string;
  accentColor: string;
  bomNumber?: number;
}) {
  const { item, isSelected, stampText, accentColor, bomNumber } = params;
  const w = Math.max(8, item.widthMm);
  const h = Math.max(8, item.heightMm);
  const strokeCol = isSelected ? "#2563eb" : "#0f172a";
  const shortLabel = abbreviatePartCode(item, w < 30 ? 6 : w < 50 ? 10 : 16);
  const dimText = `${Math.round(w)}×${Math.round(h)}`;
  const fontSizeMain = Math.max(3.6, Math.min(7.5, Math.min(w * 0.16, h * 0.2)));
  const fontSizeSub = Math.max(3.2, Math.min(5.5, fontSizeMain * 0.78));
  const showDetail = w >= 22 && h >= 22;

  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={Math.max(2, w - 1)}
        height={Math.max(2, h - 1)}
        fill="#f8fafc"
        stroke={strokeCol}
        strokeWidth={isSelected ? 1.8 : 0.9}
      />
      {/* Garis diagonal tipis ISO technical box */}
      <line x1="1" y1="1" x2={w - 1} y2={h - 1} stroke="#cbd5e1" strokeWidth="0.6" />
      <line x1={w - 1} y1="1" x2="1" y2={h - 1} stroke="#cbd5e1" strokeWidth="0.6" />
      {/* Garis sumbu tengah */}
      <line
        x1={w / 2}
        y1="1"
        x2={w / 2}
        y2={h - 1}
        stroke="#94a3b8"
        strokeWidth="0.45"
        strokeDasharray="3,2,1,2"
      />
      <line
        x1="1"
        y1={h / 2}
        x2={w - 1}
        y2={h / 2}
        stroke="#94a3b8"
        strokeWidth="0.45"
        strokeDasharray="3,2,1,2"
      />
      {/* Ticks sudut ISO */}
      <path
        d={`M 4 0.5 L 0.5 0.5 L 0.5 4 M ${w - 4} 0.5 L ${w - 0.5} 0.5 L ${w - 0.5} 4 M 4 ${h - 0.5} L 0.5 ${h - 0.5} L 0.5 ${h - 4} M ${w - 4} ${h - 0.5} L ${w - 0.5} ${h - 0.5} L ${w - 0.5} ${h - 4}`}
        fill="none"
        stroke={strokeCol}
        strokeWidth="1.1"
      />
      {/* Kotak label tengah bersih */}
      <rect
        x={Math.max(2, w * 0.08)}
        y={h / 2 - fontSizeMain * 1.15}
        width={Math.max(4, w * 0.84)}
        height={Math.min(h - 4, showDetail ? fontSizeMain * 2.9 : fontSizeMain * 1.8)}
        fill="#ffffff"
        fillOpacity="0.92"
        stroke="#e2e8f0"
        strokeWidth="0.4"
      />
      <text
        x={w / 2}
        y={showDetail ? h / 2 - 0.5 : h / 2 + fontSizeMain * 0.35}
        textAnchor="middle"
        fontSize={fontSizeMain}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {shortLabel}
      </text>
      {showDetail && (
        <text
          x={w / 2}
          y={h / 2 + fontSizeSub * 1.35}
          textAnchor="middle"
          fontSize={fontSizeSub}
          fontFamily="monospace"
          fill="#475569"
        >
          {dimText}mm
        </text>
      )}
      {showDetail ? (
        <g>
          <rect
            x="2"
            y="2"
            width={Math.min(w - 4, stampText.length * (fontSizeSub * 0.65) + 4)}
            height={fontSizeSub + 2.5}
            fill={accentColor}
            rx="0.8"
          />
          <text
            x={2 + Math.min(w - 4, stampText.length * (fontSizeSub * 0.65) + 4) / 2}
            y={2 + fontSizeSub + 0.5}
            textAnchor="middle"
            fontSize={Math.max(2.8, fontSizeSub * 0.85)}
            fontFamily="monospace"
            fontWeight="bold"
            fill="#ffffff"
          >
            {stampText}
          </text>
        </g>
      ) : (
        <circle cx={w - 3} cy="3" r="1.6" fill={accentColor} />
      )}
      {typeof bomNumber === "number" && (
        <g>
          <circle cx={w - 5.5} cy={h - 5.5} r="4.5" fill="#0f172a" />
          <text x={w - 5.5} y={h - 3.8} textAnchor="middle" fontSize="4.6" fontWeight="bold" fill="#ffffff">
            {bomNumber}
          </text>
        </g>
      )}
    </g>
  );
}

export function resolveItemVisualSources(
  item: PanelLayoutItem
): OfficialAssetResolution & {
  cadImageHref: string | null;
  photoImageHref: string | null;
} {
  const asset = resolveOfficialPartAsset({
    partType: item.partType,
    partName: item.partName || item.name,
    specificModel: item.specificModel,
    custom2dCadSvg: item.custom2dCadSvg,
    customPhotoUrl: item.customPhotoUrl,
  });

  const cadImageHref = asset.custom2dCadSvg
    ? sanitizeSvgToDataUri(asset.custom2dCadSvg) || null
    : asset.cad2dPath;
  const photoImageHref = asset.customPhotoUrl || asset.frontImagePath || null;

  return {
    ...asset,
    cadImageHref,
    photoImageHref,
  };
}

export function OfficialPartSvgContent({
  item,
  renderMode,
  isSelected = false,
  bomNumber,
}: {
  item: PanelLayoutItem;
  renderMode: "REALISTIC" | "CAD_2D";
  isSelected?: boolean;
  bomNumber?: number;
}) {
  const w = Math.max(8, item.widthMm);
  const h = Math.max(8, item.heightMm);
  const visual = resolveItemVisualSources(item);

  // Khusus Fan tanpa DXF custom: pertahankan gambar standar cutout fan Mekanikal Øcutout + 4 lubang baut
  if (
    item.category === "FAN" &&
    !visual.cadImageHref &&
    (renderMode === "CAD_2D" || !visual.photoImageHref)
  ) {
    return getFanCutoutSvg(item, isSelected, bomNumber);
  }

  // MODE 1: 2D CAD TEKNIK (Hanya tampilkan DXF CAD resmi atau Kotak Teknik ISO monokrom)
  if (renderMode === "CAD_2D") {
    if (visual.cadImageHref) {
      const label = abbreviatePartCode(item, w < 36 ? 7 : 14);
      const tagH = Math.max(5.5, Math.min(8.5, h * 0.14));
      return (
        <g>
          <rect
            x="0.5"
            y="0.5"
            width={Math.max(2, w - 1)}
            height={Math.max(2, h - 1)}
            fill="#ffffff"
            stroke={isSelected ? "#2563eb" : "#0f172a"}
            strokeWidth={isSelected ? 1.8 : 0.9}
          />
          <image
            href={visual.cadImageHref}
            x="1.5"
            y="1.5"
            width={Math.max(2, w - 3)}
            height={Math.max(2, h - 3 - (h >= 24 ? tagH * 0.6 : 0))}
            preserveAspectRatio="xMidYMid meet"
          />
          {h >= 24 && w >= 18 && (
            <text
              x={w / 2}
              y={h - 2}
              textAnchor="middle"
              fontSize={Math.max(3.6, Math.min(6, tagH * 0.72))}
              fontFamily="monospace"
              fontWeight="bold"
              fill="#0f172a"
            >
              {label}
            </text>
          )}
          {typeof bomNumber === "number" && (
            <g>
              <circle cx="5.5" cy="5.5" r="4.5" fill="#0f172a" />
              <text x="5.5" y="7.1" textAnchor="middle" fontSize="4.6" fontWeight="bold" fill="#ffffff">
                {bomNumber}
              </text>
            </g>
          )}
        </g>
      );
    }

    return renderMonochromeIsoBox({
      item,
      isSelected,
      stampText: visual.hasPhoto ? "NO 2D CAD" : "NO CAD/IMG",
      accentColor: visual.hasPhoto ? "#d97706" : "#dc2626",
      bomNumber,
    });
  }

  // MODE 2: FOTO PRODUK RESMI PABRIKAN (di Editor 2D)
  const displayHref = visual.photoImageHref || visual.cadImageHref;
  if (displayHref) {
    const isUsingCadFallback = !visual.photoImageHref && Boolean(visual.cadImageHref);
    const label = abbreviatePartCode(item, w < 30 ? 7 : 15);
    const showBottomTag = h >= 22 && w >= 18;
    const tagBarH = Math.max(5.5, Math.min(9.5, h * 0.16));

    return (
      <g>
        <rect
          x="0.5"
          y="0.5"
          width={Math.max(2, w - 1)}
          height={Math.max(2, h - 1)}
          fill="#ffffff"
          stroke={isSelected ? "#2563eb" : "#334155"}
          strokeWidth={isSelected ? 2 : 1}
          rx="1.5"
        />
        <image
          href={displayHref}
          x="1.5"
          y="1.5"
          width={Math.max(2, w - 3)}
          height={Math.max(2, h - (showBottomTag ? tagBarH + 2.5 : 3))}
          preserveAspectRatio="xMidYMid meet"
        />
        {showBottomTag && (
          <>
            <rect
              x="1"
              y={h - tagBarH - 0.5}
              width={Math.max(2, w - 2)}
              height={tagBarH}
              fill="#0f172a"
              fillOpacity="0.88"
            />
            <text
              x={w / 2}
              y={h - tagBarH * 0.28}
              textAnchor="middle"
              fontSize={Math.max(3.6, Math.min(6, tagBarH * 0.65))}
              fontFamily="monospace"
              fontWeight="bold"
              fill="#f8fafc"
            >
              {label}
            </text>
          </>
        )}
        {/* Penanda mikro halus jika CAD 2D atau Foto belum lengkap */}
        {(!visual.has2dCad || isUsingCadFallback) && (
          w >= 32 && h >= 26 ? (
            <g>
              <rect
                x={w - 17}
                y="1.5"
                width="15.5"
                height="6"
                rx="1"
                fill={isUsingCadFallback ? "#dc2626" : "#d97706"}
                fillOpacity="0.92"
              />
              <text
                x={w - 9.25}
                y="5.8"
                textAnchor="middle"
                fontSize="3.8"
                fontFamily="monospace"
                fontWeight="bold"
                fill="#ffffff"
              >
                {isUsingCadFallback ? "NO IMG" : "NO CAD"}
              </text>
            </g>
          ) : (
            <circle
              cx={w - 3}
              cy="3"
              r="1.7"
              fill={isUsingCadFallback ? "#dc2626" : "#d97706"}
              stroke="#ffffff"
              strokeWidth="0.5"
            />
          )
        )}
      </g>
    );
  }

  return renderMonochromeIsoBox({
    item,
    isSelected,
    stampText: "NO ASSET",
    accentColor: "#dc2626",
  });
}

export function OfficialPartHtmlCard({
  item,
  isSelected = false,
  renderMode = "PHOTO",
}: {
  item: PanelLayoutItem;
  isSelected?: boolean;
  renderMode?: "PHOTO" | "CAD_2D";
}) {
  const w = Math.max(8, item.widthMm);
  const h = Math.max(8, item.heightMm);
  const visual = resolveItemVisualSources(item);

  const primarySrc =
    renderMode === "CAD_2D"
      ? visual.cadImageHref || visual.photoImageHref
      : visual.photoImageHref || visual.cadImageHref;

  const isSmall = w < 34 || h < 34;
  const label = abbreviatePartCode(item, w < 34 ? 7 : 16);

  if (primarySrc) {
    return (
      <div
        className={`relative w-full h-full flex flex-col items-center justify-between overflow-hidden select-none bg-white ${
          isSelected ? "ring-2 ring-sky-400" : ""
        }`}
        style={{
          border: "1px solid #334155",
        }}
      >
        <div className="relative flex-1 w-full min-h-0 flex items-center justify-center p-[1px] bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={primarySrc}
            alt={item.partType || item.name}
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
        </div>
        {!isSmall && (
          <div
            className="w-full bg-slate-900/90 text-white text-center font-mono font-bold truncate px-0.5 leading-none"
            style={{ fontSize: Math.max(4, Math.min(6.5, w * 0.14)), paddingTop: 1, paddingBottom: 1 }}
          >
            {label}
          </div>
        )}
        {!visual.hasPhoto && (
          <span
            className="absolute top-0.5 right-0.5 bg-red-600 text-white font-mono font-bold rounded-[1px] leading-none px-0.5"
            style={{ fontSize: 4 }}
          >
            {isSmall ? "!" : "NO IMG"}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none bg-slate-50"
      style={{
        border: isSelected ? "1.5px solid #2563eb" : "1px solid #0f172a",
        backgroundImage:
          "repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(148,163,184,0.16) 4px, rgba(148,163,184,0.16) 5px)",
      }}
    >
      <span
        className="font-mono font-extrabold text-slate-900 text-center leading-tight px-0.5 bg-white/90 rounded-[1px] max-w-[92%] truncate"
        style={{ fontSize: Math.max(3.8, Math.min(7, w * 0.16)) }}
      >
        {label}
      </span>
      {!isSmall && (
        <span
          className="font-mono text-slate-600 leading-none mt-0.5 bg-white/85 px-0.5"
          style={{ fontSize: Math.max(3.4, Math.min(5.2, w * 0.11)) }}
        >
          {Math.round(w)}×{Math.round(h)}
        </span>
      )}
      <span
        className="absolute top-0.5 left-0.5 bg-red-600 text-white font-mono font-bold rounded-[1px] leading-none px-0.5"
        style={{ fontSize: isSmall ? 3.5 : 4.2 }}
      >
        {isSmall ? "!" : "NO ASSET"}
      </span>
    </div>
  );
}
