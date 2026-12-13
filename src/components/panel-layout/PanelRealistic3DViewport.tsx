"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  ChevronRight,
  Compass,
  DoorOpen,
  Eye,
  Hand,
  Info,
  Layers,
  MousePointer2,
  Rotate3d,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  moveSelectedPanelItems,
  resolveFanCutoutPosition,
  toggleSelectionId,
  type OuterPanelLayoutData,
  type PanelLayoutData,
  type PanelLayoutItem,
  type PanelViewMode,
} from "@/lib/panel-layout-template";
import { calculateSmartMagneticSnap } from "@/lib/panel-magnetic-guide";
import {
  CAMERA_3D_PRESETS,
  getComponentExtrusionHeightMm,
  projectScreenDeltaToPanelPlane,
  type Camera3DState,
} from "@/lib/panel-3d-math";
import { detectSelectorSwitchInfo } from "@/lib/part-visual-classifier";

export interface PanelRealistic3DViewportProps {
  activePanelMode: PanelViewMode;
  mainLayout: PanelLayoutData;
  hmiLayout: PanelLayoutData;
  opMountingLayout: PanelLayoutData;
  outerPanel: OuterPanelLayoutData;
  selectedItemIds: string[];
  smartSnapEnabled: boolean;
  showLeftSidebar: boolean;
  eligiblePRCount: number;
  onShowLeftSidebar: () => void;
  onSelectIds: (ids: string[]) => void;
  onUpdateActiveItems: (
    updater: (prevItems: PanelLayoutItem[]) => PanelLayoutItem[]
  ) => void;
}

type Tool3DMode = "SMART" | "ORBIT" | "PAN";

function PanelItemFrontSvg3D({
  item,
  isSelected,
}: {
  item: PanelLayoutItem;
  isSelected: boolean;
}) {
  const w = Math.max(8, item.widthMm);
  const h = Math.max(8, item.heightMm);

  if (item.type === "DIN_RAIL") {
    const isVert = h > w;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <defs>
          <linearGradient id={`rail3d-${item.id}`} x1="0" y1="0" x2={isVert ? "1" : "0"} y2={isVert ? "0" : "1"}>
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="30%" stopColor="#cbd5e1" />
            <stop offset="70%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width={w} height={h} fill={`url(#rail3d-${item.id})`} stroke="#475569" strokeWidth="0.8" />
        {isVert ? (
          <>
            <line x1="6" y1="0" x2="6" y2={h} stroke="#64748b" strokeWidth="1" />
            <line x1={w - 6} y1="0" x2={w - 6} y2={h} stroke="#64748b" strokeWidth="1" />
            {Array.from({ length: Math.max(1, Math.floor(h / 28)) }).map((_, idx) => (
              <rect key={idx} x={w / 2 - 4} y={8 + idx * 28} width="8" height="14" rx="4" fill="#475569" />
            ))}
          </>
        ) : (
          <>
            <line x1="0" y1="6" x2={w} y2="6" stroke="#64748b" strokeWidth="1" />
            <line x1="0" y1={h - 6} x2={w} y2={h - 6} stroke="#64748b" strokeWidth="1" />
            {Array.from({ length: Math.max(1, Math.floor(w / 28)) }).map((_, idx) => (
              <rect key={idx} x={8 + idx * 28} y={h / 2 - 4} width="14" height="8" rx="4" fill="#475569" />
            ))}
          </>
        )}
      </svg>
    );
  }

  if (item.type === "DUCT_HORIZONTAL" || item.type === "DUCT_VERTICAL") {
    const isH = item.type === "DUCT_HORIZONTAL";
    const stepCount = Math.max(2, Math.floor((isH ? w : h) / 14));
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="0" y="0" width={w} height={h} fill="#475569" stroke="#1e293b" strokeWidth="1" rx="2" />
        {Array.from({ length: stepCount }).map((_, idx) =>
          isH ? (
            <rect key={idx} x={4 + idx * 14} y="3" width="4.5" height={Math.max(4, h - 6)} rx="1.8" fill="#1e293b" opacity="0.8" />
          ) : (
            <rect key={idx} x="3" y={4 + idx * 14} width={Math.max(4, w - 6)} height="4.5" rx="1.8" fill="#1e293b" opacity="0.8" />
          )
        )}
        <rect
          x={isH ? 2 : w * 0.2}
          y={isH ? h * 0.2 : 2}
          width={isH ? Math.max(4, w - 4) : w * 0.6}
          height={isH ? h * 0.6 : Math.max(4, h - 4)}
          fill="#64748b"
          opacity="0.75"
          rx="1.5"
        />
        {isH && w > 55 && (
          <text x={w / 2} y={h / 2 + 3} textAnchor="middle" fontSize="8" fontWeight="bold" fill="#e2e8f0">
            {item.tagLabel || "DUCT"}
          </text>
        )}
      </svg>
    );
  }

  if (item.category === "FAN") {
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) * 0.43;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="0" y="0" width={w} height={h} rx="5" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r={r} fill="#020617" stroke="#64748b" strokeWidth="1.5" />
        {[0, 51, 102, 153, 204, 255, 306].map((deg) => (
          <path
            key={deg}
            d={`M ${cx} ${cy} Q ${cx + r * 0.45} ${cy - r * 0.55} ${cx + r * 0.85} ${cy - r * 0.22} Q ${cx + r * 0.6} ${cy + r * 0.15} ${cx} ${cy} Z`}
            fill="#475569"
            stroke="#64748b"
            strokeWidth="0.6"
            transform={`rotate(${deg} ${cx} ${cy})`}
          />
        ))}
        <circle cx={cx} cy={cy} r={r * 0.28} fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
        {[
          [8, 8],
          [w - 8, 8],
          [8, h - 8],
          [w - 8, h - 8],
        ].map(([bx, by], i) => (
          <circle key={i} cx={bx} cy={by} r="2.8" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
        ))}
      </svg>
    );
  }

  if (item.category === "HMI") {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="0" y="0" width={w} height={h} rx="5" fill="#0f172a" stroke={isSelected ? "#38bdf8" : "#475569"} strokeWidth="2" />
        <text x="8" y="9" fontSize="5.5" fill="#94a3b8" fontWeight="bold">MITSUBISHI GOT</text>
        <circle cx={w - 8} cy="7" r="1.8" fill="#22c55e" />
        <rect x="6" y="13" width={w - 12} height={h - 19} rx="2" fill="#082f49" stroke="#1e293b" strokeWidth="1" />
        <rect x="7" y="14" width={w - 14} height="11" rx="1" fill="#1d4ed8" />
        <text x="11" y="21.5" fontSize="5.5" fill="#eff6ff" fontWeight="bold">TWINTECH SPM AUTO</text>
        <rect x={Math.max(14, w - 44)} y="16" width="32" height="7" rx="2" fill="#16a34a" />
        <text x={Math.max(14, w - 28)} y="21" textAnchor="middle" fontSize="4.5" fill="#ffffff" fontWeight="bold">AUTO OK</text>
        <rect x="12" y="31" width={Math.max(20, (w - 30) * 0.55)} height={Math.max(16, h - 58)} rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
        <text x="18" y="42" fontSize="6" fill="#38bdf8" fontWeight="bold">SERVO: READY</text>
        <text x="18" y="51" fontSize="5.5" fill="#4ade80" fontWeight="bold">CYCLE: 00482</text>
        <polygon points={`6,13 ${w * 0.48},13 6,${h * 0.58}`} fill="#ffffff" opacity="0.09" />
      </svg>
    );
  }

  if (item.category === "EMERGENCY_STOP") {
    const cx = w / 2;
    const cy = h / 2;
    const rOuter = Math.min(w, h) / 2 - 1;
    const rCap = Math.max(8, rOuter - 9);
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <circle cx={cx} cy={cy} r={rOuter} fill="#facc15" stroke="#a16207" strokeWidth="1.8" />
        <text x={cx} y={cy - 16} textAnchor="middle" fontSize="5" fontWeight="900" fill="#713f12">EMERGENCY</text>
        <text x={cx} y={cy + 20} textAnchor="middle" fontSize="5" fontWeight="900" fill="#713f12">STOP</text>
        <circle cx={cx} cy={cy} r={rCap} fill="#991b1b" />
        <circle cx={cx} cy={cy - 1} r={rCap - 2} fill="#dc2626" stroke="#fca5a5" strokeWidth="0.6" />
        <circle cx={cx} cy={cy - 1} r="5" fill="none" stroke="#ffffff" strokeWidth="1.2" strokeDasharray="4 2" />
      </svg>
    );
  }

  if (item.category === "SELECTOR_SWITCH") {
    const selInfo = detectSelectorSwitchInfo({
      partType: item.partType,
      partName: item.name,
      spesifikasi: item.specificModel,
    });
    const variant = selInfo?.variant ?? "2_POSISI";
    const cy = h > 40 ? Math.round(h - 18) : h / 2;
    const angle = variant === "1_POSISI" ? 38 : variant === "3_POSISI" ? 0 : -28;
    const isKey = Boolean(selInfo?.isKeySwitch) || Boolean(item.specificModel?.includes("KEY"));
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="3" y="2" width={w - 6} height="14" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
        <text x={w / 2} y="11" textAnchor="middle" fontSize="5.5" fontWeight="bold" fill="#ffffff">
          {item.tagLabel || (variant === "1_POSISI" ? "ON/OFF" : variant === "3_POSISI" ? "1-O-2" : "MAN/AUTO")}
        </text>
        <circle cx={w / 2} cy={cy} r="15" fill="#cbd5e1" stroke="#475569" strokeWidth="1.8" />
        <circle cx={w / 2} cy={cy} r="11" fill={isKey ? "#eab308" : "#1e293b"} />
        <g transform={`rotate(${angle} ${w / 2} ${cy})`}>
          <rect x={w / 2 - 3.5} y={cy - 10} width="7" height="20" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="0.8" />
          <line x1={w / 2} y1={cy - 8} x2={w / 2} y2={cy - 1} stroke="#ffffff" strokeWidth="1.5" />
        </g>
      </svg>
    );
  }

  if (item.category === "PUSH_BUTTON" || item.category === "PILOT_LAMP" || item.category === "BUZZER") {
    const cy = h > 40 ? Math.round(h - 18) : h / 2;
    const lower = `${item.name} ${item.tagLabel ?? ""} ${item.specificModel ?? ""}`.toLowerCase();
    const fill =
      item.category === "BUZZER"
        ? "#0f172a"
        : /red|merah|stop|alarm|fault/.test(lower)
          ? "#ef4444"
          : /yellow|kuning|standby|jog/.test(lower)
            ? "#eab308"
            : /blue|biru|reset/.test(lower)
              ? "#2563eb"
              : /white|putih|origin|power/.test(lower)
                ? "#f8fafc"
                : "#22c55e";
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="3" y="2" width={w - 6} height="14" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
        <text x={w / 2} y="11" textAnchor="middle" fontSize="5.5" fontWeight="bold" fill="#ffffff">
          {item.tagLabel || (item.category === "BUZZER" ? "BUZZER" : "PB")}
        </text>
        <circle cx={w / 2} cy={cy} r="15" fill="#cbd5e1" stroke="#475569" strokeWidth="1.8" />
        <circle cx={w / 2} cy={cy} r="11" fill={fill} stroke="#0f172a" strokeWidth="1" />
        <ellipse cx={w / 2 - 2.5} cy={cy - 3} rx="3.5" ry="1.8" fill="#ffffff" opacity="0.45" />
      </svg>
    );
  }

  if (item.category === "MCB") {
    const poles = w >= 66 ? 4 : w >= 50 ? 3 : w >= 32 ? 2 : 1;
    const poleW = w / poles;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="0" y="0" width={w} height={h} rx="2" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
        {Array.from({ length: poles }).map((_, idx) => {
          const px = idx * poleW;
          return (
            <g key={idx}>
              {idx > 0 && <line x1={px} y1="0" x2={px} y2={h} stroke="#cbd5e1" strokeWidth="0.8" />}
              <circle cx={px + poleW / 2} cy="6" r="2.3" fill="#64748b" />
              <rect x={px + poleW / 2 - 4} y="24" width="8" height="17" rx="1.5" fill="#0f172a" />
              <rect x={px + poleW / 2 - 3} y="25" width="6" height="7" rx="1" fill="#ea580c" />
              <rect x={px + poleW / 2 - 3} y="44" width="6" height="4" rx="0.5" fill="#16a34a" />
              <circle cx={px + poleW / 2} cy={h - 6} r="2.3" fill="#64748b" />
            </g>
          );
        })}
        {poles > 1 && <rect x="5" y="27" width={w - 10} height="4.5" rx="1" fill="#c2410c" />}
        <text x={w / 2} y="62" textAnchor="middle" fontSize="6.8" fontWeight="bold" fill="#0f172a">
          {item.tagLabel || `MCB ${poles}P`}
        </text>
      </svg>
    );
  }

  if (item.category === "POWER_SUPPLY") {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="0" y="0" width={w} height={h} rx="3" fill="#1e293b" stroke="#0f172a" strokeWidth="1.4" />
        <rect x="2" y="2" width={w - 4} height="14" rx="1" fill="#334155" />
        <text x={w / 2} y="12" textAnchor="middle" fontSize="6" fill="#38bdf8" fontWeight="bold">-V +V</text>
        <circle cx={Math.max(8, w * 0.25)} cy="25" r="2.5" fill="#22c55e" />
        <text x={w * 0.58} y="27" textAnchor="middle" fontSize="5.5" fill="#4ade80" fontWeight="bold">DC OK</text>
        <text x={w / 2} y="47" textAnchor="middle" fontSize="7.5" fill="#ffffff" fontWeight="extrabold">{item.tagLabel || "24VDC"}</text>
        <rect x="4" y={h / 2} width={w - 8} height="16" rx="1" fill="#020617" />
        <rect x="2" y={h - 16} width={w - 4} height="14" rx="1" fill="#334155" />
        <text x={w / 2} y={h - 6.5} textAnchor="middle" fontSize="6" fill="#f8fafc" fontWeight="bold">L N PE</text>
      </svg>
    );
  }

  if (item.category === "RELAY") {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="0" y="0" width={w} height={h} rx="2" fill="#0f172a" stroke="#334155" strokeWidth="1" />
        <rect x="2" y="7" width={Math.max(8, w - 4)} height={Math.max(16, h - 21)} rx="2" fill="#0284c7" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="1" />
        <rect x={w / 2 - 4} y="15" width="8" height="14" rx="1" fill="#d97706" />
        <circle cx={w / 2} cy={Math.min(h - 18, 36)} r="2.3" fill="#ef4444" />
        <rect x="1" y={h - 13} width={Math.max(10, w - 2)} height="11" rx="1" fill="#1e293b" />
        <text x={w / 2} y={h - 5} textAnchor="middle" fontSize="5.5" fontWeight="bold" fill="#ffffff">
          {item.tagLabel || "MY"}
        </text>
      </svg>
    );
  }

  if (item.category === "SAFETY_RELAY") {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="0" y="0" width={w} height={h} rx="2" fill="#facc15" stroke="#ca8a04" strokeWidth="1.2" />
        <rect x="2" y="2" width={w - 4} height="11" rx="1" fill="#713f12" />
        <circle cx="8" cy="21" r="2" fill="#22c55e" />
        <circle cx="16" cy="21" r="2" fill="#22c55e" />
        <text x={w / 2} y={h / 2 + 3} textAnchor="middle" fontSize="8" fontWeight="900" fill="#0f172a">
          {item.tagLabel || "G9SA"}
        </text>
        <rect x="2" y={h - 13} width={w - 4} height="11" rx="1" fill="#713f12" />
      </svg>
    );
  }

  if (item.category === "PLC") {
    const isServo = item.specificModel === "SERVO_DRIVE_E_DFAS";
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
        <rect x="0" y="0" width={w} height={h} rx="3" fill={isServo ? "#0f172a" : item.specificModel?.startsWith("PLC_") ? "#1e293b" : "#f8fafc"} stroke="#3b82f6" strokeWidth="1.2" />
        {isServo ? (
          <>
            <rect x="3" y="12" width={w - 6} height="11" rx="1" fill="#facc15" />
            <text x={w / 2} y="20" textAnchor="middle" fontSize="4.5" fontWeight="900" fill="#0f172a">MISUMI SERVO</text>
            <rect x="5" y="28" width={w - 10} height="15" rx="1" fill="#020617" />
            <text x={w / 2} y="38" textAnchor="middle" fontSize="7" fontFamily="monospace" fontWeight="bold" fill="#22c55e">r 000</text>
          </>
        ) : (
          <>
            <rect x="2" y="2" width={w - 4} height="12" rx="1" fill="#1e3a8a" />
            <circle cx="8" cy="20" r="2" fill="#22c55e" />
            <circle cx="15" cy="20" r="2" fill="#22c55e" />
            <circle cx="22" cy="20" r="2" fill="#ef4444" />
            <text x={w / 2} y={h / 2 + 2} textAnchor="middle" fontSize="7.5" fontWeight="900" fill={item.specificModel?.startsWith("PLC_") ? "#f8fafc" : "#0f172a"}>
              {item.tagLabel || "PLC"}
            </text>
            <rect x="2" y={h - 14} width={w - 4} height="12" rx="1" fill="#1e3a8a" />
          </>
        )}
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full block">
      <rect x="0" y="0" width={w} height={h} rx="2" fill={item.category === "HUB_SWITCH" || item.category === "CONTACTOR" ? "#1e293b" : "#f1f5f9"} stroke="#475569" strokeWidth="1.2" />
      <text
        x={w / 2}
        y={h / 2 + 2.5}
        textAnchor="middle"
        fontSize={Math.max(4.5, Math.min(8, w * 0.16))}
        fontWeight="extrabold"
        fill={item.category === "HUB_SWITCH" || item.category === "CONTACTOR" ? "#f8fafc" : "#0f172a"}
      >
        {item.tagLabel || item.partType || item.name}
      </text>
    </svg>
  );
}

function Extruded3DItem({
  item,
  isSelected,
  onMouseDown,
}: {
  item: PanelLayoutItem;
  isSelected: boolean;
  onMouseDown: (e: React.MouseEvent, item: PanelLayoutItem) => void;
}) {
  const ext = getComponentExtrusionHeightMm(item);
  const w = Math.max(4, item.widthMm);
  const h = Math.max(4, item.heightMm);
  const d = ext.zHeightMm;

  return (
    <div
      onMouseDown={(e) => onMouseDown(e, item)}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        left: item.xMm,
        top: item.yMm,
        width: w,
        height: h,
        transformStyle: "preserve-3d",
        transform: `translateZ(${ext.zBaseMm}px)`,
        cursor: "grab",
      }}
      className="group"
      title={`${item.name} (${w}×${h}×${d} mm)`}
    >
      {/* Bayangan kontak lembut di atas plat */}
      <div
        style={{
          position: "absolute",
          inset: -2,
          background: "rgba(2, 6, 23, 0.34)",
          filter: "blur(3px)",
          transform: "translateZ(0.4px)",
          pointerEvents: "none",
          borderRadius: ext.shape === "ROUND_DOOR" ? "50%" : "3px",
        }}
      />

      {/* Belakang (Contact Block / Bodi Belakang Pintu untuk tombol & HMI) */}
      {ext.rearDepthMm > 0 && (
        <div
          style={{
            position: "absolute",
            left: w * 0.18,
            top: h * 0.18,
            width: w * 0.64,
            height: h * 0.64,
            transformStyle: "preserve-3d",
            transform: `translateZ(-${ext.rearDepthMm}px)`,
            background: "#0f172a",
            border: "1px solid #334155",
            boxShadow: "inset 0 0 8px rgba(56,189,248,0.25)",
          }}
        />
      )}

      {/* 4 Dinding Ketebalan Samping 3D */}
      {/* Right Side Wall */}
      <div
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          width: d,
          height: h,
          transformOrigin: "right center",
          transform: "rotateY(-90deg)",
          background:
            item.category === "RELAY"
              ? "rgba(56, 189, 248, 0.36)"
              : ext.sideColor,
          border: "0.6px solid rgba(15, 23, 42, 0.45)",
          backgroundImage:
            ext.shape === "DUCT"
              ? "repeating-linear-gradient(180deg, rgba(15,23,42,0.5) 0px, rgba(15,23,42,0.5) 4px, transparent 4px, transparent 12px)"
              : undefined,
        }}
      />

      {/* Left Side Wall */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: d,
          height: h,
          transformOrigin: "left center",
          transform: "rotateY(90deg)",
          background:
            item.category === "RELAY"
              ? "rgba(56, 189, 248, 0.36)"
              : ext.sideColor,
          border: "0.6px solid rgba(15, 23, 42, 0.45)",
          backgroundImage:
            ext.shape === "DUCT"
              ? "repeating-linear-gradient(180deg, rgba(15,23,42,0.5) 0px, rgba(15,23,42,0.5) 4px, transparent 4px, transparent 12px)"
              : undefined,
        }}
      />

      {/* Top Wall */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: w,
          height: d,
          transformOrigin: "top center",
          transform: "rotateX(-90deg)",
          background: ext.topColor,
          border: "0.6px solid rgba(15, 23, 42, 0.4)",
        }}
      />

      {/* Bottom Wall */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          width: w,
          height: d,
          transformOrigin: "bottom center",
          transform: "rotateX(90deg)",
          background: ext.sideColor,
          border: "0.6px solid rgba(15, 23, 42, 0.4)",
        }}
      />

      {/* Wajah Depan Realistis (di posisi puncak ekstrusi +Z = d) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translateZ(${d}px)`,
          outline: isSelected ? "2.5px solid #38bdf8" : undefined,
          boxShadow: isSelected
            ? "0 0 0 4px rgba(56,189,248,0.28)"
            : undefined,
          borderRadius: ext.shape === "ROUND_DOOR" ? "6px" : "2px",
          overflow: "hidden",
        }}
      >
        <PanelItemFrontSvg3D item={item} isSelected={isSelected} />
      </div>
    </div>
  );
}

export function PanelRealistic3DViewport({
  activePanelMode,
  mainLayout,
  hmiLayout,
  opMountingLayout,
  outerPanel,
  selectedItemIds,
  smartSnapEnabled,
  showLeftSidebar,
  eligiblePRCount,
  onShowLeftSidebar,
  onSelectIds,
  onUpdateActiveItems,
}: PanelRealistic3DViewportProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [camera, setCamera] = useState<Camera3DState>({
    ...CAMERA_3D_PRESETS.ISO_RIGHT,
    panX: 0,
    panY: 0,
  });
  const [tool3D, setTool3D] = useState<Tool3DMode>("SMART");
  const [spacePressed, setSpacePressed] = useState(false);

  // Mode rakitan lengkap Box Enclosure + Plate Dalam + Pintu Depan
  const [fullCabinetView, setFullCabinetView] = useState<boolean>(
    activePanelMode === "OUTER"
  );
  const [doorOpenDeg, setDoorOpenDeg] = useState<number>(
    activePanelMode === "OUTER" ? 65 : 0
  );
  const [xrayDoor, setXrayDoor] = useState<boolean>(false);

  // Sinkron otomatis saat tab berpindah ke OUTER
  useEffect(() => {
    if (activePanelMode === "OUTER") {
      setFullCabinetView(true);
      setDoorOpenDeg((prev) => (prev < 15 ? 65 : prev));
    }
  }, [activePanelMode]);

  const activeLayout: PanelLayoutData =
    activePanelMode === "HMI"
      ? hmiLayout
      : activePanelMode === "OP_MOUNTING"
        ? opMountingLayout
        : mainLayout;

  const selectedSet = useMemo(() => new Set(selectedItemIds), [selectedItemIds]);

  const [dragCamera, setDragCamera] = useState<{
    kind: "ORBIT" | "PAN";
    startX: number;
    startY: number;
    initCamera: Camera3DState;
  } | null>(null);

  const [dragPart, setDragPart] = useState<{
    anchorId: string;
    dragIds: string[];
    startX: number;
    startY: number;
    initialPositions: Record<string, { xMm: number; yMm: number }>;
  } | null>(null);

  // Zoom Mouse Wheel langsung
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setCamera((c) => ({
        ...c,
        zoom: Math.max(0.25, Math.min(2.4, Number((c.zoom + delta).toFixed(2)))),
      }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Space bar for Pan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const startCameraInteraction = useCallback(
    (e: React.MouseEvent, forcedKind?: "ORBIT" | "PAN") => {
      e.preventDefault();
      const kind =
        forcedKind ||
        (e.button === 1 || e.shiftKey || spacePressed || tool3D === "PAN"
          ? "PAN"
          : "ORBIT");
      setDragCamera({
        kind,
        startX: e.clientX,
        startY: e.clientY,
        initCamera: camera,
      });
    },
    [camera, spacePressed, tool3D]
  );

  const handleMouseDownItem3D = (
    e: React.MouseEvent,
    item: PanelLayoutItem
  ) => {
    if (e.button === 1 || e.shiftKey || spacePressed || tool3D === "PAN") {
      startCameraInteraction(e, "PAN");
      return;
    }
    if (e.button === 2 || tool3D === "ORBIT") {
      startCameraInteraction(e, "ORBIT");
      return;
    }
    if (e.button !== 0) return;

    e.stopPropagation();

    if (e.ctrlKey || e.metaKey) {
      onSelectIds(toggleSelectionId(selectedItemIds, item.id, true));
      return;
    }

    const alreadyGroup =
      selectedItemIds.length > 1 && selectedItemIds.includes(item.id);
    const activeIds = alreadyGroup ? selectedItemIds : [item.id];
    if (!alreadyGroup) {
      onSelectIds([item.id]);
    }

    const initialPositions: Record<string, { xMm: number; yMm: number }> = {};
    for (const it of activeLayout.items) {
      if (activeIds.includes(it.id)) {
        initialPositions[it.id] = { xMm: it.xMm, yMm: it.yMm };
      }
    }

    setDragPart({
      anchorId: item.id,
      dragIds: activeIds,
      startX: e.clientX,
      startY: e.clientY,
      initialPositions,
    });
  };

  const handleMouseMoveViewport = (e: React.MouseEvent) => {
    if (dragCamera) {
      const dx = e.clientX - dragCamera.startX;
      const dy = e.clientY - dragCamera.startY;
      if (dragCamera.kind === "PAN") {
        setCamera({
          ...dragCamera.initCamera,
          panX: dragCamera.initCamera.panX + dx,
          panY: dragCamera.initCamera.panY + dy,
        });
      } else {
        setCamera({
          ...dragCamera.initCamera,
          yawDeg: dragCamera.initCamera.yawDeg + dx * 0.35,
          pitchDeg: Math.max(
            -82,
            Math.min(82, dragCamera.initCamera.pitchDeg - dy * 0.35)
          ),
        });
      }
      return;
    }

    if (dragPart) {
      const dxPx = e.clientX - dragPart.startX;
      const dyPx = e.clientY - dragPart.startY;
      const deltaMm = projectScreenDeltaToPanelPlane(dxPx, dyPx, camera);
      const anchorInit = dragPart.initialPositions[dragPart.anchorId];
      if (!anchorInit) return;

      let nextX = Math.round(anchorInit.xMm + deltaMm.dxMm);
      let nextY = Math.round(anchorInit.yMm + deltaMm.dyMm);

      const dragged = activeLayout.items.find(
        (it) => it.id === dragPart.anchorId
      );
      if (dragged) {
        const snapRes = calculateSmartMagneticSnap({
          rawX: nextX,
          rawY: nextY,
          draggedItem: dragged,
          allItems: activeLayout.items,
          dragIds: dragPart.dragIds,
          enclosure: activeLayout.enclosure,
          enabled: smartSnapEnabled,
        });
        nextX = snapRes.snappedX;
        nextY = snapRes.snappedY;
      }

      const dx = nextX - anchorInit.xMm;
      const dy = nextY - anchorInit.yMm;

      onUpdateActiveItems((prev) =>
        moveSelectedPanelItems(
          prev,
          dragPart.dragIds,
          dragPart.initialPositions,
          dx,
          dy,
          activeLayout.enclosure
        )
      );
    }
  };

  const handleMouseUpViewport = () => {
    setDragCamera(null);
    setDragPart(null);
  };

  // Dimensi kabinet / stage 3D
  const sceneWidth = fullCabinetView
    ? outerPanel.enclosure.widthMm
    : activeLayout.enclosure.widthMm;
  const sceneHeight = fullCabinetView
    ? outerPanel.enclosure.heightMm
    : activeLayout.enclosure.heightMm;
  const cabinetDepth = outerPanel.enclosure.depthMm || 265;
  const fanPos = resolveFanCutoutPosition(
    cabinetDepth,
    outerPanel.enclosure.heightMm,
    outerPanel.features.fanSizeMm || 120,
    outerPanel.features.fanY
  );

  const lotoDoorX = outerPanel.features.lotoX ?? 68;
  const lotoDoorY = outerPanel.features.lotoY ?? 95;
  const lockDoorX = outerPanel.features.lockDoorX ?? outerPanel.enclosure.widthMm - 45;
  const lockDoorY = outerPanel.features.lockDoorY ?? outerPanel.enclosure.heightMm / 2;

  return (
    <div
      ref={stageRef}
      onMouseDown={(e) => startCameraInteraction(e)}
      onMouseMove={handleMouseMoveViewport}
      onMouseUp={handleMouseUpViewport}
      onMouseLeave={handleMouseUpViewport}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative flex-1 h-full min-w-0 overflow-hidden select-none flex items-center justify-center ${
        dragCamera?.kind === "PAN" || tool3D === "PAN" || spacePressed
          ? "cursor-grab"
          : dragCamera?.kind === "ORBIT"
            ? "cursor-move"
            : "cursor-grab"
      }`}
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #1e293b 0%, #0f172a 55%, #020617 100%)",
        perspective: "1800px",
      }}
    >
      {/* Blueprint Floor Grid Pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }}
      />

      {/* TOP-LEFT HUD: Mode Drag / Orbit / Rack Assembly */}
      <div
        className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 pointer-events-auto"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {!showLeftSidebar && (
          <button
            type="button"
            onClick={onShowLeftSidebar}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md cursor-pointer border border-blue-400"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span>Daftar Part ({eligiblePRCount})</span>
          </button>
        )}

        <div className="bg-slate-900/90 border border-slate-700 p-1 rounded-xl flex items-center gap-1 shadow-lg backdrop-blur-xs">
          <button
            type="button"
            onClick={() => setTool3D("SMART")}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
              tool3D === "SMART"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:text-white"
            }`}
            title="Klik & drag komponen untuk menggeser part, drag background untuk memutar sudut 3D"
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Geser Part / Putar 3D</span>
          </button>
          <button
            type="button"
            onClick={() => setTool3D("ORBIT")}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
              tool3D === "ORBIT"
                ? "bg-indigo-600 text-white"
                : "text-slate-300 hover:text-white"
            }`}
            title="Putar kamera 3D bebas ke segala arah"
          >
            <Rotate3d className="w-3.5 h-3.5" />
            <span>Putar 3D</span>
          </button>
          <button
            type="button"
            onClick={() => setTool3D("PAN")}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
              tool3D === "PAN"
                ? "bg-emerald-600 text-white"
                : "text-slate-300 hover:text-white"
            }`}
            title="Geser posisi kamera X/Y (atau tahan Spasi / Klik Tengah)"
          >
            <Hand className="w-3.5 h-3.5" />
            <span>Geser Kamera</span>
          </button>
        </div>

        {/* Toggle Rakitan Cabinet Penuh 3D */}
        <button
          type="button"
          onClick={() => setFullCabinetView((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer shadow-lg ${
            fullCabinetView
              ? "bg-amber-500 text-slate-950 border-amber-300"
              : "bg-slate-900/90 text-slate-200 border-slate-700 hover:bg-slate-800"
          }`}
          title="Gabungkan Box Panel Luar + Mounting Plate Dalam + Pintu dalam tampilan 3D lengkap"
        >
          <Box className="w-3.5 h-3.5" />
          <span>{fullCabinetView ? "Rakitan Box Penuh: Aktif" : "Lihat Rakitan Box Penuh"}</span>
        </button>

        {fullCabinetView && (
          <div className="bg-slate-900/90 border border-slate-700 px-2.5 py-1 rounded-xl flex items-center gap-2 text-[11px] text-slate-200 shadow-lg backdrop-blur-xs">
            <DoorOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Pintu: {doorOpenDeg}°</span>
            <input
              type="range"
              min={0}
              max={105}
              value={doorOpenDeg}
              onChange={(e) => setDoorOpenDeg(Number(e.target.value))}
              className="w-20 accent-amber-400 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setXrayDoor((x) => !x)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer border ${
                xrayDoor
                  ? "bg-cyan-500/25 text-cyan-200 border-cyan-400"
                  : "bg-slate-800 text-slate-300 border-slate-600"
              }`}
              title="Buat pintu depan semi-transparan agar komponen dalam tetap terlihat"
            >
              <Eye className="w-3 h-3" />
              <span>X-Ray</span>
            </button>
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT HUD: Presets Sudut Kamera 3D + Zoom */}
      <div
        className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-slate-900/90 border border-slate-700 px-2.5 py-1.5 rounded-xl shadow-xl backdrop-blur-xs text-[11px] pointer-events-auto"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <Compass className="w-3.5 h-3.5 text-sky-400 mr-0.5" />
        {(
          [
            { key: "ISO_RIGHT", label: "Isometrik" },
            { key: "ISO_LEFT", label: "Iso Kiri" },
            { key: "FRONT", label: "Depan" },
            { key: "SIDE_RIGHT", label: "Samping" },
            { key: "TOP", label: "Atas" },
          ] as const
        ).map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() =>
              setCamera((c) => ({
                ...c,
                ...CAMERA_3D_PRESETS[p.key],
              }))
            }
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-blue-600 text-slate-200 hover:text-white font-bold transition cursor-pointer"
          >
            {p.label}
          </button>
        ))}

        <div className="h-4 w-px bg-slate-700 mx-0.5" />

        <button
          type="button"
          onClick={() =>
            setCamera((c) => ({
              ...c,
              zoom: Math.max(0.25, Number((c.zoom - 0.1).toFixed(2))),
            }))
          }
          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          title="Zoom Out 3D"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="font-mono font-bold text-slate-200 min-w-[40px] text-center">
          {Math.round(camera.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() =>
            setCamera((c) => ({
              ...c,
              zoom: Math.min(2.4, Number((c.zoom + 0.1).toFixed(2))),
            }))
          }
          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          title="Zoom In 3D"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() =>
            setCamera({
              ...CAMERA_3D_PRESETS.ISO_RIGHT,
              panX: 0,
              panY: 0,
            })
          }
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer"
          title="Reset posisi & sudut kamera 3D"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>

        <span className="hidden xl:inline-flex items-center gap-1 text-[10px] text-slate-400 pl-2 border-l border-slate-700">
          <Info className="w-3 h-3 text-sky-400" />
          Drag area kosong = Putar 3D • Drag part = Geser Posisi • Scroll = Zoom
        </span>
      </div>

      {/* 3D TRANSFORM WORLD STAGE */}
      <div
        style={{
          width: sceneWidth,
          height: sceneHeight,
          transformStyle: "preserve-3d",
          transform: `translate3d(${camera.panX}px, ${camera.panY}px, 0px) scale(${camera.zoom}) rotateX(${camera.pitchDeg}deg) rotateY(${camera.yawDeg}deg)`,
          transition: dragCamera ? "none" : "transform 60ms linear",
        }}
      >
        {fullCabinetView ? (
          /* =================== 1. FULL CABINET 3D ENCLOSURE ASSEMBLY =================== */
          <div
            style={{
              position: "relative",
              width: outerPanel.enclosure.widthMm,
              height: outerPanel.enclosure.heightMm,
              transformStyle: "preserve-3d",
              transform: `translateZ(-${cabinetDepth / 2}px)`,
            }}
          >
            {/* Dinding Belakang Kabinet RAL 7035 */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(145deg, #cbd5e1 0%, #94a3b8 100%)",
                border: "2px solid #475569",
                transform: "translateZ(0px)",
              }}
            />

            {/* Dinding Samping Kiri */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: cabinetDepth,
                height: outerPanel.enclosure.heightMm,
                transformOrigin: "left center",
                transform: "rotateY(90deg)",
                background: "linear-gradient(180deg, #e2e8f0 0%, #94a3b8 100%)",
                border: "2px solid #475569",
              }}
            >
              {outerPanel.features.hasFan && outerPanel.features.fanSide === "LEFT" && (
                <div
                  style={{
                    position: "absolute",
                    left: (cabinetDepth - (outerPanel.features.fanSizeMm || 120)) / 2,
                    top: fanPos.cyFromTopMm - (outerPanel.features.fanSizeMm || 120) / 2,
                    width: outerPanel.features.fanSizeMm || 120,
                    height: outerPanel.features.fanSizeMm || 120,
                  }}
                >
                  <PanelItemFrontSvg3D
                    item={{
                      id: "cabinet-fan-left",
                      type: "COMPONENT",
                      name: "Cooling Fan",
                      category: "FAN",
                      xMm: 0,
                      yMm: 0,
                      widthMm: outerPanel.features.fanSizeMm || 120,
                      heightMm: outerPanel.features.fanSizeMm || 120,
                    }}
                    isSelected={false}
                  />
                </div>
              )}
            </div>

            {/* Dinding Samping Kanan (Default Cooling Fan Grille & Louver 3D) */}
            <div
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                width: cabinetDepth,
                height: outerPanel.enclosure.heightMm,
                transformOrigin: "right center",
                transform: "rotateY(-90deg)",
                background: "linear-gradient(180deg, #e2e8f0 0%, #94a3b8 100%)",
                border: "2px solid #475569",
              }}
            >
              {outerPanel.features.hasFan && outerPanel.features.fanSide !== "LEFT" && (
                <div
                  style={{
                    position: "absolute",
                    left: (cabinetDepth - (outerPanel.features.fanSizeMm || 120)) / 2,
                    top: fanPos.cyFromTopMm - (outerPanel.features.fanSizeMm || 120) / 2,
                    width: outerPanel.features.fanSizeMm || 120,
                    height: outerPanel.features.fanSizeMm || 120,
                  }}
                >
                  <PanelItemFrontSvg3D
                    item={{
                      id: "cabinet-fan-right",
                      type: "COMPONENT",
                      name: "Cooling Fan",
                      category: "FAN",
                      xMm: 0,
                      yMm: 0,
                      widthMm: outerPanel.features.fanSizeMm || 120,
                      heightMm: outerPanel.features.fanSizeMm || 120,
                    }}
                    isSelected={false}
                  />
                </div>
              )}
            </div>

            {/* Atap Kabinet Atas & Dasar Kabinet Bawah */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: outerPanel.enclosure.widthMm,
                height: cabinetDepth,
                transformOrigin: "top center",
                transform: "rotateX(-90deg)",
                background: "#cbd5e1",
                border: "2px solid #475569",
              }}
            />
            <div
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                width: outerPanel.enclosure.widthMm,
                height: cabinetDepth,
                transformOrigin: "bottom center",
                transform: "rotateX(90deg)",
                background: "#64748b",
                border: "2px solid #334155",
              }}
            />

            {/* Mounting Plate Panel Dalam + Seluruh Komponen di Dalam Kabinet */}
            <div
              style={{
                position: "absolute",
                left: Math.max(
                  10,
                  (outerPanel.enclosure.widthMm - mainLayout.enclosure.widthMm) / 2
                ),
                top: Math.max(
                  10,
                  (outerPanel.enclosure.heightMm - mainLayout.enclosure.heightMm) / 2
                ),
                width: mainLayout.enclosure.widthMm,
                height: mainLayout.enclosure.heightMm,
                transformStyle: "preserve-3d",
                transform: "translateZ(20px)",
                background: "linear-gradient(145deg, #f8fafc 0%, #e2e8f0 100%)",
                border: "2px solid #94a3b8",
                boxShadow: "0 0 18px rgba(15,23,42,0.45)",
              }}
            >
              {mainLayout.items.map((item) => (
                <Extruded3DItem
                  key={item.id}
                  item={item}
                  isSelected={selectedSet.has(item.id)}
                  onMouseDown={(e, it) => {
                    if (activePanelMode === "MAIN") {
                      handleMouseDownItem3D(e, it);
                    } else {
                      e.stopPropagation();
                    }
                  }}
                />
              ))}
            </div>

            {/* Pintu Depan Enclosure Berengsel (Bisa Dibuka 0°..105° + Handle + LOTO) */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                transformStyle: "preserve-3d",
                transformOrigin: "left center",
                transform: `translateZ(${cabinetDepth}px) rotateY(-${doorOpenDeg}deg)`,
                background: xrayDoor
                  ? "rgba(226, 232, 240, 0.28)"
                  : "linear-gradient(160deg, #e2e8f0 0%, #cbd5e1 100%)",
                border: "4px solid #64748b",
                borderRadius: "6px",
                boxShadow: "inset 0 0 24px rgba(15,23,42,0.18)",
                pointerEvents: doorOpenDeg > 35 || xrayDoor ? "none" : "auto",
              }}
            >
              {/* Nameplate PT Twintech pada Pintu */}
              <div
                style={{
                  position: "absolute",
                  left: outerPanel.enclosure.widthMm / 2 - 80,
                  top: 26,
                  width: 160,
                  height: 22,
                  background: "#0f172a",
                  color: "#f8fafc",
                  fontSize: "9px",
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "3px",
                  border: "1px solid #475569",
                  transform: "translateZ(3px)",
                }}
              >
                PT. TWINTECH PANEL
              </div>

              {/* Main Switch Rotary LOTO (Merah Kuning di kiri atas pintu) */}
              {outerPanel.features.hasLoto && (
                <div
                  style={{
                    position: "absolute",
                    left: lotoDoorX - 30,
                    top: lotoDoorY - 30,
                    width: 60,
                    height: 60,
                    transformStyle: "preserve-3d",
                    transform: "translateZ(2px)",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "#facc15",
                      border: "2px solid #a16207",
                      borderRadius: "5px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: "translateZ(18px)",
                      boxShadow: "0 4px 10px rgba(0,0,0,0.4)",
                    }}
                  >
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: "50%",
                        background: "#dc2626",
                        border: "2px solid #7f1d1d",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <div
                        style={{
                          width: 8,
                          height: 28,
                          background: "#991b1b",
                          border: "1px solid #ffffff",
                          borderRadius: "2px",
                          transform: "rotate(-35deg)",
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Lock Door Handle di kanan pintu */}
              <div
                style={{
                  position: "absolute",
                  left: lockDoorX - 10,
                  top: lockDoorY - 35,
                  width: 20,
                  height: 70,
                  background: "#1e293b",
                  border: "2px solid #64748b",
                  borderRadius: "4px",
                  transform: "translateZ(10px)",
                  boxShadow: "0 4px 8px rgba(0,0,0,0.35)",
                }}
              />
            </div>
          </div>
        ) : (
          /* =================== 2. FOKUS PANEL / OP DOOR 3D INTERAKTIF =================== */
          <div
            onClick={() => onSelectIds([])}
            style={{
              position: "relative",
              width: activeLayout.enclosure.widthMm,
              height: activeLayout.enclosure.heightMm,
              transformStyle: "preserve-3d",
              background:
                activePanelMode === "HMI"
                  ? "linear-gradient(155deg, #263349 0%, #1e293b 55%, #0f172a 100%)"
                  : "linear-gradient(155deg, #f8fafc 0%, #e2e8f0 100%)",
              border:
                activePanelMode === "HMI"
                  ? "4px solid #475569"
                  : "2px solid #64748b",
              borderRadius: activePanelMode === "HMI" ? "8px" : "4px",
              boxShadow: "0 24px 48px rgba(2, 6, 23, 0.7)",
            }}
          >
            {/* Grid mm di permukaan plat */}
            <div
              className="pointer-events-none"
              style={{
                position: "absolute",
                inset: 0,
                opacity: activePanelMode === "HMI" ? 0.14 : 0.4,
                backgroundImage:
                  "linear-gradient(to right, rgba(100,116,139,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.28) 1px, transparent 1px)",
                backgroundSize: "50px 50px",
              }}
            />

            {/* Dinding ketebalan plat / enclosure box OP di belakang (ke arah -Z) */}
            {(() => {
              const plateThickness =
                activePanelMode === "HMI"
                  ? activeLayout.enclosure.depthMm || 180
                  : 14;
              const wallBg = activePanelMode === "HMI" ? "#1e293b" : "#94a3b8";
              return (
                <>
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      right: 0,
                      width: plateThickness,
                      height: activeLayout.enclosure.heightMm,
                      transformOrigin: "right center",
                      transform: "rotateY(-90deg) translateX(0px)",
                      background: wallBg,
                      border: "1px solid #334155",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: plateThickness,
                      height: activeLayout.enclosure.heightMm,
                      transformOrigin: "left center",
                      transform: "rotateY(90deg)",
                      background: wallBg,
                      border: "1px solid #334155",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: activeLayout.enclosure.widthMm,
                      height: plateThickness,
                      transformOrigin: "top center",
                      transform: "rotateX(-90deg)",
                      background: wallBg,
                      border: "1px solid #334155",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      width: activeLayout.enclosure.widthMm,
                      height: plateThickness,
                      transformOrigin: "bottom center",
                      transform: "rotateX(90deg)",
                      background: "#475569",
                      border: "1px solid #1e293b",
                    }}
                  />
                </>
              );
            })()}

            {/* Header Info Plat 3D */}
            <div
              className="pointer-events-none"
              style={{
                position: "absolute",
                top: 8,
                left: 0,
                right: 0,
                textAlign: "center",
                fontSize: "9px",
                fontWeight: 800,
                color: activePanelMode === "HMI" ? "#94a3b8" : "#64748b",
                transform: "translateZ(1px)",
              }}
            >
              PT. TWINTECH —{" "}
              {activePanelMode === "HMI"
                ? "OP / HMI DOOR 3D"
                : activePanelMode === "OP_MOUNTING"
                  ? "OP MOUNTING PLATE 3D"
                  : "MAIN PANEL 3D"}{" "}
              ({activeLayout.enclosure.widthMm} × {activeLayout.enclosure.heightMm} MM)
            </div>

            {/* Render Seluruh Komponen 3D yang Bisa Ditarik / Digeser Langsung */}
            {activeLayout.items.map((item) => (
              <Extruded3DItem
                key={item.id}
                item={item}
                isSelected={selectedSet.has(item.id)}
                onMouseDown={handleMouseDownItem3D}
              />
            ))}
          </div>
        )}
      </div>

      {/* Indicator Bar Atas Kanan (digeser saat Inspector kanan terbuka) */}
      <div
        className={`pointer-events-none absolute top-3 z-10 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-[10px] font-mono text-sky-300 backdrop-blur-xs flex items-center gap-2 transition-all ${
          selectedItemIds.length > 0 ? "right-64" : "right-3"
        }`}
      >
        <Layers className="w-3 h-3" />
        <span>
          Yaw {Math.round(camera.yawDeg)}° • Pitch {Math.round(camera.pitchDeg)}° •{" "}
          {sceneWidth}×{sceneHeight} mm
        </span>
      </div>
    </div>
  );
}
