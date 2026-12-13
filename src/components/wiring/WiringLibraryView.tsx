"use client";

import React, { useMemo, useState } from "react";
import {
  Cable,
  Clock,
  Copy,
  Cpu,
  FolderKanban,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { WIRING_STARTER_TEMPLATES } from "@/lib/wiring-templates";

export interface WiringLibraryProjectOption {
  id: string;
  kode: string | null;
  nama: string;
  client: string;
  pic: string | null;
}

export interface WiringLibraryItem {
  id: string;
  nama: string;
  deskripsi: string | null;
  authorName: string | null;
  projectId: string | null;
  project: WiringLibraryProjectOption | null;
  sheetCount: number;
  nodeCount: number;
  edgeCount: number;
  dwgNo: string;
  client: string;
  sheetsSummary: Array<{
    id: string;
    sheetNo: string;
    title: string;
    nodeCount: number;
    wireCount: number;
  }>;
  updatedAt: string;
}

interface WiringLibraryViewProps {
  diagrams: WiringLibraryItem[];
  projects: WiringLibraryProjectOption[];
  loading: boolean;
  initialProjectId?: string;
  onOpenDiagram: (id: string) => void;
  onCreatedDiagram: (id: string) => void;
  onRefresh: () => void;
}

export function WiringLibraryView({
  diagrams,
  projects,
  loading,
  initialProjectId = "",
  onOpenDiagram,
  onCreatedDiagram,
  onRefresh,
}: WiringLibraryViewProps) {
  const [search, setSearch] = useState("");
  const [filterProjectId, setFilterProjectId] = useState(initialProjectId);

  // Modal Buat Baru / Duplikat
  const [createOpen, setCreateOpen] = useState(false);
  const [newNama, setNewNama] = useState("");
  const [newProjectId, setNewProjectId] = useState(initialProjectId);
  const [startMode, setStartMode] = useState<"template" | "auto_io" | "clone">("template");
  const [templateId, setTemplateId] = useState("mtm_press");
  const [cloneSourceId, setCloneSourceId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredDiagrams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return diagrams.filter((d) => {
      if (filterProjectId && d.projectId !== filterProjectId) return false;
      if (!q) return true;
      const hay = `${d.nama} ${d.dwgNo} ${d.client} ${d.project?.kode || ""} ${d.project?.nama || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [diagrams, filterProjectId, search]);

  const openCreateModal = (presetCloneId?: string) => {
    setErrorMsg(null);
    if (presetCloneId) {
      const src = diagrams.find((d) => d.id === presetCloneId);
      setStartMode("clone");
      setCloneSourceId(presetCloneId);
      setNewNama(src ? `${src.nama} (Copy)` : "Diagram Wiring Salinan");
    } else {
      setStartMode("template");
      const selProj = projects.find((p) => p.id === (filterProjectId || newProjectId));
      setNewNama(
        selProj
          ? `Diagram Wiring ${selProj.kode || selProj.nama}`
          : "Diagram Wiring Panel Baru"
      );
    }
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const payload = {
        nama: newNama.trim() || "Diagram Wiring Baru",
        projectId: newProjectId || null,
        templateId: startMode === "template" ? templateId : undefined,
        autoFromProjectIo: startMode === "auto_io",
        cloneFromDiagramId: startMode === "clone" ? cloneSourceId : undefined,
      };
      const res = await fetch("/api/wiring/diagrams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.diagram?.id) {
        throw new Error(json.error || "Gagal membuat diagram wiring.");
      }
      setCreateOpen(false);
      onCreatedDiagram(json.diagram.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan saat membuat diagram.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, item: WiringLibraryItem) => {
    e.stopPropagation();
    if (!window.confirm(`Hapus diagram "${item.nama}"?`)) return;
    try {
      const res = await fetch(`/api/wiring/diagrams/${item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error || "Gagal menghapus diagram.");
      }
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Hero */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-2xl bg-blue-600 text-white shadow-sm shrink-0">
            <Cable className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Studio Diagram Wiring (Plug &amp; Play)
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
              Buat diagram wiring elektrikal standar PT. Twintech dengan simbol siap pakai, rel 24V/3P otomatis, edit label cepat, copy-paste antar proyek, dan export PDF Vektor CAD profesional.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Diagram Wiring Baru</span>
        </button>
      </div>

      {/* Filter & Pencarian */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode proyek, nama diagram, client..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>

        <select
          value={filterProjectId}
          onChange={(e) => setFilterProjectId(e.target.value)}
          className="px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-slate-50 text-slate-700"
        >
          <option value="">Semua Proyek ({diagrams.length})</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.kode ? `[${p.kode}] ` : ""}{p.nama}
            </option>
          ))}
        </select>
      </div>

      {/* Daftar Diagram */}
      {loading ? (
        <div className="py-16 flex items-center justify-center text-xs text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Memuat diagram wiring...</span>
        </div>
      ) : filteredDiagrams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="font-extrabold text-sm text-slate-900">
            Belum ada Diagram Wiring pada filter ini
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Mulai cepat dalam 1 klik dengan template standar PT. Twintech (FX5U, TBI Safety Relay, WEJ Servo), atau tarik otomatis dari Alamat I/O PLC proyek!
          </p>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Diagram Pertama</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDiagrams.map((item) => (
            <div
              key={item.id}
              onClick={() => onOpenDiagram(item.id)}
              className="rounded-2xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-md transition p-4 flex flex-col justify-between gap-3 cursor-pointer group"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-sm text-slate-900 group-hover:text-blue-700 truncate">
                      {item.nama}
                    </h3>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {item.client || "PT. TWINTECH"} • DWG: <span className="font-mono font-bold">{item.dwgNo}</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-bold shrink-0">
                    {item.sheetCount} Sheet
                  </span>
                </div>

                {item.project && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold max-w-full truncate">
                    <FolderKanban className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">
                      {item.project.kode ? `${item.project.kode} — ` : ""}{item.project.nama}
                    </span>
                  </div>
                )}

                <div className="mt-3 space-y-1">
                  {item.sheetsSummary.slice(0, 3).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1"
                    >
                      <span className="truncate font-semibold">
                        <Layers className="w-3 h-3 inline mr-1 text-slate-400" />
                        Sheet {s.sheetNo}: {s.title}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                        {s.nodeCount} simbol
                      </span>
                    </div>
                  ))}
                  {item.sheetsSummary.length > 3 && (
                    <div className="text-[10px] text-slate-400 px-1">
                      +{item.sheetsSummary.length - 3} halaman lainnya...
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(item.updatedAt).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>

                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => openCreateModal(item.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                    title="Duplikat diagram ini untuk proyek lain"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Duplikat</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, item)}
                    className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Hapus"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL BUAT DIAGRAM BARU */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Cable className="w-5 h-5 text-blue-600" />
                <h3 className="font-extrabold text-sm text-slate-900">
                  Buat Diagram Wiring Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Diagram Wiring
                </label>
                <input
                  type="text"
                  required
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  placeholder="Misal: Diagram Wiring Panel Press Caulking"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Hubungkan ke Proyek (Otomatis isi Etiket Client &amp; DWG No.)
                </label>
                <select
                  value={newProjectId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setNewProjectId(pid);
                    const p = projects.find((x) => x.id === pid);
                    if (p && startMode !== "clone") {
                      setNewNama(`Diagram Wiring ${p.kode || p.nama}`);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="">-- Tidak dihubungkan ke proyek tertentu --</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kode ? `[${p.kode}] ` : ""}{p.nama} ({p.client})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Pilih Metode Pembuatan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setStartMode("template")}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                      startMode === "template"
                        ? "border-blue-600 bg-blue-50 text-blue-900"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Sparkles className="w-4 h-4 mb-1 text-blue-600" />
                    <div className="text-[11px] font-extrabold">Template Twintech</div>
                    <div className="text-[10px] text-slate-500">Siap pakai &amp; edit</div>
                  </button>

                  <button
                    type="button"
                    disabled={!newProjectId}
                    onClick={() => setStartMode("auto_io")}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer disabled:opacity-45 ${
                      startMode === "auto_io"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                    title={newProjectId ? "Generate dari Alamat I/O & Komponen Proyek" : "Pilih proyek dulu"}
                  >
                    <Cpu className="w-4 h-4 mb-1 text-emerald-600" />
                    <div className="text-[11px] font-extrabold">Auto Alamat I/O</div>
                    <div className="text-[10px] text-slate-500">Dari I/O Proyek</div>
                  </button>

                  <button
                    type="button"
                    disabled={diagrams.length === 0}
                    onClick={() => {
                      setStartMode("clone");
                      if (!cloneSourceId && diagrams[0]) setCloneSourceId(diagrams[0].id);
                    }}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer disabled:opacity-45 ${
                      startMode === "clone"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-900"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Copy className="w-4 h-4 mb-1 text-indigo-600" />
                    <div className="text-[11px] font-extrabold">Salin Proyek Lain</div>
                    <div className="text-[10px] text-slate-500">Duplikat lengkap</div>
                  </button>
                </div>
              </div>

              {startMode === "template" && (
                <div className="space-y-2">
                  {WIRING_STARTER_TEMPLATES.map((tpl) => (
                    <label
                      key={tpl.id}
                      className={`block p-3 rounded-xl border cursor-pointer ${
                        templateId === tpl.id
                          ? "border-blue-500 bg-blue-50/70"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="tpl"
                          checked={templateId === tpl.id}
                          onChange={() => setTemplateId(tpl.id)}
                        />
                        <span className="font-bold text-xs text-slate-900">{tpl.name}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 ml-5">{tpl.desc}</p>
                    </label>
                  ))}
                </div>
              )}

              {startMode === "clone" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Pilih Diagram Sumber yang Akan Diduplikat
                  </label>
                  <select
                    value={cloneSourceId}
                    onChange={(e) => setCloneSourceId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    {diagrams.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nama} ({d.sheetCount} Sheet — {d.project?.kode || d.client})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Buat &amp; Buka Kanvas</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
