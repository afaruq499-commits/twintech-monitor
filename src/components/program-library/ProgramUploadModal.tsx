"use client";

import { useRef, useState } from "react";
import { Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import {
  detectPlcPlatformFromFileName,
  formatFileSize,
  MAX_PROGRAM_BINARY_BYTES,
  PLC_PLATFORMS,
  PROGRAM_CATEGORIES,
} from "@/lib/program-library-schema";
import type {
  FbPinDefinition,
  FbPinDirection,
  PlcPlatformId,
  ProgramCategoryId,
  ProgramLibraryItem,
} from "@/lib/program-library-types";

interface ProgramUploadModalProps {
  initialItem?: ProgramLibraryItem | null;
  onClose: () => void;
  onSaved: (item: ProgramLibraryItem) => void;
}

export function ProgramUploadModal({
  initialItem,
  onClose,
  onSaved,
}: ProgramUploadModalProps) {
  const isEditing = Boolean(initialItem);
  const metaInit = initialItem?.meta;

  const [title, setTitle] = useState(initialItem?.title || "");
  const [category, setCategory] = useState<ProgramCategoryId>(
    metaInit?.category || "servo_motion"
  );
  const [plcPlatform, setPlcPlatform] = useState<PlcPlatformId>(
    metaInit?.plcPlatform || "mitsubishi_gx3"
  );
  const [deviceBrand, setDeviceBrand] = useState(metaInit?.deviceBrand || "MISUMI");
  const [deviceModel, setDeviceModel] = useState(metaInit?.deviceModel || "");
  const [protocol, setProtocol] = useState(metaInit?.protocol || "RS-485 / Digital I/O");
  const [fbName, setFbName] = useState(metaInit?.fbName || "FB_Custom_Device");
  const [fbVersion, setFbVersion] = useState(metaInit?.fbVersion || "v1.0");
  const [summary, setSummary] = useState(metaInit?.summary || "");
  const [tagsText, setTagsText] = useState((metaInit?.tags || []).join(", "));
  const [importStepsText, setImportStepsText] = useState(
    (metaInit?.importSteps || []).join("\n")
  );
  const [paramNotesText, setParamNotesText] = useState(
    (metaInit?.parameterNotes || []).join("\n")
  );
  const [codeSnippet, setCodeSnippet] = useState(metaInit?.codeSnippet || "");
  const [externalUrl, setExternalUrl] = useState(metaInit?.externalUrl || "");
  const [pins, setPins] = useState<FbPinDefinition[]>(
    metaInit?.pins?.length
      ? metaInit.pins
      : [
          {
            name: "i_Enable",
            direction: "INPUT",
            dataType: "BOOL",
            defaultValue: "FALSE",
            description: "Aktifkan Function Block",
          },
          {
            name: "q_Ready",
            direction: "OUTPUT",
            dataType: "BOOL",
            description: "Status siap",
          },
        ]
  );

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFilePick(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_PROGRAM_BINARY_BYTES) {
      setErrorMsg(
        `Ukuran file (${formatFileSize(file.size)}) melebihi batas 4 MB. Gunakan arsip FB kecil (<= 4 MB) atau isi tautan eksternal.`
      );
      return;
    }
    setErrorMsg(null);
    setSelectedFile(file);
    setRemoveExistingFile(false);

    if (!isEditing) {
      setPlcPlatform(detectPlcPlatformFromFileName(file.name));
      const base = file.name.replace(/\.[^/.]+$/, "");
      if (!title.trim()) setTitle(base.replace(/[_-]+/g, " "));
      if (fbName === "FB_Custom_Device") {
        setFbName(base.replace(/[^a-zA-Z0-9_]+/g, "_").slice(0, 60));
      }
    }
  }

  function handleAddPin() {
    setPins((prev) => [
      ...prev,
      {
        name: `i_Pin${prev.length + 1}`,
        direction: "INPUT",
        dataType: "BOOL",
        defaultValue: "",
        description: "",
      },
    ]);
  }

  function handleUpdatePin(idx: number, patch: Partial<FbPinDefinition>) {
    setPins((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  }

  function handleRemovePin(idx: number) {
    setPins((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim() || !deviceBrand.trim() || !deviceModel.trim() || !fbName.trim() || !summary.trim()) {
      setErrorMsg("Judul, Merek, Tipe/Model, Nama FB, dan Ringkasan wajib diisi.");
      return;
    }

    const cleanPins = pins.filter((p) => p.name.trim() && p.dataType.trim());
    const metaPayload = {
      builtinSlug: metaInit?.builtinSlug,
      category,
      plcPlatform,
      deviceBrand: deviceBrand.trim(),
      deviceModel: deviceModel.trim(),
      protocol: protocol.trim() || "Standard I/O",
      fbName: fbName.trim(),
      fbVersion: fbVersion.trim() || "v1.0",
      summary: summary.trim(),
      tags: tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20),
      importSteps: importStepsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20),
      parameterNotes: paramNotesText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20),
      pins: cleanPins,
      codeSnippet,
      externalUrl: externalUrl.trim() || undefined,
    };

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("meta", JSON.stringify(metaPayload));
    if (selectedFile) {
      formData.append("file", selectedFile);
    }
    if (removeExistingFile) {
      formData.append("removeFile", "1");
    }

    setSubmitting(true);
    try {
      const endpoint = initialItem
        ? `/api/program-library/${encodeURIComponent(initialItem.id)}`
        : "/api/program-library";
      const method = initialItem ? "PUT" : "POST";

      const res = await fetch(endpoint, { method, body: formData });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Gagal menyimpan ke Library Program.");
      }

      onSaved(data.item as ProgramLibraryItem);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan template FB."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-4xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold">
              {isEditing
                ? `Edit / Upload File FB — ${initialItem?.title}`
                : "Upload Template & Function Block Baru"}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Unggah file FB asli (.gx3, .sul, .msl, .kvp, .p7, .kpr, .fkg, .zip) atau lengkapi struktur pin &amp; kode ST.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
              {errorMsg}
            </div>
          )}

          {/* Upload File FB */}
          <div className="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-extrabold text-slate-900 text-sm">
                  Lampiran File Asli Software PLC (Maks. 4 MB)
                </div>
                <p className="text-[11px] text-slate-600">
                  Mendukung file GX Works3/2 (<code>.gx3</code>, <code>.sul</code>, <code>.msl</code>), Keyence (<code>.kvp</code>), Panasonic (<code>.p7</code>, <code>.kpr</code>), Fatek (<code>.fkg</code>), PLCopen <code>.xml</code>, <code>.st</code>, atau arsip <code>.zip</code>.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih File FB / Program</span>
              </button>
            </div>

            {selectedFile ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-indigo-200">
                <span className="font-mono font-bold text-indigo-800 truncate">
                  File baru: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="text-rose-600 font-bold hover:underline cursor-pointer"
                >
                  Batal pilih
                </button>
              </div>
            ) : metaInit?.hasBinaryPayload && !removeExistingFile ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="font-mono font-bold text-emerald-800 truncate">
                  Tersimpan saat ini: {metaInit.fileName} (
                  {formatFileSize(metaInit.fileSize)})
                </span>
                <button
                  type="button"
                  onClick={() => setRemoveExistingFile(true)}
                  className="text-rose-600 font-bold hover:underline cursor-pointer"
                >
                  Hapus lampiran file
                </button>
              </div>
            ) : null}

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Atau Tautan Eksternal (Opsional — untuk file project utuh &gt; 4 MB di Google Drive / OneDrive)
              </label>
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Metadata Dasar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Judul Template / Program *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: FB Misumi Servo Driver EXRS (RS-485)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500 font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Kategori *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProgramCategoryId)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
              >
                {PROGRAM_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Software PLC *</label>
              <select
                value={plcPlatform}
                onChange={(e) => setPlcPlatform(e.target.value as PlcPlatformId)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
              >
                {PLC_PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Merek Perangkat *</label>
              <input
                type="text"
                required
                value={deviceBrand}
                onChange={(e) => setDeviceBrand(e.target.value)}
                placeholder="MISUMI / Oriental Motor / Mitsubishi / SMC"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Tipe / Seri Model *</label>
              <input
                type="text"
                required
                value={deviceModel}
                onChange={(e) => setDeviceModel(e.target.value)}
                placeholder="Misal: EXRS / E-MASH / AZD-AD"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Identifier FB *</label>
              <input
                type="text"
                required
                value={fbName}
                onChange={(e) => setFbName(e.target.value)}
                placeholder="FB_Misumi_Servo_Modbus"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Protokol</label>
                <input
                  type="text"
                  value={protocol}
                  onChange={(e) => setProtocol(e.target.value)}
                  placeholder="RS-485 Modbus / Pulse"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Versi FB</label>
                <input
                  type="text"
                  value={fbVersion}
                  onChange={(e) => setFbVersion(e.target.value)}
                  placeholder="v1.0"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Ringkasan Fungsi *</label>
              <textarea
                rows={2}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Jelaskan kegunaan FB ini, misal: kontrol posisi, homing, dan alarm reset servo driver Misumi..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Tag Pencarian (pisahkan koma)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Misumi, Servo, RS-485, FX5U"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Daftar Pin I/O */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">
                Daftar Pin I/O Function Block (untuk .ST, Label .CSV &amp; .XML)
              </span>
              <button
                type="button"
                onClick={handleAddPin}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Pin</span>
              </button>
            </div>

            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {pins.map((pin, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={pin.direction}
                    onChange={(e) =>
                      handleUpdatePin(idx, { direction: e.target.value as FbPinDirection })
                    }
                    className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    <option value="INPUT">INPUT</option>
                    <option value="OUTPUT">OUTPUT</option>
                    <option value="IN_OUT">IN_OUT</option>
                  </select>
                  <input
                    type="text"
                    value={pin.name}
                    onChange={(e) => handleUpdatePin(idx, { name: e.target.value })}
                    placeholder="i_Enable"
                    className="col-span-3 px-2 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                  <input
                    type="text"
                    value={pin.dataType}
                    onChange={(e) => handleUpdatePin(idx, { dataType: e.target.value })}
                    placeholder="BOOL"
                    className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                  <input
                    type="text"
                    value={pin.description}
                    onChange={(e) => handleUpdatePin(idx, { description: e.target.value })}
                    placeholder="Deskripsi pin..."
                    className="col-span-4 px-2 py-1.5 rounded-lg border border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemovePin(idx)}
                    className="col-span-1 p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer flex justify-center"
                    title="Hapus pin"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Panduan Import & Kode ST */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Langkah Import (1 baris = 1 langkah)
              </label>
              <textarea
                rows={4}
                value={importStepsText}
                onChange={(e) => setImportStepsText(e.target.value)}
                placeholder="1. Buka GX Works3 -> FB/FUN..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Catatan Parameter Driver (1 baris = 1 poin)
              </label>
              <textarea
                rows={4}
                value={paramNotesText}
                onChange={(e) => setParamNotesText(e.target.value)}
                placeholder="Baudrate 38400, Node ID 1..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Kode Program ST (Opsional — dipakai juga untuk generate file .ST &amp; .XML)
            </label>
            <textarea
              rows={5}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="q_Ready := i_Enable AND NOT q_Fault;"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono bg-slate-50 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <span>Simpan ke Library</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
