"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { PanelRealistic3DViewportProps } from "./PanelSolidWorks3DCanvas";

export type { PanelRealistic3DViewportProps };

const LazyPanelSolidWorks3DCanvas = dynamic(
  () =>
    import("./PanelSolidWorks3DCanvas").then(
      (mod) => mod.PanelSolidWorks3DCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 h-full min-h-[420px] flex flex-col items-center justify-center gap-2.5 bg-slate-900 text-slate-300">
        <Loader2 className="w-7 h-7 text-sky-400 animate-spin" />
        <p className="text-xs font-bold tracking-wide">
          Memuat Engine CAD 3D SolidWorks WebGL...
        </p>
      </div>
    ),
  }
);

export function PanelRealistic3DViewport(props: PanelRealistic3DViewportProps) {
  return <LazyPanelSolidWorks3DCanvas {...props} />;
}
