"use client";

import { useState } from "react";
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  HardDriveDownload,
  ListChecks,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  formatFileSize,
  PLC_PLATFORM_MAP,
  PROGRAM_CATEGORY_MAP,
} from "@/lib/program-library-schema";
import type { ProgramLibraryItem } from "@/lib/program-library-types";

interface ProgramDetailModalProps {
  item: ProgramLibraryItem;
  onClose: () => void;
  onEdit: (item: ProgramLibraryItem) => void;
  onDelete: (item: ProgramLibraryItem) => Promise<void>;
}

type DetailTab = "guide" | "pins" | "code";

export function ProgramDetailModal({
  item,
  onClose,
  onEdit,
  onDelete,
}: ProgramDetailModalProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>("guide");
  const [copiedCode, setCopiedCode] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { meta } = item;
  const platform = PLC_PLATFORM_MAP[meta.plcPlatform];
  const category = PROGRAM_CATEGORY_MAP[meta.category];

  const leftPins = meta.pins.filter((p) => p.direction !== "OUTPUT");
  const rightPins = meta.pins.filter((p) => p.direction === "OUTPUT");
  const rowCount = Math.max(leftPins.length, rightPins.length, 1);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(meta.codeSnippet || "");
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Abaikan jika clipboard ditolak
    }
  }

  async function handleDeleteClick() {
    const promptMsg = item.isBuiltin
      ? `Reset template "${item.title}" kembali ke bawaan default dan hapus file upload kustom tim?`
      : `Hapus "${item.title}" dari Library Program? Tindakan ini tidak dapat dibatalkan.`;
    if (!window.confirm(promptMsg)) return;

    setDeleting(true);
    try {
      await onDelete(item);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  platform?.badgeClass || "bg-slate-100 text-slate-800 border-slate-300"
                }`}
              >
                {platform?.label || meta.plcPlatform}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/10 text-slate-100 border border-white/20">
                {category?.label || meta.category}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                {meta.fbName} • {meta.fbVersion}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white leading-snug">
              {item.title}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Perangkat: <strong className="text-white">{meta.deviceBrand}</strong> ({meta.deviceModel}) • Protokol:{" "}
              <strong className="text-indigo-200">{meta.protocol}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer shrink-0"
            title="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Bar Download Cepat */}
        <div className="px-6 py-3.5 bg-indigo-50/70 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-700">
            <span className="font-bold text-indigo-950">Unduh untuk Import ke Software PLC:</span>{" "}
            <span className="text-slate-600">
              Pilih format siap import sesuai kebutuhan software Anda.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {meta.hasBinaryPayload && (
              <a
                href={`/api/program-library/${encodeURIComponent(item.id)}/download?format=binary`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs"
              >
                <HardDriveDownload className="w-4 h-4" />
                <span>
                  Download {meta.fileName || "File FB"}
                  {meta.fileSize ? ` (${formatFileSize(meta.fileSize)})` : ""}
                </span>
              </a>
            )}

            {meta.externalUrl && (
              <a
                href={meta.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Unduh Link Eksternal</span>
              </a>
            )}

            <a
              href={`/api/program-library/${encodeURIComponent(item.id)}/download?format=st`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>File .ST</span>
            </a>

            <a
              href={`/api/program-library/${encodeURIComponent(item.id)}/download?format=csv`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Label .CSV</span>
            </a>

            <a
              href={`/api/program-library/${encodeURIComponent(item.id)}/download?format=xml`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold"
            >
              <FileCode2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>PLCopen .XML</span>
            </a>
          </div>
        </div>

        {/* Body Scrollable */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <p className="text-sm text-slate-700 leading-relaxed">{meta.summary}</p>

          {/* Visual IEC Function Block Pinout Box */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Diagram Blok &amp; Pinout Function Block (IEC 61131-3)
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {leftPins.length} Input • {rightPins.length} Output
              </span>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[540px] max-w-3xl mx-auto rounded-xl border-2 border-slate-800 bg-white overflow-hidden shadow-xs">
                <div className="bg-slate-800 text-white px-4 py-1.5 text-center font-mono text-xs font-bold">
                  {meta.fbName}
                </div>
                <div className="divide-y divide-slate-100">
                  {Array.from({ length: rowCount }).map((_, idx) => {
                    const lp = leftPins[idx];
                    const rp = rightPins[idx];
                    return (
                      <div key={idx} className="grid grid-cols-2 gap-4 px-3 py-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          {lp ? (
                            <>
                              <span className="font-mono font-bold text-slate-900 truncate">
                                ─ {lp.name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-mono text-[10px] font-bold shrink-0">
                                {lp.dataType}
                              </span>
                            </>
                          ) : (
                            <span />
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 min-w-0 border-l border-slate-100 pl-3">
                          {rp ? (
                            <>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[10px] font-bold shrink-0">
                                {rp.dataType}
                              </span>
                              <span className="font-mono font-bold text-slate-900 truncate text-right">
                                {rp.name} ─
                              </span>
                            </>
                          ) : (
                            <span />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Tab Navigasi Detail */}
          <div>
            <div className="flex items-center gap-2 border-b border-slate-200 mb-4">
              <button
                type="button"
                onClick={() => setActiveTab("guide")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  activeTab === "guide"
                    ? "border-indigo-600 text-indigo-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Cara Import &amp; Setting Parameter</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("pins")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  activeTab === "pins"
                    ? "border-indigo-600 text-indigo-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>Tabel Pin I/O ({meta.pins.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("code")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  activeTab === "code"
                    ? "border-indigo-600 text-indigo-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Kode Program (ST)</span>
              </button>
            </div>

            {activeTab === "guide" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5 bg-white">
                  <h4 className="font-extrabold text-xs uppercase tracking-wide text-slate-800">
                    Langkah Import ke Software PLC
                  </h4>
                  {meta.importSteps.length > 0 ? (
                    <ol className="space-y-2 text-xs text-slate-700 list-decimal list-inside leading-relaxed">
                      {meta.importSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Download file FB di atas lalu import ke POU / Library software PLC Anda.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-2.5">
                  <h4 className="font-extrabold text-xs uppercase tracking-wide text-amber-900">
                    Catatan Parameter &amp; Wiring Lapangan
                  </h4>
                  {meta.parameterNotes.length > 0 ? (
                    <ul className="space-y-2 text-xs text-amber-950 list-disc list-inside leading-relaxed">
                      {meta.parameterNotes.map((note, i) => (
                        <li key={i}>{note}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-amber-800">
                      Periksa baudrate, alamat node, dan batas safety limit sebelum commissioning.
                    </p>
                  )}
                </div>
              </div>
            )}

            {activeTab === "pins" && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold">
                    <tr>
                      <th className="px-3.5 py-2.5">Arah</th>
                      <th className="px-3.5 py-2.5">Nama Pin</th>
                      <th className="px-3.5 py-2.5">Tipe</th>
                      <th className="px-3.5 py-2.5">Default</th>
                      <th className="px-3.5 py-2.5">Fungsi / Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {meta.pins.map((p, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              p.direction === "OUTPUT"
                                ? "bg-emerald-100 text-emerald-800"
                                : p.direction === "IN_OUT"
                                ? "bg-purple-100 text-purple-800"
                                : "bg-sky-100 text-sky-800"
                            }`}
                          >
                            {p.direction}
                          </span>
                        </td>
                        <td className="px-3.5 py-2 font-mono font-bold text-slate-900">
                          {p.name}
                        </td>
                        <td className="px-3.5 py-2 font-mono text-indigo-700 font-semibold">
                          {p.dataType}
                        </td>
                        <td className="px-3.5 py-2 font-mono text-slate-500">
                          {p.defaultValue || "-"}
                        </td>
                        <td className="px-3.5 py-2 text-slate-600">{p.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "code" && (
              <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 text-slate-100">
                <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-300">
                    {meta.fbName}.st (Structured Text IEC 61131-3)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCode()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Kode</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-4 text-xs font-mono overflow-x-auto leading-relaxed text-emerald-300">
                  {meta.codeSnippet || "(* Belum ada kode ST — silakan unggah file asli PLC *)"}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500">
            Dibuat oleh <strong className="text-slate-700">{item.authorName || "Tim Engineering"}</strong>
            {item.downloadCount > 0 ? ` • ${item.downloadCount}x diunduh` : ""}
          </div>

          <div className="flex items-center gap-2">
            {item.hasDbRecord && (
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteClick()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {item.isBuiltin ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{deleting ? "Mereset..." : "Reset ke Default"}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deleting ? "Menghapus..." : "Hapus"}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onEdit(item)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              {meta.hasBinaryPayload ? (
                <>
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit / Ganti File FB</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload File FB / Edit Template</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
