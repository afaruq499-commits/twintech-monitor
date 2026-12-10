"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCode2,
  FileJson,
  FolderCheck,
  Loader2,
  Printer,
  X,
} from "lucide-react";
import {
  downloadWiringJson,
  downloadWiringPdf,
  downloadWiringSvg,
  exportWiringDocumentToPdfBytes,
} from "@/lib/wiring-pdf";
import type { WiringDocumentData, WiringTitleBlock } from "@/lib/wiring-types";
import { CadSheetPreviewSvg } from "./WiringSymbolSvg";

interface WiringExportPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  doc: WiringDocumentData;
  diagramName: string;
  projectId?: string | null;
  onUpdateTitleBlock: (patch: Partial<WiringTitleBlock>) => void;
  onSavedToProject?: (pdfUrl: string, pdfName: string) => void;
}

export function WiringExportPdfModal({
  isOpen,
  onClose,
  doc,
  diagramName,
  projectId,
  onUpdateTitleBlock,
  onSavedToProject,
}: WiringExportPdfModalProps) {
  const [previewIdx, setPreviewIdx] = useState(0);
  const [monochrome, setMonochrome] = useState(true);
  const [autoFit, setAutoFit] = useState(true);
  const [attachBusy, setAttachBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  if (!isOpen) return null;

  const safeIdx = Math.min(previewIdx, Math.max(0, doc.sheets.length - 1));
  const activeSheet = doc.sheets[safeIdx] || doc.sheets[0];
  const tb = doc.titleBlock;

  const baseFileName = `${(tb.dwgNo || diagramName || "WIRING_DIAGRAM")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")}_WIRING`;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleDownloadPdf = () => {
    downloadWiringPdf(doc, `${baseFileName}.pdf`, {
      monochrome,
      autoFit,
      includeTitleBlock: true,
    });
    showToast(`File ${baseFileName}.pdf (${doc.sheets.length} halaman vektor CAD) berhasil diunduh.`);
  };

  const handlePrintPdf = () => {
    const bytes = exportWiringDocumentToPdfBytes(doc, {
      monochrome,
      autoFit,
      includeTitleBlock: true,
    });
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blobUrl = URL.createObjectURL(new Blob([copy.buffer], { type: "application/pdf" }));
    const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
    if (!win) {
      window.print();
    } else {
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    }
  };

  const handleDownloadSvg = () => {
    downloadWiringSvg(
      doc,
      safeIdx,
      `${baseFileName}_Sheet_${activeSheet.sheetNo}.svg`,
      { monochrome, autoFit, includeTitleBlock: true }
    );
    showToast(`Sheet ${activeSheet.sheetNo} SVG berhasil diunduh.`);
  };

  const handleAttachPdfToProject = async () => {
    if (!projectId) return;
    setAttachBusy(true);
    try {
      const pdfBytes = exportWiringDocumentToPdfBytes(doc, {
        monochrome,
        autoFit,
        includeTitleBlock: true,
      });
      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      const pdfFile = new File([copy.buffer], `${baseFileName}.pdf`, {
        type: "application/pdf",
      });

      const formData = new FormData();
      formData.append("file", pdfFile);
      formData.append("category", "wiring-diagrams");

      const resUpload = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const upJson = await resUpload.json();
      if (!resUpload.ok || !upJson.url) {
        throw new Error(upJson.error || "Gagal mengunggah PDF diagram wiring ke proyek.");
      }

      const resPatch = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wiringDiagramPdfUrl: upJson.url,
          wiringDiagramPdfName: upJson.fileName || `${baseFileName}.pdf`,
        }),
      });
      if (!resPatch.ok) {
        throw new Error("PDF berhasil diunggah, tetapi gagal menautkan ke proyek.");
      }

      onSavedToProject?.(upJson.url, upJson.fileName || `${baseFileName}.pdf`);
      showToast("PDF Vektor berhasil disimpan langsung ke dokumen Diagram Wiring Proyek!");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menyimpan PDF ke proyek.");
    } finally {
      setAttachBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-xs print:p-0 print:bg-white print:static">
      <div className="w-full max-w-6xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] print:max-h-none print:border-none print:shadow-none print:rounded-none">
        {/* Header Modal */}
        <div className="px-5 py-3.5 bg-slate-800 border-b border-slate-700 text-white flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-300">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base">
                Preview &amp; Export PDF Standar PT. Twintech Precision
              </h3>
              <p className="text-xs text-slate-400">
                Hasil ekspor berbentuk Vektor Multi-Halaman A3 Landscape lengkap Etiket CAD ({doc.sheets.length} Sheet).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF ({doc.sheets.length} Hal)</span>
            </button>

            {projectId && (
              <button
                type="button"
                onClick={handleAttachPdfToProject}
                disabled={attachBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md cursor-pointer disabled:opacity-60"
                title="Simpan langsung sebagai lampiran Diagram Wiring Proyek & lengkapi ceklis dokumen"
              >
                {attachBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FolderCheck className="w-4 h-4" />
                )}
                <span>Simpan PDF ke Proyek</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Buka PDF / Print</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold cursor-pointer"
            >
              <span>SVG</span>
            </button>

            <button
              type="button"
              onClick={() => downloadWiringJson(doc, baseFileName)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold cursor-pointer"
              title="Backup JSON untuk dipindah/dibuka ulang"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bar Opsi & Edit Etiket Singkat */}
        <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200 print:hidden">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={monochrome}
                onChange={(e) => setMonochrome(e.target.checked)}
              />
              <span className="font-bold">Hitam-Putih CAD Klasik</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoFit}
                onChange={(e) => setAutoFit(e.target.checked)}
              />
              <span className="font-bold">Auto-Fit Gambar ke Kertas</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={tb.client}
              onChange={(e) => onUpdateTitleBlock({ client: e.target.value })}
              placeholder="Client"
              className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-xs w-44"
            />
            <input
              type="text"
              value={tb.dwgNo}
              onChange={(e) => onUpdateTitleBlock({ dwgNo: e.target.value })}
              placeholder="DWG No."
              className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-xs font-mono w-32"
            />
            <input
              type="text"
              value={tb.drawnBy}
              onChange={(e) => onUpdateTitleBlock({ drawnBy: e.target.value })}
              placeholder="Drawn By"
              className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-xs w-20"
            />
          </div>

          {/* Navigator Sheet */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safeIdx <= 0}
              onClick={() => setPreviewIdx(Math.max(0, safeIdx - 1))}
              className="p-1.5 rounded bg-slate-800 border border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono font-bold px-2">
              Sheet {safeIdx + 1} / {doc.sheets.length}
            </span>
            <button
              type="button"
              disabled={safeIdx >= doc.sheets.length - 1}
              onClick={() => setPreviewIdx(Math.min(doc.sheets.length - 1, safeIdx + 1))}
              className="p-1.5 rounded bg-slate-800 border border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {toast && (
          <div className="mx-5 mt-3 px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-2 print:hidden">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Preview Kertas CAD */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-950 flex flex-col items-center gap-6 print:p-0 print:bg-white">
          <div className="w-full max-w-[1050px] aspect-[1188/840] bg-white shadow-2xl rounded-sm overflow-hidden print:hidden">
            <CadSheetPreviewSvg
              doc={doc}
              sheetIndex={safeIdx}
              monochrome={monochrome}
              autoFit={autoFit}
            />
          </div>

          {/* Saat Print Browser: render semua sheet berurutan */}
          <div className="hidden print:block w-full">
            {doc.sheets.map((s, idx) => (
              <div
                key={s.id}
                className="w-full"
                style={{ pageBreakAfter: idx < doc.sheets.length - 1 ? "always" : "auto" }}
              >
                <CadSheetPreviewSvg
                  doc={doc}
                  sheetIndex={idx}
                  monochrome={monochrome}
                  autoFit={autoFit}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
