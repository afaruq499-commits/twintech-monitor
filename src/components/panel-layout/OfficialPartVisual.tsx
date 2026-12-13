"use client";

import React from "react";
import { type PanelLayoutItem } from "@/lib/panel-layout-template";
import {
  resolveOfficialPartAsset,
  type OfficialAssetResolution,
} from "@/lib/official-part-assets";
import { CadDwg2DPartRenderer } from "./CadDwg2DPartRenderer";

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

  // Gunakan custom 2D CAD DXF bila diunggah manual oleh engineering
  if (visual.custom2dCadSvg && visual.cadImageHref) {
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
            <text
              x="5.5"
              y="7.1"
              textAnchor="middle"
              fontSize="4.6"
              fontWeight="bold"
              fill="#ffffff"
            >
              {bomNumber}
            </text>
          </g>
        )}
      </g>
    );
  }

  return (
    <CadDwg2DPartRenderer
      item={item}
      mode={renderMode}
      isSelected={isSelected}
      bomNumber={bomNumber}
    />
  );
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

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-full block select-none bg-white"
    >
      <CadDwg2DPartRenderer
        item={item}
        mode={renderMode === "CAD_2D" ? "CAD_2D" : "REALISTIC"}
        isSelected={isSelected}
      />
    </svg>
  );
}
