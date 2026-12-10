"use client";

import React from "react";
import {
  AlignCenterHorizontal,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowRight,
  Copy,
  FlipHorizontal,
  Plus,
  RotateCw,
  Sliders,
  Trash2,
} from "lucide-react";
import { computePlcStep, getSymbolDefinition, makePlcPins } from "@/lib/wiring-symbols";
import type {
  WireSignalColor,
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

const WIRE_COLORS: { id: WireSignalColor; label: string; dot: string }[] = [
  { id: "black", label: "Hitam (L2 / Sinyal)", dot: "bg-slate-900" },
  { id: "red", label: "Merah (L1 / +24VDC)", dot: "bg-red-600" },
  { id: "blue", label: "Biru (Netral N / 0V)", dot: "bg-blue-600" },
  { id: "brown", label: "Coklat (L1 IEC / Data)", dot: "bg-amber-800" },
  { id: "green", label: "Hijau (PE / Ground)", dot: "bg-emerald-600" },
  { id: "orange", label: "Oranye (Interlock)", dot: "bg-orange-500" },
];

export function WiringPropertyPanel({
  sheet,
  titleBlock,
  selectedNodes,
  selectedWire,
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
        ? Math.max(220, 76 + count * 24)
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
        ? Math.max(node.height, 76 + pins.length * computePlcStep(node.height, pins.length))
        : node.symbolId === "terminal-row"
        ? Math.max(node.height, 64 + pins.length * 26)
        : node.height;
    onUpdateNode(node.id, { pins, height: nextH });
  };

  const removeLastPinRow = (node: WiringNode) => {
    const pins = [...(node.pins || [])];
    if (pins.length <= 1) return;
    pins.pop();
    onUpdateNode(node.id, { pins });
  };

  return (
    <aside className="w-76 border-l border-slate-200 bg-white flex flex-col shrink-0 overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center gap-2">
        <Sliders className="w-4 h-4 text-slate-600" />
        <span className="font-extrabold text-xs text-slate-800">
          {singleNode
            ? "Edit Label & Properti Komponen"
            : selectedNodes.length > 1
            ? `${selectedNodes.length} Komponen Dipilih`
            : selectedWire
            ? "Properti Kawat / Kabel"
            : "Info Halaman & Etiket PDF"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* CASE 1: SATU KOMPONEN DIPILIH */}
        {singleNode && (
          <>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-bold text-slate-900">{singleSym?.name || singleNode.symbolId}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{singleSym?.description}</div>
            </div>

            {/* Aksi Cepat */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onRotateNode(singleNode.id, 90)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                title="Putar 90° (Tombol R)"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Putar 90°</span>
              </button>
              <button
                type="button"
                onClick={() => onRotateNode(singleNode.id, 180)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                title="Balik kiri/kanan (180°)"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                <span>Balik Arah</span>
              </button>
              <button
                type="button"
                onClick={() => onDuplicateNodesIncrement([singleNode.id])}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[11px] font-bold text-blue-700 cursor-pointer"
                title="Gandakan dan otomatis naikkan nomor tag (+1)"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplikat (+1)</span>
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50/60 hover:bg-red-100 text-[11px] font-bold text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            </div>

            {/* Field Label Utama */}
            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Tag / Kode Komponen
                </label>
                <input
                  type="text"
                  value={singleNode.tag}
                  onChange={(e) => onUpdateNode(singleNode.id, { tag: e.target.value })}
                  placeholder="Misal: CPPLC, MC1, PX1, SV-1"
                  className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Spesifikasi / Tipe / Pin
                </label>
                <input
                  type="text"
                  value={singleNode.spec}
                  onChange={(e) => onUpdateNode(singleNode.id, { spec: e.target.value })}
                  placeholder="Misal: 2P 6A, FX5U-32MR, 13 - 14"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Keterangan / IP / Nama Tambahan
                </label>
                <input
                  type="text"
                  value={singleNode.label}
                  onChange={(e) => onUpdateNode(singleNode.id, { label: e.target.value })}
                  placeholder="Misal: MTR CONV 1, COM 000, IP 192.168.1.5"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            </div>

            {/* Ukuran Dinamis untuk Bus Rail / Zona / PLC */}
            {(singleSym?.resizableHeight ||
              singleSym?.resizableWidth ||
              singleNode.symbolId === "plc-in-16" ||
              singleNode.symbolId === "plc-out-16") && (
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="text-[11px] font-bold text-slate-700">Ukuran di Kanvas</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Lebar (px)</label>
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
                    <label className="block text-[10px] text-slate-500 mb-0.5">Tinggi (px)</label>
                    <input
                      type="number"
                      min={30}
                      max={800}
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
              </div>
            )}

            {/* Editor Pin / Channel Cepat (PLC I/O, Terminal, Rack, Konektor) */}
            {singleNode.pins && singleNode.pins.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-slate-800">
                    Daftar Pin / Channel ({singleNode.pins.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => addPinRow(singleNode)}
                      className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-[10px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Pin</span>
                    </button>
                    {singleNode.pins.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLastPinRow(singleNode)}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 hover:bg-slate-200 text-[10px] font-bold cursor-pointer"
                      >
                        -1
                      </button>
                    )}
                  </div>
                </div>

                {/* Preset Alamat Cepat untuk PLC */}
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
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      8-Ch FX5U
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
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      16-Ch FX5U
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyChannelPreset(
                          singleNode,
                          "R",
                          16,
                          false
                        )
                      }
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      16-Ch Keyence R
                    </button>
                  </div>
                )}

                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {singleNode.pins.map((pin, idx) => (
                    <div key={pin.id} className="grid grid-cols-5 gap-1 items-center">
                      <input
                        type="text"
                        value={pin.pinCode}
                        onChange={(e) => updatePin(singleNode, idx, { pinCode: e.target.value })}
                        placeholder="Pin"
                        className="col-span-2 px-1.5 py-1 text-[11px] font-mono font-bold border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                      />
                      <input
                        type="text"
                        value={pin.deviceName}
                        onChange={(e) => updatePin(singleNode, idx, { deviceName: e.target.value })}
                        placeholder="Nama perangkat"
                        className="col-span-3 px-1.5 py-1 text-[11px] border border-slate-200 rounded focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* CASE 2: BANYAK KOMPONEN DIPILIH */}
        {selectedNodes.length > 1 && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
              <strong>{selectedNodes.length} komponen</strong> sedang dipilih. Anda dapat menyalinnya lintas proyek (`Ctrl+C`), menggeser bersamaan, atau meratakan posisinya.
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onCopySelection}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin (Ctrl+C)</span>
              </button>
              <button
                type="button"
                onClick={() => onDuplicateNodesIncrement(selectedNodes.map((n) => n.id))}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Duplikat +1</span>
              </button>
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-600 mb-1.5">Ratakah Posisi</div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onAlignNodes("left")}
                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  <AlignStartHorizontal className="w-3.5 h-3.5" />
                  <span>Kiri</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAlignNodes("centerX")}
                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  <AlignCenterHorizontal className="w-3.5 h-3.5" />
                  <span>Tengah</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAlignNodes("top")}
                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  <AlignStartVertical className="w-3.5 h-3.5" />
                  <span>Atas</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus {selectedNodes.length} Komponen</span>
            </button>
          </div>
        )}

        {/* CASE 3: KAWAT DIPILIH */}
        {selectedWire && !singleNode && selectedNodes.length === 0 && (
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Label / Nomor Kawat / Warna Kabel
              </label>
              <input
                type="text"
                value={selectedWire.wireNumber}
                onChange={(e) => onUpdateWire(selectedWire.id, { wireNumber: e.target.value })}
                placeholder="Misal: R220PLC1, P24V1, Biru, 1101"
                className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                Warna Garis (di Layar &amp; PDF Warna)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {WIRE_COLORS.map((wc) => (
                  <button
                    key={wc.id}
                    type="button"
                    onClick={() => onUpdateWire(selectedWire.id, { signalColor: wc.id })}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      selectedWire.signalColor === wc.id
                        ? "border-blue-500 bg-blue-50 text-blue-800"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${wc.dot}`} />
                    <span className="truncate">{wc.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateWire(selectedWire.id, {
                    lineStyle: selectedWire.lineStyle === "dashed" ? "solid" : "dashed",
                  })
                }
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  selectedWire.lineStyle === "dashed"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {selectedWire.lineStyle === "dashed" ? "Putus-Putus (Aktif)" : "Garis Solid"}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateWire(selectedWire.id, {
                    arrowEnd: selectedWire.arrowEnd === "arrow" ? "none" : "arrow",
                  })
                }
                className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  selectedWire.arrowEnd === "arrow"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Panah Ujung</span>
              </button>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedWire.showStartDot)}
                  onChange={(e) => onUpdateWire(selectedWire.id, { showStartDot: e.target.checked })}
                />
                Titik Awal (●)
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedWire.showEndDot)}
                  onChange={(e) => onUpdateWire(selectedWire.id, { showEndDot: e.target.checked })}
                />
                Titik Akhir (●)
              </label>
            </div>

            <button
              type="button"
              onClick={onDeleteSelected}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Kawat Ini</span>
            </button>
          </div>
        )}

        {/* CASE 4: TIDAK ADA YANG DIPILIH -> EDIT INFO HALAMAN & ETIKET PDF */}
        {selectedNodes.length === 0 && !selectedWire && (
          <div className="space-y-3">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
              Klik simbol atau kawat pada kanvas untuk mengeditnya, atau ubah judul halaman &amp; data Etiket PDF di bawah ini.
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wide">
                Halaman Aktif (Sheet)
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">No.</label>
                  <input
                    type="text"
                    value={sheet.sheetNo}
                    onChange={(e) => onUpdateSheetMeta({ sheetNo: e.target.value })}
                    className="w-full px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Judul Sheet (Title)</label>
                  <input
                    type="text"
                    value={sheet.title}
                    onChange={(e) => onUpdateSheetMeta({ title: e.target.value })}
                    className="w-full px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Subjudul Sheet</label>
                <input
                  type="text"
                  value={sheet.subTitle}
                  onChange={(e) => onUpdateSheetMeta({ subTitle: e.target.value })}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wide">
                Etiket Gambar (Title Block PDF)
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Client</label>
                <input
                  type="text"
                  value={titleBlock.client}
                  onChange={(e) => onUpdateTitleBlock({ client: e.target.value })}
                  className="w-full px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Nama Mesin / Proyek</label>
                <input
                  type="text"
                  value={titleBlock.machineName}
                  onChange={(e) => onUpdateTitleBlock({ machineName: e.target.value })}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">DWG No.</label>
                  <input
                    type="text"
                    value={titleBlock.dwgNo}
                    onChange={(e) => onUpdateTitleBlock({ dwgNo: e.target.value })}
                    className="w-full px-2 py-1 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Drawn By</label>
                  <input
                    type="text"
                    value={titleBlock.drawnBy}
                    onChange={(e) => onUpdateTitleBlock({ drawnBy: e.target.value })}
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Checked By</label>
                  <input
                    type="text"
                    value={titleBlock.checkedBy}
                    onChange={(e) => onUpdateTitleBlock({ checkedBy: e.target.value })}
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Tanggal Revisi</label>
                  <input
                    type="text"
                    value={titleBlock.revisionDate}
                    onChange={(e) => onUpdateTitleBlock({ revisionDate: e.target.value })}
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
