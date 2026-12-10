"use client";

import React from "react";
import type { CadPrimitive, WiringDocumentData, WiringNode, WiringWire } from "@/lib/wiring-types";
import { getNodePrimitives } from "@/lib/wiring-symbols";
import { getWirePrimitives } from "@/lib/wiring-routing";
import {
  buildSheetFramePrimitives,
  CAD_SHEET_H,
  CAD_SHEET_W,
  computeSheetAutoFit,
} from "@/lib/wiring-sheet-frame";

export function renderPrimitiveSvgElement(p: CadPrimitive, key: string): React.ReactNode {
  switch (p.kind) {
    case "line":
      return (
        <line
          key={key}
          x1={p.x1}
          y1={p.y1}
          x2={p.x2}
          y2={p.y2}
          stroke={p.stroke || "#0f172a"}
          strokeWidth={p.strokeWidth ?? 1.4}
          strokeLinecap="round"
          strokeDasharray={p.dashed ? "4 3" : undefined}
        />
      );
    case "rect":
      return (
        <rect
          key={key}
          x={p.x}
          y={p.y}
          width={p.width}
          height={p.height}
          stroke={p.stroke || "#0f172a"}
          fill={p.fill || "none"}
          strokeWidth={p.strokeWidth ?? 1.4}
          strokeDasharray={p.dashed ? "5 3" : undefined}
        />
      );
    case "circle":
      return (
        <circle
          key={key}
          cx={p.cx}
          cy={p.cy}
          r={p.r}
          stroke={p.stroke || "#0f172a"}
          fill={p.fill || "none"}
          strokeWidth={p.strokeWidth ?? 1.4}
        />
      );
    case "polygon": {
      const pts = p.points.map(([x, y]) => `${x},${y}`).join(" ");
      if (p.closed === false) {
        return (
          <polyline
            key={key}
            points={pts}
            stroke={p.stroke || "#0f172a"}
            fill="none"
            strokeWidth={p.strokeWidth ?? 1.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={p.dashed ? "4 3" : undefined}
          />
        );
      }
      return (
        <polygon
          key={key}
          points={pts}
          stroke={p.stroke || "#0f172a"}
          fill={p.fill || "none"}
          strokeWidth={p.strokeWidth ?? 1.4}
          strokeLinejoin="round"
          strokeDasharray={p.dashed ? "4 3" : undefined}
        />
      );
    }
    case "text":
      return (
        <text
          key={key}
          x={p.x}
          y={p.y}
          fontSize={p.fontSize}
          fontWeight={p.fontWeight === "bold" ? 700 : 400}
          textAnchor={p.anchor || "start"}
          fill={p.color || "#0f172a"}
          transform={p.rotateDeg ? `rotate(${p.rotateDeg} ${p.x} ${p.y})` : undefined}
          style={{ fontFamily: "'Courier New', Courier, monospace", userSelect: "none" }}
        >
          {p.text}
        </text>
      );
  }
}

export function WiringNodeSvgGroup({
  node,
  monochrome = false,
}: {
  node: WiringNode;
  monochrome?: boolean;
}) {
  const prims = getNodePrimitives(node, monochrome);
  return <g>{prims.map((p, idx) => renderPrimitiveSvgElement(p, `${node.id}-p${idx}`))}</g>;
}

export function WiringWireSvgGroup({
  wire,
  nodes,
  monochrome = false,
}: {
  wire: WiringWire;
  nodes: WiringNode[];
  monochrome?: boolean;
}) {
  const prims = getWirePrimitives(wire, nodes, monochrome);
  return <g>{prims.map((p, idx) => renderPrimitiveSvgElement(p, `${wire.id}-p${idx}`))}</g>;
}

export function CadSheetPreviewSvg({
  doc,
  sheetIndex,
  monochrome = true,
  autoFit = true,
  className = "w-full h-full",
}: {
  doc: WiringDocumentData;
  sheetIndex: number;
  monochrome?: boolean;
  autoFit?: boolean;
  className?: string;
}) {
  const sheet = doc.sheets[sheetIndex] || doc.sheets[0];
  const framePrims = buildSheetFramePrimitives(sheet, doc.titleBlock, doc.sheets.length);
  const fit = computeSheetAutoFit(sheet, autoFit);

  return (
    <svg
      viewBox={`0 0 ${CAD_SHEET_W} ${CAD_SHEET_H}`}
      className={className}
      style={{ backgroundColor: "#ffffff" }}
    >
      <rect x={0} y={0} width={CAD_SHEET_W} height={CAD_SHEET_H} fill="#ffffff" />
      <g>{framePrims.map((p, idx) => renderPrimitiveSvgElement(p, `frm-${idx}`))}</g>
      <g transform={`translate(${fit.tx}, ${fit.ty}) scale(${fit.scale})`}>
        {sheet.wires.map((w) => (
          <WiringWireSvgGroup key={w.id} wire={w} nodes={sheet.nodes} monochrome={monochrome} />
        ))}
        {sheet.nodes.map((n) => (
          <WiringNodeSvgGroup key={n.id} node={n} monochrome={monochrome} />
        ))}
      </g>
    </svg>
  );
}
