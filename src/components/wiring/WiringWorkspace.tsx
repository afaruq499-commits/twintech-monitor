"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { WiringDocumentData } from "@/lib/wiring-types";
import { WiringEditor } from "./WiringEditor";
import {
  WiringLibraryView,
  type WiringLibraryItem,
  type WiringLibraryProjectOption,
} from "./WiringLibraryView";

interface WiringWorkspaceProps {
  initialDiagramId?: string;
  initialProjectId?: string;
}

interface LoadedDiagramDetail {
  id: string;
  nama: string;
  data: WiringDocumentData;
  project: {
    id: string;
    kode: string | null;
    nama: string;
    client: string;
    pic: string | null;
    plcAddressesJson?: string | null;
  } | null;
}

export function WiringWorkspace({
  initialDiagramId = "",
  initialProjectId = "",
}: WiringWorkspaceProps) {
  const [diagrams, setDiagrams] = useState<WiringLibraryItem[]>([]);
  const [projects, setProjects] = useState<WiringLibraryProjectOption[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [activeId, setActiveId] = useState<string>(initialDiagramId);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detail, setDetail] = useState<LoadedDiagramDetail | null>(null);

  const fetchList = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/wiring/diagrams", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setDiagrams(json.diagrams || []);
        setProjects(json.projects || []);
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  const openDiagram = useCallback(async (id: string) => {
    setActiveId(id);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/wiring/diagrams/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success && json.diagram) {
        setDetail({
          id: json.diagram.id,
          nama: json.diagram.nama,
          data: json.diagram.data,
          project: json.diagram.project || null,
        });
      } else {
        alert(json.error || "Diagram wiring tidak dapat dibuka.");
        setActiveId("");
        setDetail(null);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (initialDiagramId) {
      void openDiagram(initialDiagramId);
    }
  }, [initialDiagramId, openDiagram]);

  if (activeId && loadingDetail) {
    return (
      <div className="min-h-[400px] flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        <span>Membuka kanvas Diagram Wiring...</span>
      </div>
    );
  }

  if (activeId && detail) {
    return (
      <WiringEditor
        key={detail.id}
        diagramId={detail.id}
        initialName={detail.nama}
        initialDoc={detail.data}
        initialProject={detail.project}
        onBackToLibrary={() => {
          setActiveId("");
          setDetail(null);
          void fetchList();
        }}
      />
    );
  }

  return (
    <WiringLibraryView
      diagrams={diagrams}
      projects={projects}
      loading={loadingList}
      initialProjectId={initialProjectId}
      onOpenDiagram={(id) => void openDiagram(id)}
      onCreatedDiagram={(id) => void openDiagram(id)}
      onRefresh={() => void fetchList()}
    />
  );
}
