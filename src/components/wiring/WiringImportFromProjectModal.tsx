"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CopyPlus,
  FolderKanban,
  Layers,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { remapClipboardPayload } from "@/lib/wiring-routing";
import type { WiringDocumentData, WiringSheet } from "@/lib/wiring-types";

interface RemoteWiringDiagram {
  id: string;
  nama: string;
  projectId: string | null;
  project: { id: string; kode: string | null; nama: string; client: string } | null;
  data?: WiringDocumentData;
}

interface WiringImportFromProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDiagramId: string;
  onImportAsNewSheet: (sheet: WiringSheet) => void;
  onMergeIntoCurrentSheet: (nodes: WiringSheet["nodes"], wires: WiringSheet["wires"]) => void;
}

export function WiringImportFromProjectModal({
  isOpen,
  onClose,
  currentDiagramId,
  onImportAsNewSheet,
  onMergeIntoCurrentSheet,
}: WiringImportFromProjectModalProps) {
  const [loading, setLoading] = useState(false);
  const [diagrams, setDiagrams] = useState<RemoteWiringDiagram[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetch("/api/wiring/diagrams?includeSheets=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((res) => {
        if (!active) return;
        if (res.success && Array.isArray(res.diagrams)) {
          setDiagrams(res.diagrams);
        } else {
          setError(res.error || "Gagal memuat daftar diagram proyek lain.");
        }
      })
      .catch(() => {
        if (active) setError("Tidak dapat terhubung ke server.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return diagrams.filter((d) => {
      if (!d.data?.sheets?.length) return false;
      if (!q) return true;
      const projTxt = `${d.project?.kode || ""} ${d.project?.nama || ""} ${d.project?.client || ""}`.toLowerCase();
      return d.nama.toLowerCase().includes(q) || projTxt.includes(q);
    });
  }, [diagrams, search]);

  if (!isOpen) return null;

  const handlePickAsSheet = (srcSheet: WiringSheet) => {
    const cloned = remapClipboardPayload(srcSheet.nodes, srcSheet.wires, { x: 0, y: 0 });
    onImportAsNewSheet({
      ...structuredClone(srcSheet),
      id: `sheet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nodes: cloned.nodes,
      wires: cloned.wires,
    });
    onClose();
  };

  const handleMergeIntoSheet = (srcSheet: WiringSheet) => {
    const cloned = remapClipboardPayload(srcSheet.nodes, srcSheet.wires, { x: 40, y: 40 });
    onMergeIntoCurrentSheet(cloned.nodes, cloned.wires);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-600 text-white">
              <CopyPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-slate-900">
                Salin Halaman / Rangkaian dari Proyek Lain
              </h3>
              <p className="text-xs text-slate-500">
                Ambil sheet wiring dari proyek sebelumnya tanpa menggambar ulang dari nol.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode proyek (mis. 26-MTM-1015), nama proyek, atau nama diagram..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-slate-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat daftar diagram wiring dari seluruh proyek...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">
              Belum ada diagram wiring tersimpan di proyek lain. Anda juga dapat copy-paste langsung memakai Ctrl+C dan Ctrl+V!
            </div>
          ) : (
            filtered.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-xs text-slate-900">{d.nama}</span>
                      {d.id === currentDiagramId && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                          Sedang Dibuka
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                      <FolderKanban className="w-3 h-3" />
                      <span>
                        {d.project
                          ? `${d.project.kode || ""} — ${d.project.nama} (${d.project.client})`
                          : "Diagram Mandiri (Tanpa Proyek)"}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-slate-500 shrink-0">
                    {d.data?.sheets.length || 0} Halaman
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {d.data?.sheets.map((s) => (
                    <div
                      key={s.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 truncate">
                            Sheet {s.sheetNo}: {s.title}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {s.nodes.length} simbol • {s.wires.length} kawat
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePickAsSheet(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Salin Jadi Sheet Baru</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMergeIntoSheet(s)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          Gabung ke Sheet Ini
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
