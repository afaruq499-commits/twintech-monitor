"use client";

import React from "react";
import {
  AlignCenterHorizontal,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  FlipHorizontal,
  Plus,
  RotateCw,
  Sliders,
  Trash2,
} from "lucide-react";
import { PLC_PIN_PITCH, getSymbolDefinition, makePlcPins } from "@/lib/wiring-symbols";
import type {
  WiringNode,
  WiringPinLabel,
  WiringSheet,
  WiringTitleBlock,
  WiringWire,
} from "@/lib/wiring-types";

interface WiringPropertyPanelProps {
  sheet: WiringSheet;
  titleBlock: WiringTitleBlock;
  selectedNodes: WiringNode[];
  selectedWire: WiringWire | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onUpdateNode: (nodeId: string, patch: Partial<WiringNode>) => void;
  onRotateNode: (nodeId: string, stepDeg: 90 | 180) => void;
  onDuplicateNodesIncrement: (nodeIds: string[]) => void;
  onDeleteSelected: () => void;
  onCopySelection: () => void;
  onAlignNodes: (mode: "left" | "top" | "centerX") => void;
  onUpdateWire: (wireId: string, patch: Partial<WiringWire>) => void;
  onUpdateSheetMeta: (patch: Partial<Pick<WiringSheet, "sheetNo" | "title" | "subTitle">>) => void;
  onUpdateTitleBlock: (patch: Partial<WiringTitleBlock>) => void;
}

export function WiringPropertyPanel({
  sheet,
  titleBlock,
  selectedNodes,
  selectedWire,
  collapsed,
  onToggleCollapse,
  onUpdateNode,
  onRotateNode,
  onDuplicateNodesIncrement,
  onDeleteSelected,
  onCopySelection,
  onAlignNodes,
  onUpdateWire,
  onUpdateSheetMeta,
  onUpdateTitleBlock,
}: WiringPropertyPanelProps) {
  const singleNode = selectedNodes.length === 1 ? selectedNodes[0] : null;
  const singleSym = singleNode ? getSymbolDefinition(singleNode.symbolId) : undefined;

  if (collapsed) {
    return (
      <div className="w-9 border-l border-slate-200 bg-white flex flex-col items-center py-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
          title="Tampilkan Panel Properti"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const updatePin = (node: WiringNode, idx: number, patch: Partial<WiringPinLabel>) => {
    const pins = [...(node.pins || [])];
    if (!pins[idx]) return;
    pins[idx] = { ...pins[idx], ...patch };
    onUpdateNode(node.id, { pins });
  };

  const applyChannelPreset = (node: WiringNode, prefix: string, count: number, octal: boolean) => {
    const prevLabels = (node.pins || []).map((p) => p.deviceName);
    const nextPins = makePlcPins(prefix, count, octal, 0, prevLabels);
    const nextHeight =
      node.symbolId === "plc-in-16" || node.symbolId === "plc-out-16"
        ? Math.max(260, 76 + count * PLC_PIN_PITCH)
        : node.height;
    onUpdateNode(node.id, { pins: nextPins, height: nextHeight });
  };

  const addPinRow = (node: WiringNode) => {
    const pins = [...(node.pins || [])];
    const idx = pins.length;
    pins.push({
      id: `pin-${Date.now().toString(36)}-${idx}`,
      pinCode: `${idx + 1}`,
      deviceName: "",
      contactTag: "",
    });
    const nextH =
      node.symbolId === "plc-in-16" || node.symbolId === "plc-out-16"
        ? Math.max(node.height, 76 + pins.length * PLC_PIN_PITCH)
        : node.symbolId === "terminal-row"
        ? Math.max(node.height, 64 + pins.length * 26)
        : node.height;
    onUpdateNode(node.id, { pins, height: nextH });
  };

  const removeLastPinRow = (node: WiringNode) => {
    const pins = [...(node.pins || [])];
    if (pins.length <= 1) return;
    pins.pop();
    const nextH =
      node.symbolId === "plc-in-16" || node.symbolId === "plc-out-16"
        ? Math.max(220, 76 + pins.length * PLC_PIN_PITCH)
        : node.height;
    onUpdateNode(node.id, { pins, height: nextH });
  };

  return (
    <aside className="w-60 border-l border-slate-200 bg-white flex flex-col shrink-0 overflow-hidden">
      <div className="px-2.5 py-2 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sliders className="w-3.5 h-3.5 text-slate-600 shrink-0" />
          <span className="font-extrabold text-[11px] text-slate-800 truncate">
            {singleNode
              ? "Properti Komponen"
              : selectedNodes.length > 1
              ? `${selectedNodes.length} Dipilih`
              : selectedWire
              ? "Properti Kawat"
              : "Sheet & Etiket PDF"}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-slate-200 text-[10px] font-bold text-slate-600 cursor-pointer shrink-0"
          title="Sembunyikan panel kanan agar area edit lebih luas"
        >
          <span>Hide</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {/* CASE 1: SATU KOMPONEN */}
        {singleNode && (
          <>
            <div className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-800 truncate">
              {singleSym?.shortName || singleNode.symbolId}
            </div>

            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => onRotateNode(singleNode.id, 90)}
                className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-slate-700 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>Putar 90°</span>
              </button>
              <button
                type="button"
                onClick={() => onRotateNode(singleNode.id, 180)}
                className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-slate-700 cursor-pointer"
              >
                <FlipHorizontal className="w-3 h-3" />
                <span>Balik</span>
              </button>
              <button
                type="button"
                onClick={() => onDuplicateNodesIncrement([singleNode.id])}
                className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[10px] font-bold text-blue-700 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Duplikat +1</span>
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg border border-red-200 bg-red-50/60 hover:bg-red-100 text-[10px] font-bold text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Hapus</span>
              </button>
            </div>

            <div className="space-y-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Tag / Kode
                </label>
                <input
                  type="text"
                  value={singleNode.tag}
                  onChange={(e) => onUpdateNode(singleNode.id, { tag: e.target.value })}
                  className="w-full px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Spesifikasi / Pin
                </label>
                <input
                  type="text"
                  value={singleNode.spec}
                  onChange={(e) => onUpdateNode(singleNode.id, { spec: e.target.value })}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={singleNode.label}
                  onChange={(e) => onUpdateNode(singleNode.id, { label: e.target.value })}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {(singleSym?.resizableHeight ||
              singleSym?.resizableWidth ||
              singleNode.symbolId === "plc-in-16" ||
              singleNode.symbolId === "plc-out-16") && (
              <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Lebar</label>
                  <input
                    type="number"
                    min={30}
                    max={1000}
                    step={10}
                    value={singleNode.width}
                    onChange={(e) =>
                      onUpdateNode(singleNode.id, {
                        width: Math.max(30, Number(e.target.value) || 40),
                      })
                    }
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Tinggi</label>
                  <input
                    type="number"
                    min={30}
                    max={900}
                    step={10}
                    value={singleNode.height}
                    onChange={(e) =>
                      onUpdateNode(singleNode.id, {
                        height: Math.max(30, Number(e.target.value) || 50),
                      })
                    }
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            )}

            {singleNode.pins && singleNode.pins.length > 0 && (
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold text-slate-800">
                    Pin ({singleNode.pins.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => addPinRow(singleNode)}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-[10px] font-bold cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      <span>Pin</span>
                    </button>
                    {singleNode.pins.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLastPinRow(singleNode)}
                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 hover:bg-slate-200 text-[10px] font-bold cursor-pointer"
                      >
                        -1
                      </button>
                    )}
                  </div>
                </div>

                {(singleNode.symbolId === "plc-in-16" || singleNode.symbolId === "plc-out-16") && (
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        applyChannelPreset(
                          singleNode,
                          singleNode.symbolId === "plc-in-16" ? "X" : "Y",
                          8,
                          true
                        )
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      8-Ch
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyChannelPreset(
                          singleNode,
                          singleNode.symbolId === "plc-in-16" ? "X" : "Y",
                          16,
                          true
                        )
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      16-Ch
                    </button>
                    <button
                      type="button"
                      onClick={() => applyChannelPreset(singleNode, "R", 16, false)}
                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      KV R
                    </button>
                  </div>
                )}

                <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
                  {singleNode.pins.map((pin, idx) => (
                    <div key={pin.id} className="grid grid-cols-5 gap-1 items-center">
                      <input
                        type="text"
                        value={pin.pinCode}
                        onChange={(e) => updatePin(singleNode, idx, { pinCode: e.target.value })}
                        className="col-span-2 px-1 py-0.5 text-[10px] font-mono font-bold border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                      />
                      <input
                        type="text"
                        value={pin.deviceName}
                        onChange={(e) => updatePin(singleNode, idx, { deviceName: e.target.value })}
                        placeholder="Label"
                        className="col-span-3 px-1 py-0.5 text-[10px] border border-slate-200 rounded focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* CASE 2: BANYAK KOMPONEN */}
        {selectedNodes.length > 1 && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onCopySelection}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Salin</span>
              </button>
              <button
                type="button"
                onClick={() => onDuplicateNodesIncrement(selectedNodes.map((n) => n.id))}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-[11px] font-bold cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Duplikat</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => onAlignNodes("left")}
                className="inline-flex items-center justify-center gap-0.5 px-1.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-slate-700 cursor-pointer"
              >
                <AlignStartHorizontal className="w-3 h-3" />
                <span>Kiri</span>
              </button>
              <button
                type="button"
                onClick={() => onAlignNodes("centerX")}
                className="inline-flex items-center justify-center gap-0.5 px-1.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-slate-700 cursor-pointer"
              >
                <AlignCenterHorizontal className="w-3 h-3" />
                <span>Tengah</span>
              </button>
              <button
                type="button"
                onClick={() => onAlignNodes("top")}
                className="inline-flex items-center justify-center gap-0.5 px-1.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-slate-700 cursor-pointer"
              >
                <AlignStartVertical className="w-3 h-3" />
                <span>Atas</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-bold cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Hapus ({selectedNodes.length})</span>
            </button>
          </div>
        )}

        {/* CASE 3: KAWAT DIPILIH (HITAM CAD SAJA) */}
        {selectedWire && !singleNode && selectedNodes.length === 0 && (
          <div className="space-y-2.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Nomor / Label Kawat
              </label>
              <input
                type="text"
                value={selectedWire.wireNumber}
                onChange={(e) => onUpdateWire(selectedWire.id, { wireNumber: e.target.value })}
                placeholder="R220PLC1, P24V1, Biru"
                className="w-full px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateWire(selectedWire.id, {
                    lineStyle: selectedWire.lineStyle === "dashed" ? "solid" : "dashed",
                  })
                }
                className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                  selectedWire.lineStyle === "dashed"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {selectedWire.lineStyle === "dashed" ? "Putus-Putus" : "Garis Solid"}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateWire(selectedWire.id, {
                    arrowEnd: selectedWire.arrowEnd === "arrow" ? "none" : "arrow",
                  })
                }
                className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                  selectedWire.arrowEnd === "arrow"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <ArrowRight className="w-3 h-3" />
                <span>Panah</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-[10px] text-slate-700">
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedWire.showStartDot)}
                  onChange={(e) => onUpdateWire(selectedWire.id, { showStartDot: e.target.checked })}
                />
                Titik Awal
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedWire.showEndDot)}
                  onChange={(e) => onUpdateWire(selectedWire.id, { showEndDot: e.target.checked })}
                />
                Titik Akhir
              </label>
            </div>

            <button
              type="button"
              onClick={onDeleteSelected}
              className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-bold cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Hapus Kawat</span>
            </button>
          </div>
        )}

        {/* CASE 4: INFO HALAMAN & ETIKET PDF */}
        {selectedNodes.length === 0 && !selectedWire && (
          <div className="space-y-2.5">
            <div className="space-y-1.5">
              <div className="text-[10px] font-extrabold text-slate-800 uppercase">Halaman Aktif</div>
              <div className="grid grid-cols-4 gap-1.5">
                <input
                  type="text"
                  value={sheet.sheetNo}
                  onChange={(e) => onUpdateSheetMeta({ sheetNo: e.target.value })}
                  placeholder="No"
                  className="col-span-1 px-1.5 py-1 text-xs font-bold border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={sheet.title}
                  onChange={(e) => onUpdateSheetMeta({ title: e.target.value })}
                  placeholder="Judul Sheet"
                  className="col-span-3 px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg"
                />
              </div>
              <input
                type="text"
                value={sheet.subTitle}
                onChange={(e) => onUpdateSheetMeta({ subTitle: e.target.value })}
                placeholder="Subjudul Sheet"
                className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-1.5">
              <div className="text-[10px] font-extrabold text-slate-800 uppercase">
                Etiket Kanan Bawah PDF
              </div>
              <input
                type="text"
                value={titleBlock.client}
                onChange={(e) => onUpdateTitleBlock({ client: e.target.value })}
                placeholder="Client"
                className="w-full px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={titleBlock.machineName}
                onChange={(e) => onUpdateTitleBlock({ machineName: e.target.value })}
                placeholder="Nama Mesin"
                className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={titleBlock.dwgNo}
                  onChange={(e) => onUpdateTitleBlock({ dwgNo: e.target.value })}
                  placeholder="DWG No."
                  className="px-2 py-1 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={titleBlock.drawnBy}
                  onChange={(e) => onUpdateTitleBlock({ drawnBy: e.target.value })}
                  placeholder="Drawn By"
                  className="px-2 py-1 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
