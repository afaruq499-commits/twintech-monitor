"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Cpu,
  Eye,
  FileDown,
  FolderKanban,
  Loader2,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Plus,
  Redo2,
  Replace,
  Save,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import type { PlcAddressEntry } from "@/lib/plc-address-allocator";
import { importWiringJson } from "@/lib/wiring-pdf";
import {
  batchReplaceLabels,
  createClipboardPayload,
  duplicateNodeWithIncrement,
  remapClipboardPayload,
} from "@/lib/wiring-routing";
import { createEmptySheet } from "@/lib/wiring-schema";
import { getNodeTerminals, PLC_PIN_PITCH, SYMBOL_MAP } from "@/lib/wiring-symbols";
import {
  buildSheetsFromPlcAddresses,
  WIRING_CIRCUIT_BLOCKS,
  type WiringCircuitBlock,
} from "@/lib/wiring-templates";
import type {
  SymbolDefinition,
  WiringClipboardPayload,
  WiringDocumentData,
  WiringNode,
  WiringRotation,
  WiringSheet,
  WiringTitleBlock,
  WiringViewport,
} from "@/lib/wiring-types";
import { WiringCanvas } from "./WiringCanvas";
import { WiringExportPdfModal } from "./WiringExportPdfModal";
import { WiringImportFromProjectModal } from "./WiringImportFromProjectModal";
import { WiringPalette } from "./WiringPalette";
import { WiringPropertyPanel } from "./WiringPropertyPanel";

const CLIPBOARD_STORAGE_KEY = "twintech_wiring_clipboard_v1";

interface ProjectContextInfo {
  id: string;
  kode: string | null;
  nama: string;
  client: string;
  pic: string | null;
  plcAddressesJson?: string | null;
}

interface WiringEditorProps {
  diagramId: string;
  initialName: string;
  initialDoc: WiringDocumentData;
  initialProject?: ProjectContextInfo | null;
  onBackToLibrary: () => void;
}

export function WiringEditor({
  diagramId,
  initialName,
  initialDoc,
  initialProject = null,
  onBackToLibrary,
}: WiringEditorProps) {
  const [name, setName] = useState(initialName);
  const [doc, setDoc] = useState<WiringDocumentData>(initialDoc);
  const [project] = useState<ProjectContextInfo | null>(initialProject);

  // History Undo/Redo (per dokumen)
  const [past, setPast] = useState<WiringDocumentData[]>([]);
  const [future, setFuture] = useState<WiringDocumentData[]>([]);

  // Seleksi & UI
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [paletteCollapsed, setPaletteCollapsed] = useState(false);
  const [propertyCollapsed, setPropertyCollapsed] = useState(false);
  const [showSheetGuide, setShowSheetGuide] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const monochromeCad = true;

  const editorRootRef = useRef<HTMLDivElement>(null);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        const el = editorRootRef.current;
        if (el?.requestFullscreen) {
          el.requestFullscreen().catch(() => {
            // Fallback fixed viewport tetap aktif jika browser memblokir native fullscreen
          });
        }
      } else if (typeof document !== "undefined" && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Clipboard lintas proyek
  const [hasClipboard, setHasClipboard] = useState(false);

  // Modals & status simpan
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");

  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty" | "error">("saved");
  const [toast, setToast] = useState<string | null>(null);
  const jsonUploadRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const nameRef = useRef(name);
  nameRef.current = name;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    try {
      setHasClipboard(Boolean(localStorage.getItem(CLIPBOARD_STORAGE_KEY)));
    } catch {
      // abaikan
    }
  }, []);

  const activeSheet = useMemo(
    () => doc.sheets.find((s) => s.id === doc.activeSheetId) || doc.sheets[0],
    [doc]
  );

  // Persistensi ke server (auto-save debounce + simpan manual)
  const saveToServer = useCallback(
    async (nextDoc?: WiringDocumentData, nextName?: string) => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/wiring/diagrams/${diagramId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: (nextName ?? nameRef.current).trim() || "Diagram Wiring",
            data: nextDoc ?? docRef.current,
          }),
        });
        if (!res.ok) throw new Error("Save failed");
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    },
    [diagramId]
  );

  const scheduleAutoSave = useCallback(() => {
    setSaveState("dirty");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void saveToServer();
    }, 1100);
  }, [saveToServer]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Helper mutasi dokumen dengan Undo History
  const applyDocChange = useCallback(
    (updater: (prev: WiringDocumentData) => WiringDocumentData, recordUndo = true) => {
      setDoc((prev) => {
        const next = updater(prev);
        if (recordUndo) {
          setPast((h) => [...h.slice(-39), prev]);
          setFuture([]);
        }
        return next;
      });
      scheduleAutoSave();
    },
    [scheduleAutoSave]
  );

  const updateActiveSheet = useCallback(
    (updater: (sheet: WiringSheet) => WiringSheet, recordUndo = true) => {
      applyDocChange(
        (prev) => ({
          ...prev,
          sheets: prev.sheets.map((s) =>
            s.id === activeSheet.id ? updater(s) : s
          ),
        }),
        recordUndo
      );
    },
    [applyDocChange, activeSheet.id]
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const prevState = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [doc, ...f.slice(0, 39)]);
    setDoc(prevState);
    setSelectedNodeIds([]);
    setSelectedWireId(null);
    scheduleAutoSave();
  }, [past, doc, scheduleAutoSave]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const nextState = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, doc]);
    setDoc(nextState);
    setSelectedNodeIds([]);
    setSelectedWireId(null);
    scheduleAutoSave();
  }, [future, doc, scheduleAutoSave]);

  // Copy & Paste Lintas Proyek!
  const handleCopySelection = useCallback(() => {
    if (selectedNodeIds.length === 0) {
      showToast("Pilih minimal 1 simbol terlebih dahulu untuk disalin.");
      return;
    }
    const payload = createClipboardPayload(
      selectedNodeIds,
      activeSheet.nodes,
      activeSheet.wires,
      project?.nama || name
    );
    try {
      localStorage.setItem(CLIPBOARD_STORAGE_KEY, JSON.stringify(payload));
      setHasClipboard(true);
    } catch {
      // abaikan
    }
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(JSON.stringify(payload)).catch(() => {});
    }
    showToast(
      `${payload.nodes.length} simbol & ${payload.wires.length} kawat disalin! Bisa di-Ctrl+V di halaman atau proyek mana pun.`
    );
  }, [selectedNodeIds, activeSheet.nodes, activeSheet.wires, project?.nama, name, showToast]);

  const handlePasteSelection = useCallback(() => {
    let payload: WiringClipboardPayload | null = null;
    try {
      const raw = localStorage.getItem(CLIPBOARD_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.kind === "twintech-wiring-clipboard-v1" && Array.isArray(parsed.nodes)) {
          payload = parsed as WiringClipboardPayload;
        }
      }
    } catch {
      payload = null;
    }
    if (!payload || payload.nodes.length === 0) {
      showToast("Clipboard kosong. Salin rangkaian dulu dengan Ctrl+C.");
      return;
    }
    const remapped = remapClipboardPayload(payload.nodes, payload.wires, { x: 40, y: 40 });
    updateActiveSheet((s) => ({
      ...s,
      nodes: [...s.nodes, ...remapped.nodes],
      wires: [...s.wires, ...remapped.wires],
    }));
    setSelectedNodeIds(remapped.nodes.map((n) => n.id));
    setSelectedWireId(null);
    showToast(
      `${remapped.nodes.length} simbol & ${remapped.wires.length} kawat ditempel${
        payload.sourceProjectName ? ` (dari ${payload.sourceProjectName})` : ""
      }.`
    );
  }, [updateActiveSheet, showToast]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedWireId) {
      updateActiveSheet((s) => ({
        ...s,
        wires: s.wires.filter((w) => w.id !== selectedWireId),
      }));
      setSelectedWireId(null);
      return;
    }
    if (selectedNodeIds.length > 0) {
      const delSet = new Set(selectedNodeIds);
      updateActiveSheet((s) => ({
        ...s,
        nodes: s.nodes.filter((n) => !delSet.has(n.id)),
        wires: s.wires.filter(
          (w) =>
            (!w.fromNodeId || !delSet.has(w.fromNodeId)) &&
            (!w.toNodeId || !delSet.has(w.toNodeId))
        ),
      }));
      setSelectedNodeIds([]);
    }
  }, [selectedWireId, selectedNodeIds, updateActiveSheet]);

  const handleRotateNode = useCallback(
    (nodeId: string, stepDeg: 90 | 180) => {
      updateActiveSheet((s) => ({
        ...s,
        nodes: s.nodes.map((n) => {
          if (n.id !== nodeId) return n;
          const nextRot = ((n.rotation + stepDeg) % 360) as WiringRotation;
          const swapDims = stepDeg === 90;
          return {
            ...n,
            rotation: nextRot,
            width: swapDims ? n.height : n.width,
            height: swapDims ? n.width : n.height,
          };
        }),
      }));
    },
    [updateActiveSheet]
  );

  // Pintasan Keyboard Produktivitas
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveToServer();
        showToast("Diagram tersimpan ke database.");
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
        e.preventDefault();
        handleCopySelection();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        handlePasteSelection();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedNodeIds.length > 0 || selectedWireId) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (e.key.toLowerCase() === "r" && selectedNodeIds.length === 1) {
        e.preventDefault();
        handleRotateNode(selectedNodeIds[0], 90);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    saveToServer,
    showToast,
    handleUndo,
    handleRedo,
    handleCopySelection,
    handlePasteSelection,
    handleDeleteSelected,
    handleRotateNode,
    selectedNodeIds,
    selectedWireId,
  ]);

  // Penambahan simbol / blok
  const placeSymbolAt = useCallback(
    (sym: SymbolDefinition, x: number, y: number) => {
      const node: WiringNode = {
        id: `wn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        symbolId: sym.id,
        x: Math.round(x / 10) * 10,
        y: Math.round(y / 10) * 10,
        width: sym.defaultWidth,
        height: sym.defaultHeight,
        rotation: 0,
        tag: sym.defaultTag,
        spec: sym.defaultSpec,
        label: sym.defaultLabel,
        pins: sym.defaultPins ? structuredClone(sym.defaultPins) : undefined,
      };
      updateActiveSheet((s) => ({ ...s, nodes: [...s.nodes, node] }));
      setSelectedNodeIds([node.id]);
      setSelectedWireId(null);
    },
    [updateActiveSheet]
  );

  const placeBlockAt = useCallback(
    (block: WiringCircuitBlock, x: number, y: number) => {
      const built = block.build(Math.round(x / 10) * 10, Math.round(y / 10) * 10);
      updateActiveSheet((s) => ({
        ...s,
        nodes: [...s.nodes, ...built.nodes],
        wires: [...s.wires, ...built.wires],
      }));
      setSelectedNodeIds(built.nodes.map((n) => n.id));
      setSelectedWireId(null);
      showToast(`${block.name} ditambahkan ke kanvas.`);
    },
    [updateActiveSheet, showToast]
  );

  const handleDuplicateNodesIncrement = (ids: string[]) => {
    const idSet = new Set(ids);
    const created: WiringNode[] = [];
    for (const n of activeSheet.nodes) {
      if (idSet.has(n.id)) {
        created.push(duplicateNodeWithIncrement(n));
      }
    }
    if (created.length === 0) return;
    updateActiveSheet((s) => ({ ...s, nodes: [...s.nodes, ...created] }));
    setSelectedNodeIds(created.map((n) => n.id));
    showToast(`${created.length} komponen diduplikat dengan nomor urut baru.`);
  };

  const handleAlignNodes = (mode: "left" | "top" | "centerX") => {
    const sel = activeSheet.nodes.filter((n) => selectedNodeIds.includes(n.id));
    if (sel.length < 2) return;
    const minX = Math.min(...sel.map((n) => n.x));
    const minY = Math.min(...sel.map((n) => n.y));
    const avgCenterX = sel.reduce((a, b) => a + b.x + b.width / 2, 0) / sel.length;
    updateActiveSheet((s) => ({
      ...s,
      nodes: s.nodes.map((n) => {
        if (!selectedNodeIds.includes(n.id)) return n;
        if (mode === "left") return { ...n, x: minX };
        if (mode === "top") return { ...n, y: minY };
        return { ...n, x: Math.round((avgCenterX - n.width / 2) / 10) * 10 };
      }),
    }));
  };

  // Multi-Sheet Operations
  const handleAddSheet = () => {
    const nextNo = String(doc.sheets.length + 1);
    const ns = createEmptySheet(nextNo, `HALAMAN ${nextNo}`);
    applyDocChange((prev) => ({
      ...prev,
      activeSheetId: ns.id,
      sheets: [...prev.sheets, ns],
    }));
    setSelectedNodeIds([]);
    setSelectedWireId(null);
  };

  const handleDuplicateActiveSheet = () => {
    const remapped = remapClipboardPayload(activeSheet.nodes, activeSheet.wires, { x: 0, y: 0 });
    const nextNo = String(doc.sheets.length + 1);
    const copySheet: WiringSheet = {
      ...structuredClone(activeSheet),
      id: `sheet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sheetNo: nextNo,
      title: `${activeSheet.title} (COPY)`,
      nodes: remapped.nodes,
      wires: remapped.wires,
    };
    applyDocChange((prev) => ({
      ...prev,
      activeSheetId: copySheet.id,
      sheets: [...prev.sheets, copySheet],
    }));
    showToast(`Sheet ${activeSheet.sheetNo} diduplikat menjadi Sheet ${nextNo}.`);
  };

  const handleDeleteSheet = (sheetId: string) => {
    if (doc.sheets.length <= 1) {
      showToast("Minimal harus ada 1 halaman dalam diagram.");
      return;
    }
    if (!window.confirm("Hapus halaman (sheet) ini?")) return;
    applyDocChange((prev) => {
      const remaining = prev.sheets
        .filter((s) => s.id !== sheetId)
        .map((s, idx) => ({ ...s, sheetNo: String(idx + 1) }));
      return {
        ...prev,
        activeSheetId:
          prev.activeSheetId === sheetId ? remaining[0].id : prev.activeSheetId,
        sheets: remaining,
      };
    });
    setSelectedNodeIds([]);
    setSelectedWireId(null);
  };

  // Tarik Alamat I/O PLC Proyek Otomatis ke Sheet Baru!
  const handleGenerateFromProjectIo = () => {
    if (!project) return;
    let entries: PlcAddressEntry[] = [];
    if (project.plcAddressesJson) {
      try {
        const parsed = JSON.parse(project.plcAddressesJson);
        if (Array.isArray(parsed)) entries = parsed;
      } catch {
        entries = [];
      }
    }
    if (entries.length === 0) {
      showToast("Belum ada daftar Alamat I/O tersimpan di tab Alamat I/O proyek ini.");
      return;
    }
    const generated = buildSheetsFromPlcAddresses(entries);
    const startNo = doc.sheets.length + 1;
    const numbered = generated.map((s, idx) => ({
      ...s,
      sheetNo: String(startNo + idx),
    }));
    applyDocChange((prev) => ({
      ...prev,
      activeSheetId: numbered[0].id,
      sheets: [...prev.sheets, ...numbered],
    }));
    showToast(`${numbered.length} sheet wiring PLC I/O dibuat otomatis dari Alamat I/O proyek!`);
  };

  const handleStraightenSheetWires = () => {
    updateActiveSheet((s) => {
      // 1. Sesuaikan tinggi modul PLC Input/Output agar pitch pin seragam 32px
      let nodes = s.nodes.map((n) => {
        if (
          (n.symbolId === "plc-in-16" || n.symbolId === "plc-out-16") &&
          n.pins &&
          n.pins.length > 0
        ) {
          return { ...n, height: Math.max(240, 76 + n.pins.length * PLC_PIN_PITCH) };
        }
        return n;
      });
      const maxPlcH = nodes
        .filter((n) => n.symbolId === "plc-in-16" || n.symbolId === "plc-out-16")
        .reduce((acc, n) => Math.max(acc, n.height), 0);
      if (maxPlcH > 0) {
        nodes = nodes.map((n) =>
          n.symbolId === "bus-dc-pair" ? { ...n, height: Math.max(n.height, maxPlcH) } : n
        );
      }

      // 2. Luruskan komponen 2-pin yang terhubung langsung ke pin PLC / busbar
      const plcIds = new Set(
        nodes
          .filter((n) => n.symbolId === "plc-in-16" || n.symbolId === "plc-out-16")
          .map((n) => n.id)
      );
      const yTargets = new Map<string, number>();
      for (const w of s.wires) {
        if (w.toNodeId && plcIds.has(w.toNodeId) && w.fromNodeId && !plcIds.has(w.fromNodeId)) {
          const plc = nodes.find((n) => n.id === w.toNodeId);
          const t = plc && getNodeTerminals(plc).find((pt) => pt.id === w.toTerminalId);
          if (t) yTargets.set(w.fromNodeId, t.y);
        } else if (w.fromNodeId && plcIds.has(w.fromNodeId) && w.toNodeId && !plcIds.has(w.toNodeId)) {
          const plc = nodes.find((n) => n.id === w.fromNodeId);
          const t = plc && getNodeTerminals(plc).find((pt) => pt.id === w.fromTerminalId);
          if (t) yTargets.set(w.toNodeId, t.y);
        }
      }

      nodes = nodes.map((n) => {
        const ty = yTargets.get(n.id);
        if (ty === undefined || n.rotation !== 0) return n;
        return { ...n, y: ty - Math.round(n.height / 2) };
      });

      const wires = s.wires.map((w) => {
        if (w.fromPoint && w.toNodeId && yTargets.has(w.toNodeId)) {
          return { ...w, fromPoint: { ...w.fromPoint, y: yTargets.get(w.toNodeId)! } };
        }
        if (w.toPoint && w.fromNodeId && yTargets.has(w.fromNodeId)) {
          return { ...w, toPoint: { ...w.toPoint, y: yTargets.get(w.fromNodeId)! } };
        }
        return w;
      });

      return { ...s, nodes, wires };
    });
    showToast("Kabel & tinggi modul PLC dirapikan menjadi garis lurus!");
  };

  const selectedNodes = useMemo(
    () => activeSheet.nodes.filter((n) => selectedNodeIds.includes(n.id)),
    [activeSheet.nodes, selectedNodeIds]
  );
  const selectedWire = useMemo(
    () => activeSheet.wires.find((w) => w.id === selectedWireId) ?? null,
    [activeSheet.wires, selectedWireId]
  );

  return (
    <div
      ref={editorRootRef}
      className={
        isFullscreen
          ? "fixed inset-0 z-50 flex flex-col h-screen w-screen bg-slate-50 overflow-hidden"
          : "flex flex-col h-[calc(100vh-4rem)] min-h-[620px] bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
      }
    >
      {/* BAR ATAS UTAMA */}
      <header className="px-3.5 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToLibrary}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Daftar</span>
          </button>

          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              scheduleAutoSave();
            }}
            className="font-extrabold text-sm text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-lg px-2 py-1 focus:outline-none min-w-[180px] max-w-[300px]"
          />

          {project && (
            <span className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold">
              <FolderKanban className="w-3 h-3" />
              <span>{project.kode || project.nama}</span>
            </span>
          )}

          <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
            {saveState === "saving" && (
              <>
                <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                <span>Menyimpan...</span>
              </>
            )}
            {saveState === "saved" && (
              <>
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span className="text-emerald-700">Tersimpan</span>
              </>
            )}
            {saveState === "dirty" && <span>Perubahan belum disimpan...</span>}
            {saveState === "error" && <span className="text-red-600">Gagal simpan!</span>}
          </span>
        </div>

        {/* Toolbar Produktivitas */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={past.length === 0}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-5 w-px bg-slate-200 mx-0.5" />

          <button
            type="button"
            onClick={handleCopySelection}
            disabled={selectedNodeIds.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
            title="Salin komponen & kabel (bisa ditempel ke proyek lain)"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Salin</span>
          </button>
          <button
            type="button"
            onClick={handlePasteSelection}
            disabled={!hasClipboard}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
            title="Tempel rangkaian yang disalin (Ctrl+V)"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tempel</span>
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-xs font-bold text-indigo-700 cursor-pointer"
            title="Ambil halaman (sheet) dari diagram wiring proyek lain"
          >
            <CopyPlus className="w-3.5 h-3.5" />
            <span>Ambil dari Proyek Lain</span>
          </button>

          {project && (
            <button
              type="button"
              onClick={handleGenerateFromProjectIo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100 text-xs font-bold text-emerald-800 cursor-pointer"
              title="Buat sheet PLC Input & Output otomatis dari Alamat I/O Proyek ini"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Tarik Alamat I/O</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFindReplaceOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            title="Ganti nama label massal di sheet aktif"
          >
            <Replace className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Ganti Label</span>
          </button>

          <button
            type="button"
            onClick={handleStraightenSheetWires}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            title="Sesuaikan tinggi PLC dan luruskan kabel input/output yang bengkok"
          >
            <MoveHorizontal className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Luruskan Kabel</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSheetGuide((v) => !v)}
            className={`p-1.5 rounded-lg border cursor-pointer ${
              showSheetGuide
                ? "bg-blue-50 border-blue-200 text-blue-700"
                : "border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
            title="Tampilkan / Sembunyikan Batas Kertas PDF A3"
          >
            <Eye className="w-4 h-4" />
          </button>

          <input
            ref={jsonUploadRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              f.text()
                .then((txt) => {
                  const imported = importWiringJson(txt);
                  applyDocChange(() => imported);
                  showToast("File JSON diagram berhasil dimuat!");
                })
                .catch((err) => alert(err instanceof Error ? err.message : "JSON tidak valid"))
                .finally(() => {
                  if (jsonUploadRef.current) jsonUploadRef.current.value = "";
                });
            }}
          />
          <button
            type="button"
            onClick={() => jsonUploadRef.current?.click()}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
            title="Impor file backup JSON wiring (.wiring.json)"
          >
            <Upload className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void saveToServer()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Keluar dari Mode Full Screen" : "Tampilan Full Screen (Area Kerja Penuh)"}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
              isFullscreen
                ? "bg-slate-800 border-slate-800 text-white hover:bg-slate-900"
                : "bg-white border-slate-300 text-slate-800 hover:bg-slate-50"
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Keluar Full Screen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full Screen</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Preview &amp; Export PDF</span>
          </button>
        </div>
      </header>

      {/* POPOVER FIND & REPLACE MASSAL */}
      {findReplaceOpen && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center gap-2 text-xs shrink-0">
          <span className="font-bold text-amber-900">Ganti Label Massal (Sheet ini):</span>
          <input
            type="text"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Cari teks (mis. P24V1 atau SV-)"
            className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs w-48"
          />
          <span>→</span>
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Ganti menjadi (mis. P24V2)"
            className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs w-48"
          />
          <button
            type="button"
            onClick={() => {
              if (!findText) return;
              const res = batchReplaceLabels(
                activeSheet.nodes,
                activeSheet.wires,
                findText,
                replaceText
              );
              if (res.matchCount === 0) {
                showToast(`Tidak ada label berisi "${findText}" di sheet ini.`);
                return;
              }
              updateActiveSheet((s) => ({
                ...s,
                nodes: res.nodes,
                wires: res.wires,
              }));
              showToast(`${res.matchCount} label berhasil diganti.`);
              setFindReplaceOpen(false);
            }}
            className="px-3 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer"
          >
            Terapkan ke Sheet Ini
          </button>
          <button
            type="button"
            onClick={() => setFindReplaceOpen(false)}
            className="px-2 py-1 text-amber-800 hover:underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* TAB HALAMAN / MULTI-SHEET */}
      <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
        {doc.sheets.map((s) => {
          const isAct = s.id === activeSheet.id;
          return (
            <div
              key={s.id}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border transition shrink-0 ${
                isAct
                  ? "bg-white border-blue-400 text-blue-700 shadow-2xs"
                  : "bg-slate-200/70 border-transparent text-slate-600 hover:bg-white"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  applyDocChange((prev) => ({ ...prev, activeSheetId: s.id }), false);
                  setSelectedNodeIds([]);
                  setSelectedWireId(null);
                }}
                className="cursor-pointer truncate max-w-[200px]"
              >
                Sheet {s.sheetNo}: {s.title}
              </button>
              {doc.sheets.length > 1 && isAct && (
                <button
                  type="button"
                  onClick={() => handleDeleteSheet(s.id)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                  title="Hapus sheet ini"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={handleAddSheet}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah Sheet</span>
        </button>

        <button
          type="button"
          onClick={handleDuplicateActiveSheet}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer shrink-0"
          title="Duplikat isi sheet yang sedang terbuka ke halaman baru"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>Duplikat Sheet</span>
        </button>
      </div>

      {/* AREA KERJA UTAMA: PALET KIRI + KANVAS + INSPEKTOR KANAN */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <WiringPalette
          collapsed={paletteCollapsed}
          onToggleCollapse={() => setPaletteCollapsed((v) => !v)}
          onAddSymbol={(sym) => {
            const cx = Math.max(80, Math.round((420 - activeSheet.viewport.panX) / activeSheet.viewport.zoom));
            const cy = Math.max(60, Math.round((240 - activeSheet.viewport.panY) / activeSheet.viewport.zoom));
            placeSymbolAt(sym, cx, cy);
          }}
          onAddBlock={(blk) => {
            const cx = Math.max(80, Math.round((300 - activeSheet.viewport.panX) / activeSheet.viewport.zoom));
            const cy = Math.max(60, Math.round((160 - activeSheet.viewport.panY) / activeSheet.viewport.zoom));
            placeBlockAt(blk, cx, cy);
          }}
        />

        <WiringCanvas
          sheet={activeSheet}
          monochrome={monochromeCad}
          showSheetGuide={showSheetGuide}
          selectedNodeIds={selectedNodeIds}
          selectedWireId={selectedWireId}
          onSelectNodes={setSelectedNodeIds}
          onSelectWire={setSelectedWireId}
          onMoveNodes={(updates, commit) => {
            const map = new Map(updates.map((u) => [u.id, u]));
            updateActiveSheet(
              (s) => ({
                ...s,
                nodes: s.nodes.map((n) => {
                  const u = map.get(n.id);
                  return u ? { ...n, x: u.x, y: u.y } : n;
                }),
              }),
              commit
            );
          }}
          onResizeNode={(nodeId, width, height, commit) => {
            updateActiveSheet(
              (s) => ({
                ...s,
                nodes: s.nodes.map((n) =>
                  n.id === nodeId ? { ...n, width, height } : n
                ),
              }),
              commit
            );
          }}
          onCreateCustomNode={(newNode) => {
            updateActiveSheet((s) => ({
              ...s,
              nodes: [...s.nodes, newNode],
            }));
            setSelectedNodeIds([newNode.id]);
            setSelectedWireId(null);
          }}
          onUpdateNodeInline={(nodeId, patch) => {
            updateActiveSheet((s) => ({
              ...s,
              nodes: s.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
            }));
          }}
          onAddWire={(wire) => {
            updateActiveSheet((s) => ({ ...s, wires: [...s.wires, wire] }));
            setSelectedWireId(wire.id);
            setSelectedNodeIds([]);
          }}
          onUpdateWireInline={(wireId, patch) => {
            updateActiveSheet((s) => ({
              ...s,
              wires: s.wires.map((w) => (w.id === wireId ? { ...w, ...patch } : w)),
            }));
          }}
          onDropSymbolAt={(symbolId, x, y) => {
            const sym = SYMBOL_MAP[symbolId];
            if (sym) placeSymbolAt(sym, x, y);
          }}
          onDropBlockAt={(blockId, x, y) => {
            const blk = WIRING_CIRCUIT_BLOCKS.find((b) => b.id === blockId);
            if (blk) placeBlockAt(blk, x, y);
          }}
          onViewportChange={(vp: WiringViewport) => {
            applyDocChange(
              (prev) => ({
                ...prev,
                sheets: prev.sheets.map((s) =>
                  s.id === activeSheet.id ? { ...s, viewport: vp } : s
                ),
              }),
              false
            );
          }}
        />

        <WiringPropertyPanel
          sheet={activeSheet}
          titleBlock={doc.titleBlock}
          selectedNodes={selectedNodes}
          selectedWire={selectedWire}
          collapsed={propertyCollapsed}
          onToggleCollapse={() => setPropertyCollapsed((v) => !v)}
          onUpdateNode={(nodeId, patch) =>
            updateActiveSheet((s) => ({
              ...s,
              nodes: s.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
            }))
          }
          onRotateNode={handleRotateNode}
          onDuplicateNodesIncrement={handleDuplicateNodesIncrement}
          onDeleteSelected={handleDeleteSelected}
          onCopySelection={handleCopySelection}
          onAlignNodes={handleAlignNodes}
          onUpdateWire={(wireId, patch) =>
            updateActiveSheet((s) => ({
              ...s,
              wires: s.wires.map((w) => (w.id === wireId ? { ...w, ...patch } : w)),
            }))
          }
          onUpdateSheetMeta={(patch) =>
            updateActiveSheet((s) => ({ ...s, ...patch }))
          }
          onUpdateTitleBlock={(patch: Partial<WiringTitleBlock>) =>
            applyDocChange((prev) => ({
              ...prev,
              titleBlock: { ...prev.titleBlock, ...patch },
            }))
          }
        />

        {toast && (
          <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-xl pointer-events-none">
            {toast}
          </div>
        )}
      </div>

      {/* Modal Salin Sheet dari Proyek Lain */}
      <WiringImportFromProjectModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        currentDiagramId={diagramId}
        onImportAsNewSheet={(importedSheet) => {
          const nextNo = String(doc.sheets.length + 1);
          const ready: WiringSheet = {
            ...importedSheet,
            sheetNo: nextNo,
          };
          applyDocChange((prev) => ({
            ...prev,
            activeSheetId: ready.id,
            sheets: [...prev.sheets, ready],
          }));
          showToast(`Sheet "${importedSheet.title}" berhasil disalin menjadi Sheet ${nextNo}.`);
        }}
        onMergeIntoCurrentSheet={(nodes, wires) => {
          updateActiveSheet((s) => ({
            ...s,
            nodes: [...s.nodes, ...nodes],
            wires: [...s.wires, ...wires],
          }));
          setSelectedNodeIds(nodes.map((n) => n.id));
          showToast(`${nodes.length} simbol digabungkan ke sheet aktif.`);
        }}
      />

      {/* Modal Preview & Export PDF Vektor Standar Twintech */}
      <WiringExportPdfModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        doc={doc}
        diagramName={name}
        projectId={project?.id}
        onUpdateTitleBlock={(patch) =>
          applyDocChange((prev) => ({
            ...prev,
            titleBlock: { ...prev.titleBlock, ...patch },
          }))
        }
        onSavedToProject={() => {
          showToast("PDF berhasil dilampirkan ke dokumen Diagram Wiring Proyek!");
        }}
      />
    </div>
  );
}
