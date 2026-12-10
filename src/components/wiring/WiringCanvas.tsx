"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Circle as CircleIcon,
  Crosshair,
  Hand,
  Maximize2,
  Minus,
  MousePointer,
  Square,
  Type as TypeIcon,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { computeOrthogonalWirePoints } from "@/lib/wiring-routing";
import { CAD_DRAW_AREA, CAD_SHEET_H, CAD_SHEET_W } from "@/lib/wiring-sheet-frame";
import { getNodeTerminals } from "@/lib/wiring-symbols";
import type {
  WirePoint,
  WireSignalColor,
  WiringNode,
  WiringSheet,
  WiringViewport,
  WiringWire,
} from "@/lib/wiring-types";
import { WiringNodeSvgGroup, WiringWireSvgGroup } from "./WiringSymbolSvg";

interface WiringCanvasProps {
  sheet: WiringSheet;
  monochrome: boolean;
  showSheetGuide: boolean;
  selectedNodeIds: string[];
  selectedWireId: string | null;
  onSelectNodes: (ids: string[]) => void;
  onSelectWire: (wireId: string | null) => void;
  onMoveNodes: (updates: Array<{ id: string; x: number; y: number }>, commitHistory: boolean) => void;
  onResizeNode: (nodeId: string, width: number, height: number, commitHistory: boolean) => void;
  onCreateCustomNode: (node: WiringNode) => void;
  onUpdateNodeInline: (nodeId: string, patch: Partial<WiringNode>) => void;
  onAddWire: (wire: WiringWire) => void;
  onUpdateWireInline: (wireId: string, patch: Partial<WiringWire>) => void;
  onDropSymbolAt: (symbolId: string, x: number, y: number) => void;
  onDropBlockAt: (blockId: string, x: number, y: number) => void;
  onViewportChange: (vp: WiringViewport) => void;
}

interface PendingWireState {
  fromNodeId?: string;
  fromTerminalId?: string;
  fromPoint?: WirePoint;
  startPos: WirePoint;
  showStartDot?: boolean;
}

interface BusTargetCandidate {
  point: WirePoint;
  wireNumberHint: string;
  signalColorHint: WireSignalColor;
}

const RAIL_SYMBOL_IDS = new Set([
  "bus-3ph",
  "bus-dc-pair",
  "bus-ladder-rails",
  "bus-single-v",
]);

function snap10(v: number): number {
  return Math.round(v / 10) * 10;
}

function getRailVerticalLines(node: WiringNode): Array<{
  x: number;
  minY: number;
  maxY: number;
  label: string;
  color: WireSignalColor;
}> {
  if (!RAIL_SYMBOL_IDS.has(node.symbolId) || node.rotation !== 0) return [];
  if (node.symbolId === "bus-dc-pair") {
    return [
      {
        x: node.x + Math.round(node.width * 0.35),
        minY: node.y + 20,
        maxY: node.y + node.height - 20,
        label: node.tag || "P24V1",
        color: (node.tag || "").includes("N") || (node.tag || "").includes("0V") ? "blue" : "red",
      },
      {
        x: node.x + Math.round(node.width * 0.65),
        minY: node.y + 20,
        maxY: node.y + node.height - 20,
        label: node.spec || "N24V1",
        color: (node.spec || "").includes("P24") ? "red" : "blue",
      },
    ];
  }
  if (node.symbolId === "bus-ladder-rails") {
    return [
      {
        x: node.x + 10,
        minY: node.y + 20,
        maxY: node.y + node.height - 20,
        label: node.tag || "N24V1",
        color: "blue",
      },
      {
        x: node.x + node.width - 10,
        minY: node.y + 20,
        maxY: node.y + node.height - 20,
        label: node.spec || "P24V1",
        color: "red",
      },
    ];
  }
  if (node.symbolId === "bus-single-v") {
    return [
      {
        x: node.x + Math.round(node.width / 2),
        minY: node.y + 20,
        maxY: node.y + node.height - 20,
        label: node.tag || "BUS",
        color: "black",
      },
    ];
  }
  if (node.symbolId === "bus-3ph") {
    return [
      { x: node.x + 60, minY: node.y + 70, maxY: node.y + node.height - 20, label: "R", color: "red" },
      { x: node.x + 72, minY: node.y + 70, maxY: node.y + node.height - 20, label: "S", color: "black" },
      { x: node.x + 84, minY: node.y + 70, maxY: node.y + node.height - 20, label: "T", color: "blue" },
    ];
  }
  return [];
}

export function WiringCanvas({
  sheet,
  monochrome,
  showSheetGuide,
  selectedNodeIds,
  selectedWireId,
  onSelectNodes,
  onSelectWire,
  onMoveNodes,
  onResizeNode,
  onCreateCustomNode,
  onUpdateNodeInline,
  onAddWire,
  onUpdateWireInline,
  onDropSymbolAt,
  onDropBlockAt,
  onViewportChange,
}: WiringCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  type DrawToolMode = "select" | "pan" | "line" | "rect" | "circle" | "text";
  const [toolMode, setToolMode] = useState<DrawToolMode>("select");

  // State dragging node(s)
  const dragRef = useRef<{
    startWorld: WirePoint;
    initialPositions: Array<{ id: string; x: number; y: number }>;
    moved: boolean;
  } | null>(null);

  // State resize corner handle
  const resizeRef = useRef<{
    nodeId: string;
    origW: number;
    origH: number;
    startWorld: WirePoint;
    moved: boolean;
  } | null>(null);

  // State pan
  const panRef = useRef<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  // State marquee select box
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  // State gambar garis / kotak / lingkaran bebas
  const [freeLineStart, setFreeLineStart] = useState<WirePoint | null>(null);
  const [shapeDraft, setShapeDraft] = useState<{
    kind: "rect" | "circle";
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  // State interactive wire connection
  const [pendingWire, setPendingWire] = useState<PendingWireState | null>(null);
  const [mouseWorld, setMouseWorld] = useState<WirePoint>({ x: 0, y: 0 });
  const [hoveredTerminal, setHoveredTerminal] = useState<{
    nodeId: string;
    terminalId: string;
    x: number;
    y: number;
    label: string;
  } | null>(null);
  const [hoveredBusSnap, setHoveredBusSnap] = useState<BusTargetCandidate | null>(null);

  // Inline quick rename popover (double-click component / wire)
  const [inlineNodeEdit, setInlineNodeEdit] = useState<WiringNode | null>(null);
  const [inlineWireEdit, setInlineWireEdit] = useState<WiringWire | null>(null);

  const vp = sheet.viewport;

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): WirePoint => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - vp.panX) / vp.zoom,
        y: (clientY - rect.top - vp.panY) / vp.zoom,
      };
    },
    [vp.panX, vp.panY, vp.zoom]
  );

  // Keyboard listener untuk Space pan & Esc cancel kabel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setSpacePressed(true);
      } else if (e.key === "Escape") {
        setPendingWire(null);
        setFreeLineStart(null);
        setShapeDraft(null);
        setToolMode("select");
        setInlineNodeEdit(null);
        setInlineWireEdit(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Cari snap bus terdekat jika sedang menarik kabel
  const computeBusSnap = useCallback(
    (world: WirePoint): BusTargetCandidate | null => {
      let best: BusTargetCandidate | null = null;
      let bestDist = 14;
      for (const n of sheet.nodes) {
        for (const rail of getRailVerticalLines(n)) {
          if (world.y >= rail.minY && world.y <= rail.maxY) {
            const d = Math.abs(world.x - rail.x);
            if (d < bestDist) {
              bestDist = d;
              const yAligned =
                pendingWire && Math.abs(world.y - pendingWire.startPos.y) <= 18
                  ? pendingWire.startPos.y
                  : snap10(world.y);
              best = {
                point: { x: rail.x, y: yAligned },
                wireNumberHint: rail.label,
                signalColorHint: rail.color,
              };
            }
          }
        }
      }
      return best;
    },
    [sheet.nodes, pendingWire]
  );

  // Daftar semua terminal semua node untuk rendering titik koneksi yang bersih
  const allTerminals = useMemo(() => {
    const selSet = new Set(selectedNodeIds);
    return sheet.nodes.map((node) => ({
      node,
      isSelected: selSet.has(node.id),
      terminals: getNodeTerminals(node),
    }));
  }, [sheet.nodes, selectedNodeIds]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const nextZoom = Math.min(2.6, Math.max(0.28, Number((vp.zoom * factor).toFixed(3))));
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const wx = (mx - vp.panX) / vp.zoom;
    const wy = (my - vp.panY) / vp.zoom;
    onViewportChange({
      zoom: nextZoom,
      panX: mx - wx * nextZoom,
      panY: my - wy * nextZoom,
    });
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    setInlineNodeEdit(null);
    setInlineWireEdit(null);

    if (e.button === 1 || spacePressed || toolMode === "pan") {
      e.preventDefault();
      panRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: vp.panX,
        origPanY: vp.panY,
      };
      return;
    }

    if (e.button !== 0) return;
    const world = clientToWorld(e.clientX, e.clientY);
    const sx = snap10(world.x);
    const sy = snap10(world.y);

    // Mode Teks: langsung taruh teks dan buka editor label cepat
    if (toolMode === "text") {
      const textNode: WiringNode = {
        id: `wn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        symbolId: "text-label",
        x: sx,
        y: sy,
        width: 140,
        height: 40,
        rotation: 0,
        tag: "TEKS BARU",
        spec: "",
        label: "",
      };
      onCreateCustomNode(textNode);
      setInlineNodeEdit(textNode);
      setToolMode("select");
      return;
    }

    // Mode Tarik Garis Bebas: klik titik awal -> klik titik akhir
    if (toolMode === "line") {
      if (!freeLineStart) {
        setFreeLineStart({ x: sx, y: sy });
      } else {
        const endPt = {
          x: Math.abs(sx - freeLineStart.x) <= 10 ? freeLineStart.x : sx,
          y: Math.abs(sy - freeLineStart.y) <= 10 ? freeLineStart.y : sy,
        };
        if (endPt.x !== freeLineStart.x || endPt.y !== freeLineStart.y) {
          onAddWire({
            id: `ww-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            fromPoint: freeLineStart,
            toPoint: endPt,
            wireNumber: "",
            signalColor: "black",
            lineStyle: "solid",
            routing: "straight",
            arrowEnd: "none",
          });
        }
        setFreeLineStart(null);
      }
      return;
    }

    // Mode Gambar Kotak / Lingkaran Bebas
    if (toolMode === "rect" || toolMode === "circle") {
      setShapeDraft({
        kind: toolMode,
        startX: sx,
        startY: sy,
        curX: sx,
        curY: sy,
      });
      return;
    }

    // Jika sedang menarik kabel dan klik di rail vertikal -> sambung T-junction!
    if (resizeRef.current) {
      const dx = snap10(world.x - resizeRef.current.startWorld.x);
      const dy = snap10(world.y - resizeRef.current.startWorld.y);
      if (dx !== 0 || dy !== 0) resizeRef.current.moved = true;
      onResizeNode(
        resizeRef.current.nodeId,
        Math.max(24, resizeRef.current.origW + dx),
        Math.max(24, resizeRef.current.origH + dy),
        false
      );
      return;
    }

    if (shapeDraft) {
      setShapeDraft((prev) =>
        prev ? { ...prev, curX: snap10(world.x), curY: snap10(world.y) } : null
      );
      return;
    }

    if (pendingWire) {
      const busSnap = hoveredBusSnap || computeBusSnap(world);
      if (busSnap) {
        onAddWire({
          id: `ww-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          fromNodeId: pendingWire.fromNodeId,
          fromTerminalId: pendingWire.fromTerminalId,
          fromPoint: pendingWire.fromPoint,
          toPoint: busSnap.point,
          wireNumber: "",
          signalColor: busSnap.signalColorHint,
          lineStyle: "solid",
          arrowEnd: "none",
          showStartDot: pendingWire.showStartDot,
          showEndDot: true,
        });
        setPendingWire(null);
        setHoveredBusSnap(null);
        return;
      }
      // Klik area kosong -> batal tarik kabel
      setPendingWire(null);
      return;
    }

    // Jika klik dekat bus rail (mode normal), tawarkan mulai tarik kabel dari rail!
    const busStart = computeBusSnap(world);
    if (busStart && e.altKey) {
      setPendingWire({
        fromPoint: busStart.point,
        startPos: busStart.point,
        showStartDot: true,
      });
      return;
    }

    // Mulai marquee select
    onSelectWire(null);
    if (!e.shiftKey) onSelectNodes([]);
    setMarquee({
      startX: world.x,
      startY: world.y,
      curX: world.x,
      curY: world.y,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (panRef.current) {
      const dx = e.clientX - panRef.current.startClientX;
      const dy = e.clientY - panRef.current.startClientY;
      onViewportChange({
        ...vp,
        panX: panRef.current.origPanX + dx,
        panY: panRef.current.origPanY + dy,
      });
      return;
    }

    const world = clientToWorld(e.clientX, e.clientY);
    setMouseWorld(world);

    if (resizeRef.current) {
      const dx = snap10(world.x - resizeRef.current.startWorld.x);
      const dy = snap10(world.y - resizeRef.current.startWorld.y);
      if (dx !== 0 || dy !== 0) resizeRef.current.moved = true;
      onResizeNode(
        resizeRef.current.nodeId,
        Math.max(24, resizeRef.current.origW + dx),
        Math.max(24, resizeRef.current.origH + dy),
        false
      );
      return;
    }

    if (shapeDraft) {
      setShapeDraft((prev) =>
        prev ? { ...prev, curX: snap10(world.x), curY: snap10(world.y) } : null
      );
      return;
    }

    if (pendingWire) {
      setHoveredBusSnap(computeBusSnap(world));
    }

    if (dragRef.current) {
      const dx = snap10(world.x - dragRef.current.startWorld.x);
      const dy = snap10(world.y - dragRef.current.startWorld.y);
      if (dx !== 0 || dy !== 0) {
        dragRef.current.moved = true;
      }
      onMoveNodes(
        dragRef.current.initialPositions.map((p) => ({
          id: p.id,
          x: p.x + dx,
          y: p.y + dy,
        })),
        false
      );
      return;
    }

    if (marquee) {
      setMarquee((prev) => (prev ? { ...prev, curX: world.x, curY: world.y } : null));
    }
  };

  const handleMouseUp = () => {
    if (panRef.current) {
      panRef.current = null;
      return;
    }

    if (resizeRef.current) {
      const r = resizeRef.current;
      if (r.moved) {
        const cur = sheet.nodes.find((n) => n.id === r.nodeId);
        if (cur) onResizeNode(r.nodeId, cur.width, cur.height, true);
      }
      resizeRef.current = null;
      return;
    }

    if (shapeDraft) {
      const minX = Math.min(shapeDraft.startX, shapeDraft.curX);
      const minY = Math.min(shapeDraft.startY, shapeDraft.curY);
      let w = Math.abs(shapeDraft.curX - shapeDraft.startX);
      let h = Math.abs(shapeDraft.curY - shapeDraft.startY);
      if (w < 16 && h < 16) {
        w = shapeDraft.kind === "rect" ? 120 : 60;
        h = shapeDraft.kind === "rect" ? 80 : 60;
      } else if (shapeDraft.kind === "circle") {
        const size = Math.max(24, w, h);
        w = size;
        h = size;
      } else {
        w = Math.max(20, w);
        h = Math.max(20, h);
      }
      onCreateCustomNode({
        id: `wn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        symbolId: shapeDraft.kind === "rect" ? "cad-rect" : "cad-circle",
        x: minX,
        y: minY,
        width: w,
        height: h,
        rotation: 0,
        tag: "",
        spec: "",
        label: "",
      });
      setShapeDraft(null);
      setToolMode("select");
      return;
    }

    if (dragRef.current) {
      if (dragRef.current.moved) {
        onMoveNodes(
          dragRef.current.initialPositions.map((p) => {
            const cur = sheet.nodes.find((n) => n.id === p.id);
            return { id: p.id, x: cur?.x ?? p.x, y: cur?.y ?? p.y };
          }),
          true
        );
      }
      dragRef.current = null;
      return;
    }

    if (marquee) {
      const minX = Math.min(marquee.startX, marquee.curX);
      const maxX = Math.max(marquee.startX, marquee.curX);
      const minY = Math.min(marquee.startY, marquee.curY);
      const maxY = Math.max(marquee.startY, marquee.curY);
      if (maxX - minX > 8 || maxY - minY > 8) {
        const picked = sheet.nodes
          .filter(
            (n) =>
              n.x + n.width >= minX &&
              n.x <= maxX &&
              n.y + n.height >= minY &&
              n.y <= maxY
          )
          .map((n) => n.id);
        onSelectNodes(picked);
      }
      setMarquee(null);
    }
  };

  const handleNodeMouseDown = (e: React.MouseEvent, node: WiringNode) => {
    if (toolMode === "line" || toolMode === "rect" || toolMode === "circle" || toolMode === "text") {
      return; // Biarkan klik kanvas menggambar di atas zona/kotak!
    }
    e.stopPropagation();
    if (e.button !== 0 || spacePressed || toolMode === "pan") return;

    if (pendingWire) {
      // Kalau klik di bus rail node saat menarik kabel -> snap ke rail
      const world = clientToWorld(e.clientX, e.clientY);
      const busSnap = computeBusSnap(world);
      if (busSnap) {
        onAddWire({
          id: `ww-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          fromNodeId: pendingWire.fromNodeId,
          fromTerminalId: pendingWire.fromTerminalId,
          fromPoint: pendingWire.fromPoint,
          toPoint: busSnap.point,
          wireNumber: "",
          signalColor: busSnap.signalColorHint,
          lineStyle: "solid",
          arrowEnd: "none",
          showStartDot: pendingWire.showStartDot,
          showEndDot: true,
        });
        setPendingWire(null);
        setHoveredBusSnap(null);
      }
      return;
    }

    onSelectWire(null);
    let nextSelected = selectedNodeIds;
    if (e.shiftKey) {
      nextSelected = selectedNodeIds.includes(node.id)
        ? selectedNodeIds.filter((id) => id !== node.id)
        : [...selectedNodeIds, node.id];
      onSelectNodes(nextSelected);
    } else if (!selectedNodeIds.includes(node.id)) {
      nextSelected = [node.id];
      onSelectNodes(nextSelected);
    }

    const world = clientToWorld(e.clientX, e.clientY);
    dragRef.current = {
      startWorld: world,
      initialPositions: sheet.nodes
        .filter((n) => nextSelected.includes(n.id))
        .map((n) => ({ id: n.id, x: n.x, y: n.y })),
      moved: false,
    };
  };

  const handleTerminalClick = (
    e: React.MouseEvent,
    nodeId: string,
    terminalId: string,
    tx: number,
    ty: number
  ) => {
    e.stopPropagation();
    if (!pendingWire) {
      setPendingWire({
        fromNodeId: nodeId,
        fromTerminalId: terminalId,
        startPos: { x: tx, y: ty },
      });
      return;
    }

    // Abaikan klik pin yang sama persis
    if (pendingWire.fromNodeId === nodeId && pendingWire.fromTerminalId === terminalId) {
      setPendingWire(null);
      return;
    }

    onAddWire({
      id: `ww-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      fromNodeId: pendingWire.fromNodeId,
      fromTerminalId: pendingWire.fromTerminalId,
      fromPoint: pendingWire.fromPoint,
      toNodeId: nodeId,
      toTerminalId: terminalId,
      wireNumber: "",
      signalColor: "black",
      lineStyle: "solid",
      arrowEnd: "none",
      showStartDot: pendingWire.showStartDot,
    });
    setPendingWire(null);
    setHoveredBusSnap(null);
  };

  const handleFitView = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const z = Math.min(rect.width / (CAD_SHEET_W + 40), rect.height / (CAD_SHEET_H + 40), 1.05);
    const zoom = Math.max(0.4, Number(z.toFixed(2)));
    onViewportChange({
      zoom,
      panX: Math.max(16, (rect.width - CAD_SHEET_W * zoom) / 2),
      panY: Math.max(16, (rect.height - (CAD_SHEET_H - 90) * zoom) / 2),
    });
  };

  const activeTargetPreview = hoveredTerminal
    ? { x: hoveredTerminal.x, y: hoveredTerminal.y }
    : hoveredBusSnap
    ? hoveredBusSnap.point
    : mouseWorld;

  return (
    <div
      ref={containerRef}
      className={`relative flex-1 overflow-hidden bg-slate-100 select-none ${
        spacePressed || toolMode === "pan"
          ? "cursor-grab active:cursor-grabbing"
          : pendingWire || toolMode === "line" || toolMode === "rect" || toolMode === "circle"
          ? "cursor-crosshair"
          : toolMode === "text"
          ? "cursor-text"
          : "cursor-default"
      }`}
      onWheel={handleWheel}
      onMouseDown={handleCanvasMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(e) => {
        e.preventDefault();
        const world = clientToWorld(e.clientX, e.clientY);
        const sx = snap10(world.x);
        const sy = snap10(world.y);
        const blkId = e.dataTransfer.getData("application/x-wiring-block");
        if (blkId) {
          onDropBlockAt(blkId, sx, sy);
          return;
        }
        const symId = e.dataTransfer.getData("application/x-wiring-symbol");
        if (symId) {
          onDropSymbolAt(symId, sx, sy);
        }
      }}
    >
      {/* Grid Latar & Kanvas Utama */}
      <svg className="w-full h-full">
        <defs>
          <pattern
            id="wiring-cad-grid"
            width={20 * vp.zoom}
            height={20 * vp.zoom}
            patternUnits="userSpaceOnUse"
            x={vp.panX}
            y={vp.panY}
          >
            <path
              d={`M ${20 * vp.zoom} 0 L 0 0 0 ${20 * vp.zoom}`}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#wiring-cad-grid)" />

        <g transform={`translate(${vp.panX}, ${vp.panY}) scale(${vp.zoom})`}>
          {/* Garis Panduan Kertas PDF A3 */}
          {showSheetGuide && (
            <g>
              <rect
                x={28}
                y={28}
                width={CAD_SHEET_W - 56}
                height={CAD_SHEET_H - 56}
                fill="#ffffff"
                fillOpacity={0.88}
                stroke="#94a3b8"
                strokeWidth={1.2}
                strokeDasharray="6 4"
              />
              <rect
                x={CAD_DRAW_AREA.x}
                y={CAD_DRAW_AREA.y}
                width={CAD_DRAW_AREA.width}
                height={CAD_DRAW_AREA.height}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth={0.8}
                strokeDasharray="3 3"
              />
              <text
                x={36}
                y={CAD_SHEET_H - 36}
                fontSize={10}
                fill="#94a3b8"
                style={{ fontFamily: "monospace" }}
              >
                BATAS KERTAS A3 LANDSCAPE (OTOMATIS AUTO-FIT SAAT EXPORT PDF)
              </text>
            </g>
          )}

          {/* Kawat Wiring + Hit Area yang Nyaman Diklik */}
          {sheet.wires.map((wire) => {
            const geom = computeOrthogonalWirePoints(wire, sheet.nodes);
            if (!geom) return null;
            const isSel = selectedWireId === wire.id;
            const ptsStr = geom.points.map((p) => `${p.x},${p.y}`).join(" ");
            return (
              <g key={wire.id}>
                <WiringWireSvgGroup wire={wire} nodes={sheet.nodes} monochrome={monochrome} />
                {isSel && (
                  <polyline
                    points={ptsStr}
                    fill="none"
                    stroke="#2563eb"
                    strokeOpacity={0.35}
                    strokeWidth={7}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {/* Hitbox transparan lebar 14px supaya kawat mudah diklik pemula */}
                <polyline
                  points={ptsStr}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="cursor-pointer"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    onSelectNodes([]);
                    onSelectWire(wire.id);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onSelectWire(wire.id);
                    setInlineWireEdit(wire);
                  }}
                />
              </g>
            );
          })}

          {/* Komponen Simbol */}
          {allTerminals.map(({ node, isSelected }) => (
            <g
              key={node.id}
              onMouseDown={(e) => handleNodeMouseDown(e, node)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onSelectNodes([node.id]);
                setInlineNodeEdit(node);
              }}
              className="cursor-move"
            >
              {/* Kotak seleksi + hitbox penuh */}
              <rect
                x={node.x - 4}
                y={node.y - 4}
                width={node.width + 8}
                height={node.height + 8}
                fill="transparent"
                stroke={isSelected ? "#2563eb" : "none"}
                strokeWidth={1.6 / Math.max(0.5, vp.zoom)}
                strokeDasharray={isSelected ? "4 3" : undefined}
                rx={4}
              />
              <WiringNodeSvgGroup node={node} monochrome={monochrome} />
              {isSelected && selectedNodeIds.length === 1 && (
                <rect
                  x={node.x + node.width - 4}
                  y={node.y + node.height - 4}
                  width={9}
                  height={9}
                  rx={1.5}
                  fill="#2563eb"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                  className="cursor-nwse-resize"
                  onMouseDown={(re) => {
                    re.stopPropagation();
                    resizeRef.current = {
                      nodeId: node.id,
                      origW: node.width,
                      origH: node.height,
                      startWorld: clientToWorld(re.clientX, re.clientY),
                      moved: false,
                    };
                  }}
                />
              )}
            </g>
          ))}

          {/* Titik Terminal Koneksi (Pin ○) yang selalu siap diklik Plug & Play */}
          {allTerminals.map(({ node, isSelected, terminals }) =>
            terminals.map((t) => {
              const isHover =
                hoveredTerminal?.nodeId === node.id && hoveredTerminal?.terminalId === t.id;
              const isStart =
                pendingWire?.fromNodeId === node.id && pendingWire?.fromTerminalId === t.id;
              const visible = pendingWire || isSelected || isHover || isStart;
              return (
                <g key={`${node.id}-${t.id}`}>
                  <circle
                    cx={t.x}
                    cy={t.y}
                    r={isHover || isStart ? 6 : 4}
                    fill={
                      isStart
                        ? "#2563eb"
                        : isHover
                        ? "#10b981"
                        : visible
                        ? "#ffffff"
                        : "transparent"
                    }
                    stroke={
                      isStart
                        ? "#1d4ed8"
                        : isHover
                        ? "#047857"
                        : visible
                        ? "#3b82f6"
                        : "transparent"
                    }
                    strokeWidth={1.6}
                    className="cursor-crosshair"
                    onMouseEnter={() =>
                      setHoveredTerminal({
                        nodeId: node.id,
                        terminalId: t.id,
                        x: t.x,
                        y: t.y,
                        label: t.label,
                      })
                    }
                    onMouseLeave={() => setHoveredTerminal(null)}
                    onMouseDown={(e) => handleTerminalClick(e, node.id, t.id, t.x, t.y)}
                  />
                  {isHover && (
                    <g pointerEvents="none">
                      <rect
                        x={t.x + 8}
                        y={t.y - 18}
                        width={Math.max(36, t.label.length * 6.8 + 14)}
                        height={18}
                        rx={4}
                        fill="#0f172a"
                      />
                      <text
                        x={t.x + 15}
                        y={t.y - 6}
                        fontSize={10}
                        fontWeight={700}
                        fill="#ffffff"
                      >
                        {t.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })
          )}

          {/* Snap Target pada Rel Vertikal saat Menarik Kabel */}
          {pendingWire && hoveredBusSnap && (
            <g pointerEvents="none">
              <circle
                cx={hoveredBusSnap.point.x}
                cy={hoveredBusSnap.point.y}
                r={6}
                fill="#10b981"
                stroke="#ffffff"
                strokeWidth={2}
              />
              <rect
                x={hoveredBusSnap.point.x + 9}
                y={hoveredBusSnap.point.y - 11}
                width={120}
                height={19}
                rx={4}
                fill="#065f46"
              />
              <text
                x={hoveredBusSnap.point.x + 15}
                y={hoveredBusSnap.point.y + 2}
                fontSize={10}
                fontWeight={700}
                fill="#ffffff"
              >
                Tap Rel ({hoveredBusSnap.wireNumberHint})
              </text>
            </g>
          )}

          {/* Pratinjau Garis Kabel Ortogonal Saat Sedang Menarik Kabel */}
          {pendingWire && (
            <polyline
              points={`${pendingWire.startPos.x},${pendingWire.startPos.y} ${
                Math.round((pendingWire.startPos.x + activeTargetPreview.x) / 2)
              },${pendingWire.startPos.y} ${
                Math.round((pendingWire.startPos.x + activeTargetPreview.x) / 2)
              },${activeTargetPreview.y} ${activeTargetPreview.x},${activeTargetPreview.y}`}
              fill="none"
              stroke="#2563eb"
              strokeWidth={1.8}
              strokeDasharray="5 3"
              pointerEvents="none"
            />
          )}

          {/* Pratinjau Garis / Kotak / Lingkaran Bebas */}
          {freeLineStart && (
            <line
              x1={freeLineStart.x}
              y1={freeLineStart.y}
              x2={
                Math.abs(snap10(mouseWorld.x) - freeLineStart.x) <= 10
                  ? freeLineStart.x
                  : snap10(mouseWorld.x)
              }
              y2={
                Math.abs(snap10(mouseWorld.y) - freeLineStart.y) <= 10
                  ? freeLineStart.y
                  : snap10(mouseWorld.y)
              }
              stroke="#0f172a"
              strokeWidth={1.6}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}

          {shapeDraft && shapeDraft.kind === "rect" && (
            <rect
              x={Math.min(shapeDraft.startX, shapeDraft.curX)}
              y={Math.min(shapeDraft.startY, shapeDraft.curY)}
              width={Math.max(10, Math.abs(shapeDraft.curX - shapeDraft.startX))}
              height={Math.max(10, Math.abs(shapeDraft.curY - shapeDraft.startY))}
              fill="none"
              stroke="#2563eb"
              strokeWidth={1.6}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}

          {shapeDraft && shapeDraft.kind === "circle" && (
            <circle
              cx={
                Math.min(shapeDraft.startX, shapeDraft.curX) +
                Math.max(24, Math.abs(shapeDraft.curX - shapeDraft.startX), Math.abs(shapeDraft.curY - shapeDraft.startY)) / 2
              }
              cy={
                Math.min(shapeDraft.startY, shapeDraft.curY) +
                Math.max(24, Math.abs(shapeDraft.curX - shapeDraft.startX), Math.abs(shapeDraft.curY - shapeDraft.startY)) / 2
              }
              r={
                Math.max(24, Math.abs(shapeDraft.curX - shapeDraft.startX), Math.abs(shapeDraft.curY - shapeDraft.startY)) / 2 - 2
              }
              fill="none"
              stroke="#2563eb"
              strokeWidth={1.6}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}

          {/* Kotak Seleksi Marquee */}
          {marquee && (
            <rect
              x={Math.min(marquee.startX, marquee.curX)}
              y={Math.min(marquee.startY, marquee.curY)}
              width={Math.abs(marquee.curX - marquee.startX)}
              height={Math.abs(marquee.curY - marquee.startY)}
              fill="#3b82f6"
              fillOpacity={0.1}
              stroke="#2563eb"
              strokeWidth={1.2}
              strokeDasharray="4 2"
            />
          )}
        </g>
      </svg>

      {/* Banner Instruksi Saat Menarik Kabel */}
      {pendingWire && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-blue-600 text-white text-xs font-bold shadow-lg flex items-center gap-2 pointer-events-none">
          <Crosshair className="w-3.5 h-3.5 animate-pulse" />
          <span>Klik pin tujuan (○) atau klik garis rel 24V/3P untuk menyambung • Tekan ESC untuk batal</span>
        </div>
      )}

      {/* Quick Inline Label Popover — Komponen */}
      {inlineNodeEdit && (
        <div
          className="absolute top-4 right-4 z-30 w-72 bg-white rounded-2xl border border-slate-300 shadow-2xl p-3.5 space-y-2.5"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-900">Ubah Label Cepat</span>
            <button
              type="button"
              onClick={() => setInlineNodeEdit(null)}
              className="text-xs font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Tag / Kode</label>
            <input
              autoFocus
              type="text"
              value={inlineNodeEdit.tag}
              onChange={(e) => {
                const tag = e.target.value;
                setInlineNodeEdit((p) => (p ? { ...p, tag } : null));
                onUpdateNodeInline(inlineNodeEdit.id, { tag });
              }}
              onKeyDown={(e) => e.key === "Enter" && setInlineNodeEdit(null)}
              className="w-full px-2.5 py-1.5 text-xs font-bold border border-blue-400 rounded-lg focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Spesifikasi / Tipe</label>
            <input
              type="text"
              value={inlineNodeEdit.spec}
              onChange={(e) => {
                const spec = e.target.value;
                setInlineNodeEdit((p) => (p ? { ...p, spec } : null));
                onUpdateNodeInline(inlineNodeEdit.id, { spec });
              }}
              onKeyDown={(e) => e.key === "Enter" && setInlineNodeEdit(null)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Keterangan</label>
            <input
              type="text"
              value={inlineNodeEdit.label}
              onChange={(e) => {
                const label = e.target.value;
                setInlineNodeEdit((p) => (p ? { ...p, label } : null));
                onUpdateNodeInline(inlineNodeEdit.id, { label });
              }}
              onKeyDown={(e) => e.key === "Enter" && setInlineNodeEdit(null)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none"
            />
          </div>
          <div className="text-[10px] text-slate-400">Tekan Enter untuk selesai</div>
        </div>
      )}

      {/* Quick Inline Label Popover — Kawat */}
      {inlineWireEdit && (
        <div
          className="absolute top-4 right-4 z-30 w-64 bg-white rounded-2xl border border-slate-300 shadow-2xl p-3.5 space-y-2.5"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-900">Label Kawat</span>
            <button
              type="button"
              onClick={() => setInlineWireEdit(null)}
              className="text-xs font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <input
            autoFocus
            type="text"
            placeholder="Nomor kawat (mis. P24V1, Biru)"
            value={inlineWireEdit.wireNumber}
            onChange={(e) => {
              const wireNumber = e.target.value;
              setInlineWireEdit((p) => (p ? { ...p, wireNumber } : null));
              onUpdateWireInline(inlineWireEdit.id, { wireNumber });
            }}
            onKeyDown={(e) => e.key === "Enter" && setInlineWireEdit(null)}
            className="w-full px-2.5 py-1.5 text-xs font-bold border border-blue-400 rounded-lg focus:outline-none"
          />
        </div>
      )}

      {/* Kontrol Navigasi & Alat Gambar Bawah Kiri */}
      <div
        className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-2 py-1.5 shadow-md text-[11px]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            setFreeLineStart(null);
            setShapeDraft(null);
            setToolMode("select");
          }}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer ${
            toolMode === "select" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
          title="Mode Pilih & Kabel"
        >
          <MousePointer className="w-3.5 h-3.5" />
          <span>Pilih</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setFreeLineStart(null);
            setShapeDraft(null);
            setToolMode("pan");
          }}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer ${
            toolMode === "pan" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
          title="Mode Geser Kanvas (atau tahan Spasi)"
        >
          <Hand className="w-3.5 h-3.5" />
          <span>Geser</span>
        </button>

        <div className="h-4 w-px bg-slate-200 mx-0.5" />

        <button
          type="button"
          onClick={() => {
            setFreeLineStart(null);
            setShapeDraft(null);
            setToolMode("line");
          }}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer ${
            toolMode === "line" ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
          }`}
          title="Tarik Garis Lurus Bebas (klik awal -> klik akhir)"
        >
          <Minus className="w-3.5 h-3.5" />
          <span>Garis</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFreeLineStart(null);
            setShapeDraft(null);
            setToolMode("rect");
          }}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer ${
            toolMode === "rect" ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
          }`}
          title="Buat Kotak CAD (klik & seret atau klik 1x)"
        >
          <Square className="w-3.5 h-3.5" />
          <span>Kotak</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFreeLineStart(null);
            setShapeDraft(null);
            setToolMode("circle");
          }}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer ${
            toolMode === "circle" ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
          }`}
          title="Buat Lingkaran CAD (klik & seret atau klik 1x)"
        >
          <CircleIcon className="w-3.5 h-3.5" />
          <span>Lingkaran</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFreeLineStart(null);
            setShapeDraft(null);
            setToolMode("text");
          }}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer ${
            toolMode === "text" ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
          }`}
          title="Klik kanvas untuk menambah Teks sendiri"
        >
          <TypeIcon className="w-3.5 h-3.5" />
          <span>Teks</span>
        </button>
      </div>

      <div
        className="absolute bottom-3 right-3 z-20 flex items-center gap-1 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl p-1 shadow-md"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onViewportChange({ ...vp, zoom: Math.max(0.3, Number((vp.zoom - 0.1).toFixed(2))) })}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
          title="Perkecil"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] font-mono font-bold text-slate-700 w-11 text-center">
          {Math.round(vp.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => onViewportChange({ ...vp, zoom: Math.min(2.5, Number((vp.zoom + 0.1).toFixed(2))) })}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
          title="Perbesar"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleFitView}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
          title="Pas-kan ke Layar"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
