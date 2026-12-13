"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  HardDriveDownload,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { BUILT_IN_PROGRAM_TEMPLATES } from "@/lib/program-library-catalog";
import {
  formatFileSize,
  PLC_PLATFORM_MAP,
  PLC_PLATFORMS,
  PROGRAM_CATEGORIES,
  PROGRAM_CATEGORY_MAP,
} from "@/lib/program-library-schema";
import type {
  PlcPlatformId,
  ProgramCategoryId,
  ProgramLibraryItem,
} from "@/lib/program-library-types";
import { ProgramDetailModal } from "./ProgramDetailModal";
import { ProgramUploadModal } from "./ProgramUploadModal";

export function ProgramLibraryClient() {
  const [items, setItems] = useState<ProgramLibraryItem[]>(BUILT_IN_PROGRAM_TEMPLATES);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | ProgramCategoryId>("ALL");
  const [selectedPlatform, setSelectedPlatform] = useState<"ALL" | PlcPlatformId>("ALL");

  const [detailItem, setDetailItem] = useState<ProgramLibraryItem | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProgramLibraryItem | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/program-library", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Gagal memuat Library Program dari server.");
      }
      setItems(data.items as ProgramLibraryItem[]);
    } catch (err: unknown) {
      setFetchError(
        err instanceof Error ? err.message : "Gagal terhubung ke server untuk sinkronisasi library."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (selectedCategory !== "ALL" && it.meta.category !== selectedCategory) return false;
      if (selectedPlatform !== "ALL" && it.meta.plcPlatform !== selectedPlatform) return false;
      if (!q) return true;
      const haystack = [
        it.title,
        it.meta.fbName,
        it.meta.deviceBrand,
        it.meta.deviceModel,
        it.meta.protocol,
        it.meta.summary,
        it.meta.fileName || "",
        ...it.meta.tags,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, search, selectedCategory, selectedPlatform]);

  const stats = useMemo(() => {
    const customFiles = items.filter((i) => i.meta.hasBinaryPayload).length;
    const servoCount = items.filter((i) => i.meta.category === "servo_motion").length;
    return {
      total: items.length,
      customFiles,
      servoCount,
    };
  }, [items]);

  async function handleDeleteItem(item: ProgramLibraryItem) {
    const res = await fetch(`/api/program-library/${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || "Gagal menghapus item dari library.");
      return;
    }
    setDetailItem(null);
    await loadLibrary();
  }

  function handleSaved(savedItem: ProgramLibraryItem) {
    setUploadModalOpen(false);
    setEditingItem(null);
    setDetailItem(savedItem);
    void loadLibrary();
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 shadow-md border border-slate-700/80">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Library Program &amp; Function Block (FB) PLC PT. Twintech Precision</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Pusat Download Template &amp; Function Block (FB) Siap Import
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Unduh template FB untuk <strong>Misumi Servo Driver</strong>, Oriental Motor AZ, Mitsubishi MR-J4, Silinder Pneumatik, hingga Safety &amp; Vision dalam format <code>.ST</code>, Label <code>.CSV</code>, PLCopen <code>.XML</code>, atau file asli software PLC (<code>.gx3</code>, <code>.sul</code>, <code>.kvp</code>, <code>.zip</code>) yang diunggah tim.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadLibrary()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setUploadModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-extrabold shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Upload FB / Template Baru</span>
            </button>
          </div>
        </div>

        {/* Statistik Ringkas */}
        <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/10 text-xs">
          <div className="bg-white/5 rounded-2xl px-4 py-2.5 border border-white/10">
            <div className="text-slate-400 text-[11px]">Total FB / Template</div>
            <div className="text-lg font-extrabold text-white">{stats.total} Item</div>
          </div>
          <div className="bg-white/5 rounded-2xl px-4 py-2.5 border border-white/10">
            <div className="text-slate-400 text-[11px]">Servo &amp; Motion Axis</div>
            <div className="text-lg font-extrabold text-indigo-300">{stats.servoCount} FB</div>
          </div>
          <div className="bg-white/5 rounded-2xl px-4 py-2.5 border border-white/10">
            <div className="text-slate-400 text-[11px]">File Asli Terlampir Tim</div>
            <div className="text-lg font-extrabold text-emerald-300">{stats.customFiles} File</div>
          </div>
        </div>
      </section>

      {fetchError && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{fetchError} (Menampilkan katalog standar bawaan terlebih dahulu.)</span>
          <button
            type="button"
            onClick={() => void loadLibrary()}
            className="px-3 py-1 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Filter & Pencarian */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama FB, merek servo (mis. Misumi, Oriental, MR-J4), protokol (RS-485, Pulse)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={selectedPlatform}
            onChange={(e) => setSelectedPlatform(e.target.value as "ALL" | PlcPlatformId)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">Semua Software PLC</option>
            {PLC_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {/* Filter Tabs Kategori */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              selectedCategory === "ALL"
                ? "bg-slate-900 text-white shadow-2xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Semua Kategori
          </button>
          {PROGRAM_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                selectedCategory === c.id
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </section>

      {/* Grid Daftar FB & Template */}
      {loading && items.length === 0 ? (
        <div className="p-12 text-center text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          <span className="text-xs font-bold">Memuat Library Program PLC...</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <Cpu className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="font-extrabold text-sm text-slate-800">
            Tidak ada template atau FB yang cocok dengan pencarian Anda
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Coba bersihkan filter kata kunci atau unggah sendiri Function Block / file program proyek Anda ke Library ini.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setUploadModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Upload FB / Template Baru</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const platform = PLC_PLATFORM_MAP[item.meta.plcPlatform];
            const cat = PROGRAM_CATEGORY_MAP[item.meta.category];
            const inCount = item.meta.pins.filter((p) => p.direction !== "OUTPUT").length;
            const outCount = item.meta.pins.filter((p) => p.direction === "OUTPUT").length;

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 shadow-2xs hover:shadow-md transition flex flex-col justify-between overflow-hidden"
              >
                <div className="p-4 space-y-3">
                  {/* Top badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          platform?.badgeClass || "bg-slate-100 text-slate-700 border-slate-300"
                        }`}
                      >
                        {platform?.shortLabel || item.meta.plcPlatform}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {cat?.shortLabel || item.meta.category}
                      </span>
                      {item.meta.hasBinaryPayload && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                          File Asli Siap
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono font-bold text-slate-400 shrink-0">
                      {item.meta.fbVersion}
                    </span>
                  </div>

                  {/* Title & Brand */}
                  <div>
                    <div className="text-[11px] font-bold text-indigo-700 uppercase tracking-wide">
                      {item.meta.deviceBrand} • {item.meta.protocol}
                    </div>
                    <h3 className="font-extrabold text-sm text-slate-900 mt-0.5 leading-snug">
                      {item.title}
                    </h3>
                    <div className="mt-1 font-mono text-[11px] font-bold text-slate-600 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg inline-block">
                      {item.meta.fbName} ({inCount} IN / {outCount} OUT)
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                    {item.meta.summary}
                  </p>

                  {item.meta.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {item.meta.tags.slice(0, 5).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.meta.hasBinaryPayload && (
                      <a
                        href={`/api/program-library/${encodeURIComponent(item.id)}/download?format=binary`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold shadow-2xs"
                        title={`Download file asli ${item.meta.fileName || ""}`}
                      >
                        <HardDriveDownload className="w-3.5 h-3.5" />
                        <span>
                          {item.meta.fileName ? item.meta.fileName.slice(0, 18) : "File Asli"}
                          {item.meta.fileSize ? ` (${formatFileSize(item.meta.fileSize)})` : ""}
                        </span>
                      </a>
                    )}

                    <a
                      href={`/api/program-library/${encodeURIComponent(item.id)}/download?format=st`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold"
                      title="Unduh kode Function Block Structured Text (.st)"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.ST</span>
                    </a>

                    <a
                      href={`/api/program-library/${encodeURIComponent(item.id)}/download?format=csv`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-bold"
                      title="Unduh tabel Pin Local Label GX Works (.csv)"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                      <span>.CSV</span>
                    </a>

                    <a
                      href={`/api/program-library/${encodeURIComponent(item.id)}/download?format=xml`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-bold"
                      title="Unduh PLCopen TC6 XML (.xml)"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-indigo-600" />
                      <span>.XML</span>
                    </a>

                    {item.meta.externalUrl && (
                      <a
                        href={item.meta.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold"
                        title="Buka link file eksternal"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Link</span>
                      </a>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setDetailItem(item)}
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Detail Pinout &amp; Cara Import</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setUploadModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                      title="Upload file FB (.gx3/.sul/.kvp/.zip) atau edit metadata template ini"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{item.meta.hasBinaryPayload ? "Edit File" : "Lampirkan File"}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {detailItem && (
        <ProgramDetailModal
          item={detailItem}
          onClose={() => setDetailItem(null)}
          onEdit={(item) => {
            setDetailItem(null);
            setEditingItem(item);
            setUploadModalOpen(true);
          }}
          onDelete={handleDeleteItem}
        />
      )}

      {uploadModalOpen && (
        <ProgramUploadModal
          initialItem={editingItem}
          onClose={() => {
            setUploadModalOpen(false);
            setEditingItem(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
