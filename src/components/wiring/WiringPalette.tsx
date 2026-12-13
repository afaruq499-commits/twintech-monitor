"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Plus,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  SYMBOL_CATEGORIES,
  WIRING_SYMBOLS,
  getNodePrimitives,
} from "@/lib/wiring-symbols";
import { WIRING_CIRCUIT_BLOCKS, type WiringCircuitBlock } from "@/lib/wiring-templates";
import type { SymbolCategoryId, SymbolDefinition, WiringNode } from "@/lib/wiring-types";
import { renderPrimitiveSvgElement } from "./WiringSymbolSvg";

interface WiringPaletteProps {
  onAddSymbol: (symbol: SymbolDefinition) => void;
  onAddBlock: (block: WiringCircuitBlock) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

function SymbolMiniPreview({ sym }: { sym: SymbolDefinition }) {
  const mockNode: WiringNode = {
    id: `prev-${sym.id}`,
    symbolId: sym.id,
    x: 0,
    y: 0,
    width: sym.defaultWidth,
    height: sym.defaultHeight,
    rotation: 0,
    tag: sym.defaultTag,
    spec: sym.defaultSpec,
    label: sym.defaultLabel,
    pins: sym.defaultPins?.slice(0, 4),
  };
  const prims = getNodePrimitives(mockNode, false);
  const pad = 10;
  const vb = `${-pad} ${-pad} ${sym.defaultWidth + pad * 2} ${sym.defaultHeight + pad * 2}`;
  return (
    <svg viewBox={vb} className="w-10 h-8 shrink-0 bg-white rounded border border-slate-200 p-0.5">
      {prims.slice(0, 28).map((p, i) => renderPrimitiveSvgElement(p, `m-${sym.id}-${i}`))}
    </svg>
  );
}

export function WiringPalette({
  onAddSymbol,
  onAddBlock,
  collapsed,
  onToggleCollapse,
}: WiringPaletteProps) {
  const [tab, setTab] = useState<"blocks" | "symbols">("symbols");
  const [search, setSearch] = useState("");
  const [openGroups, setOpenGroups] = useState<Set<SymbolCategoryId>>(
    () => new Set<SymbolCategoryId>(["power", "control"])
  );

  const toggleGroup = (id: SymbolCategoryId) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredBlocks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return WIRING_CIRCUIT_BLOCKS;
    return WIRING_CIRCUIT_BLOCKS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.desc.toLowerCase().includes(q) ||
        b.badge.toLowerCase().includes(q)
    );
  }, [search]);

  const groupedSymbols = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SYMBOL_CATEGORIES.map((cat) => {
      const items = WIRING_SYMBOLS.filter((s) => {
        if (s.category !== cat.id) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.shortName.toLowerCase().includes(q) ||
          s.defaultTag.toLowerCase().includes(q)
        );
      });
      return { ...cat, items };
    }).filter((g) => g.items.length > 0);
  }, [search]);

  if (collapsed) {
    return (
      <div className="w-10 border-r border-slate-200 bg-white flex flex-col items-center py-3 shrink-0">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
          title="Buka Palet Simbol & Blok Wiring"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <aside className="w-72 border-r border-slate-200 bg-white flex flex-col shrink-0 select-none overflow-hidden">
      <div className="px-3 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-1.5 min-w-0">
          <Zap className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-extrabold text-xs text-slate-800 truncate">
            Komponen Plug &amp; Play
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer"
          title="Kecilkan Panel Kiri"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1 p-1.5 bg-slate-100 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("symbols")}
          className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
            tab === "symbols"
              ? "bg-white text-blue-700 shadow-2xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Simbol ({WIRING_SYMBOLS.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("blocks")}
          className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
            tab === "blocks"
              ? "bg-white text-blue-700 shadow-2xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Blok Siap Pakai</span>
        </button>
      </div>

      <div className="p-2 border-b border-slate-200">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "blocks" ? "Cari blok rangkaian..." : "Cari MCB, PLC, G9SA, Servo..."}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
          />
        </div>
      </div>

      {tab === "blocks" ? (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          <div className="rounded-xl bg-blue-50/80 border border-blue-100 p-2.5 text-[11px] text-blue-800 leading-relaxed">
            <strong>Mode Cepat:</strong> Klik blok di bawah untuk langsung menaruh satu set rangkaian lengkap beserta kabelnya!
          </div>

          {filteredBlocks.map((blk) => (
            <button
              key={blk.id}
              type="button"
              onClick={() => onAddBlock(blk)}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("application/x-wiring-block", blk.id);
              }}
              className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition group cursor-pointer bg-white shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-xs text-slate-900 group-hover:text-blue-700 leading-snug">
                  {blk.name}
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 shrink-0">
                  {blk.badge}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-snug">{blk.desc}</p>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {groupedSymbols.map((group) => {
            const isOpen = search.trim().length > 0 || openGroups.has(group.id);
            return (
              <div
                key={group.id}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 bg-slate-50 hover:bg-slate-100/80 transition cursor-pointer text-left"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-800 truncate">
                      {group.label}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{group.desc}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                      {group.items.length}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="p-1.5 space-y-1 border-t border-slate-100">
                    {group.items.map((sym) => (
                      <button
                        key={sym.id}
                        type="button"
                        onClick={() => onAddSymbol(sym)}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("application/x-wiring-symbol", sym.id);
                        }}
                        title={sym.description}
                        className="w-full flex items-center gap-2 p-1.5 rounded-lg border border-transparent hover:border-blue-300 hover:bg-blue-50/50 text-left transition cursor-pointer group"
                      >
                        <SymbolMiniPreview sym={sym} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-slate-800 group-hover:text-blue-700 truncate">
                            {sym.shortName}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">{sym.name}</div>
                        </div>
                        <Plus className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {groupedSymbols.length === 0 && (
            <div className="text-center py-8 text-xs text-slate-400">
              Simbol tidak ditemukan.
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
