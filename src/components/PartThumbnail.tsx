"use client";

import React, { memo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  Lock,
  RotateCcw,
  SearchCheck,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  resolvePartVisualSpec,
  type PartVisualInput,
  type SwitchActionSpec,
} from "@/lib/part-visual-classifier";
import {
  resolveOfficialPartAsset,
  type OfficialAssetResolution,
} from "@/lib/official-part-assets";
import { CadDwg2DPartRenderer } from "./panel-layout/CadDwg2DPartRenderer";

function OfficialThumbnailContent({
  asset,
  archetype,
  categoryLabel,
  partType,
  partName,
  compact = false,
}: {
  asset: OfficialAssetResolution;
  archetype: string;
  categoryLabel: string;
  partType?: string | null;
  partName?: string | null;
  compact?: boolean;
}) {
  const alt = (partType || partName || categoryLabel || "Part").trim();
  if (asset.frontImagePath) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={asset.frontImagePath}
        alt={alt}
        loading="lazy"
        className="w-full h-full object-contain p-0.5 bg-white select-none"
      />
    );
  }
  if (asset.cad2dPath) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={asset.cad2dPath}
        alt={alt}
        loading="lazy"
        className="w-full h-full object-contain p-1 bg-white select-none"
      />
    );
  }
  if (archetype === "SOCKET_OUTLET") {
    return (
      <svg
        viewBox="0 0 45 75"
        className="w-full h-full p-0.5 bg-white select-none"
      >
        <CadDwg2DPartRenderer
          item={{
            id: "thumb-sock",
            type: "COMPONENT",
            name: alt,
            partType: partType || undefined,
            partName: partName || undefined,
            category: "SOCKET_OUTLET",
            specificModel: "SOCKET_OUTLET",
            xMm: 0,
            yMm: 0,
            widthMm: 45,
            heightMm: 75,
          }}
          mode="REALISTIC"
        />
      </svg>
    );
  }

  const shortCode = (partType || partName || categoryLabel || "PART").trim();
  const label = shortCode.length > 10 ? `${shortCode.slice(0, 9)}..` : shortCode;
  return (
    <div
      className="relative w-full h-full bg-slate-50 flex flex-col items-center justify-center p-1 select-none overflow-hidden"
      style={{
        backgroundImage:
          "repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(148,163,184,0.16) 5px, rgba(148,163,184,0.16) 6px)",
      }}
    >
      <span className="text-[7px] font-mono font-bold text-slate-500 uppercase tracking-tight leading-none truncate max-w-full">
        {categoryLabel.split(" ")[0]}
      </span>
      <span className="mt-0.5 text-[8px] font-mono font-black text-slate-900 bg-white/90 px-0.5 rounded-xs border border-slate-200 leading-tight truncate max-w-full">
        {label}
      </span>
      {!compact && (
        <span className="absolute top-0.5 left-0.5 px-0.5 py-0 rounded-xs bg-rose-600 text-white text-[6.5px] font-mono font-black leading-tight">
          NO IMG
        </span>
      )}
    </div>
  );
}

export interface SwitchActionBadgeProps {
  info: SwitchActionSpec;
  compact?: boolean;
}

export const SwitchActionBadge = memo(function SwitchActionBadge({
  info,
  compact = false,
}: SwitchActionBadgeProps) {
  const pillStyle =
    info.mechanism === "SPRING_RETURN"
      ? "bg-amber-100 text-amber-950 border-amber-400"
      : info.mechanism === "STAY_PUT"
        ? "bg-emerald-50 text-emerald-900 border-emerald-300"
        : info.mechanism === "MOMENTARY"
          ? "bg-sky-50 text-sky-900 border-sky-300"
          : info.mechanism === "LATCHING"
            ? "bg-purple-100 text-purple-950 border-purple-400"
            : info.mechanism === "UNKNOWN"
              ? "bg-rose-100 text-rose-900 border-rose-400"
              : "bg-rose-50 text-rose-900 border-rose-300";

  const IconComp =
    info.mechanism === "UNKNOWN"
      ? ShieldAlert
      : info.mechanism === "SPRING_RETURN" || info.mechanism === "MOMENTARY"
        ? RotateCcw
        : Lock;

  return (
    <div className="inline-flex flex-col gap-1">
      <div className="inline-flex items-center gap-1 flex-wrap">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold tracking-tight ${pillStyle}`}
          title={info.detailLabel}
        >
          <IconComp className="w-3 h-3 shrink-0" />
          <span>{info.shortBadge}</span>
          {info.contactSpec && (
            <span className="opacity-80 font-mono">• {info.contactSpec}</span>
          )}
        </span>

        {info.keyWithdrawal && !compact && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold">
            <KeyRound className="w-3 h-3 shrink-0" />
            <span>{info.keyWithdrawal}</span>
          </span>
        )}
      </div>

      {info.hasTextConflict && info.conflictMessage && !compact && (
        <div className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-300 rounded px-2 py-0.5">
          <ShieldAlert className="w-3 h-3 shrink-0" />
          <span>{info.conflictMessage}</span>
        </div>
      )}

      {info.counterpartHint && !compact && (
        <div className="text-[10px] font-semibold text-slate-600">
          {info.counterpartHint}
        </div>
      )}
    </div>
  );
});

export interface PartThumbnailProps extends PartVisualInput {
  size?: "xs" | "sm" | "md" | "lg";
  interactive?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PartThumbnailProps["size"]>, string> = {
  xs: "w-8 h-8",
  sm: "w-10 h-10",
  md: "w-12 h-12",
  lg: "w-44 h-44",
};

export const PartThumbnail = memo(function PartThumbnail({
  partType,
  partName,
  merek,
  spesifikasi,
  kategori,
  size = "sm",
  interactive = true,
  className = "",
}: PartThumbnailProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const spec = resolvePartVisualSpec({
    partType,
    partName,
    merek,
    spesifikasi,
    kategori,
  });

  const officialAsset = resolveOfficialPartAsset({
    partType,
    partName,
    brand: merek,
  });

  const sizeClass = SIZE_CLASSES[size];

  const visualBox = (
    <div
      className={`relative shrink-0 rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden flex items-center justify-center ${sizeClass} ${
        interactive
          ? "group-hover:border-blue-400 group-hover:shadow-md transition"
          : ""
      } ${className}`}
    >
      <OfficialThumbnailContent
        asset={officialAsset}
        archetype={spec.archetype}
        categoryLabel={spec.categoryLabel}
        partType={partType}
        partName={partName}
        compact={size === "xs"}
      />
      {spec.switchAction && size !== "xs" && (
        <span
          className={`absolute bottom-0.5 right-0.5 px-1 py-0 rounded text-[8px] font-black leading-tight border ${
            spec.switchAction.mechanism === "SPRING_RETURN"
              ? "bg-amber-500 text-white border-amber-700"
              : spec.switchAction.mechanism === "STAY_PUT"
                ? "bg-emerald-600 text-white border-emerald-800"
                : spec.switchAction.mechanism === "MOMENTARY"
                  ? "bg-sky-600 text-white border-sky-800"
                  : spec.switchAction.mechanism === "LATCHING"
                    ? "bg-purple-600 text-white border-purple-800"
                    : spec.switchAction.mechanism === "UNKNOWN"
                      ? "bg-rose-600 text-white border-rose-800"
                      : "bg-rose-700 text-white border-rose-900"
          }`}
        >
          {spec.switchAction.microStamp}
        </span>
      )}
    </div>
  );

  if (!interactive) {
    return visualBox;
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setModalOpen(true);
        }}
        className="group relative inline-flex items-center justify-center cursor-pointer focus:outline-none"
        title={`Klik untuk lihat detail gambar & cek pembelian: ${partType || partName || spec.categoryLabel}`}
      >
        {visualBox}
        <span className="pointer-events-none absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-900/85 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow-xs">
          <SearchCheck className="w-2.5 h-2.5" />
        </span>
      </button>

      {modalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
            onClick={() => setModalOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-blue-300 uppercase tracking-wider">
                    Visual &amp; Verifikasi Pembelian Part PR
                  </div>
                  <div className="text-sm sm:text-base font-extrabold truncate">
                    {partType || partName || spec.categoryLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                  <div className="w-40 h-40 shrink-0 rounded-2xl border-2 border-slate-200 bg-white p-1.5 shadow-inner overflow-hidden">
                    <OfficialThumbnailContent
                      asset={officialAsset}
                      archetype={spec.archetype}
                      categoryLabel={spec.categoryLabel}
                      partType={partType}
                      partName={partName}
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2 text-xs sm:text-sm">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white font-bold text-xs">
                        {spec.categoryLabel}
                      </span>
                      {spec.cutoutText && (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-bold text-xs">
                          {spec.cutoutText}
                        </span>
                      )}
                    </div>

                    {partName && (
                      <div>
                        <span className="text-slate-500 font-semibold">Nama Part: </span>
                        <span className="font-bold text-slate-900">{partName}</span>
                      </div>
                    )}
                    {merek && (
                      <div>
                        <span className="text-slate-500 font-semibold">Merek: </span>
                        <span className="font-bold text-blue-700">{merek}</span>
                      </div>
                    )}
                    {spesifikasi && (
                      <div>
                        <span className="text-slate-500 font-semibold">Spesifikasi: </span>
                        <span className="font-semibold text-slate-800">{spesifikasi}</span>
                      </div>
                    )}

                    {spec.switchAction && (
                      <div className="pt-1">
                        <SwitchActionBadge info={spec.switchAction} />
                      </div>
                    )}
                  </div>
                </div>

                {spec.switchAction && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
                    <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                      <Info className="w-4 h-4 text-amber-600" />
                      Verifikasi Mekanisme Aksi Switch / Button (Agar Tidak Salah Beli)
                    </div>
                    {(spec.switchAction.deviceCategory === "SELECTOR_SWITCH" ||
                      spec.switchAction.deviceCategory === "KEY_SWITCH") && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        {(
                          [
                            {
                              m: "STAY_PUT" as const,
                              title: "Stay-Put (Tidak Spring)",
                              sub: "Tuas tetap diam / mengunci di posisi yang diputar (Manual / Mode)",
                              ex: "XB2BD25C • XB2BG21C • YW1S-2E11",
                            },
                            {
                              m: "SPRING_RETURN" as const,
                              title: "Spring Return (Balik Otomatis)",
                              sub: "Menggunakan pegas, langsung balik ke posisi awal saat dilepas",
                              ex: "XB2BD45C • XB2BG61C • YW1S-21E11",
                            },
                          ] as const
                        ).map((c) => {
                          const isMatch = spec.switchAction?.mechanism === c.m;
                          return (
                            <div
                              key={c.m}
                              className={`p-2 rounded-lg border ${
                                isMatch
                                  ? "bg-white border-emerald-500 ring-2 ring-emerald-200"
                                  : "bg-white/60 border-slate-200 opacity-75"
                              }`}
                            >
                              <div className="font-extrabold text-slate-900 flex items-center justify-between">
                                <span>{c.title}</span>
                                {isMatch && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                              </div>
                              <div className="text-slate-600 mt-0.5">{c.sub}</div>
                              <div className="font-mono text-[10px] text-blue-700 font-bold mt-1">
                                {c.ex}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {spec.switchAction.deviceCategory === "PUSH_BUTTON" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        {(
                          [
                            {
                              m: "MOMENTARY" as const,
                              title: "Momentary (Tekan-Balik)",
                              sub: "Aktif hanya saat ditekan, langsung kembali saat jari dilepas",
                              ex: "YW1B-M1E10 • XB2BA31C • AR22F0",
                            },
                            {
                              m: "LATCHING" as const,
                              title: "Latching / Alternate (Mengunci)",
                              sub: "Sekali tekan tetap mengunci, tekan kedua kali baru lepas",
                              ex: "YW1B-A1E11 • AR22F5 • XB4BH",
                            },
                          ] as const
                        ).map((c) => {
                          const isMatch = spec.switchAction?.mechanism === c.m;
                          return (
                            <div
                              key={c.m}
                              className={`p-2 rounded-lg border ${
                                isMatch
                                  ? "bg-white border-emerald-500 ring-2 ring-emerald-200"
                                  : "bg-white/60 border-slate-200 opacity-75"
                              }`}
                            >
                              <div className="font-extrabold text-slate-900 flex items-center justify-between">
                                <span>{c.title}</span>
                                {isMatch && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                              </div>
                              <div className="text-slate-600 mt-0.5">{c.sub}</div>
                              <div className="font-mono text-[10px] text-blue-700 font-bold mt-1">
                                {c.ex}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {spec.switchAction.deviceCategory === "EMERGENCY_STOP" && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                        {(
                          [
                            {
                              m: "TURN_RELEASE" as const,
                              title: "Putar Reset (Twist)",
                              sub: "Mengunci, lepas dengan diputar searah panah",
                              ex: "YW1B-V4E02 • XB2BS542C",
                            },
                            {
                              m: "PULL_RELEASE" as const,
                              title: "Tarik Reset (Push-Pull)",
                              sub: "Mengunci, lepas dengan ditarik keluar",
                              ex: "XB2BT42C • XB4BT845",
                            },
                            {
                              m: "KEY_RELEASE" as const,
                              title: "Kunci Reset (Key)",
                              sub: "Hanya bisa di-reset memakai anak kunci",
                              ex: "XB4BS9445 • XB5AS9445",
                            },
                          ] as const
                        ).map((c) => {
                          const isMatch = spec.switchAction?.mechanism === c.m;
                          return (
                            <div
                              key={c.m}
                              className={`p-2 rounded-lg border ${
                                isMatch
                                  ? "bg-white border-emerald-500 ring-2 ring-emerald-200"
                                  : "bg-white/60 border-slate-200 opacity-75"
                              }`}
                            >
                              <div className="font-extrabold text-slate-900 flex items-center justify-between">
                                <span>{c.title}</span>
                                {isMatch && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                              </div>
                              <div className="text-slate-600 mt-0.5">{c.sub}</div>
                              <div className="font-mono text-[10px] text-blue-700 font-bold mt-1">
                                {c.ex}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5">
                  <div className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Checklist Sebelum Checkout / Pembelian PR:
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-emerald-950">
                    {spec.buyingTips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>

                {/* Status Gambar & 2D CAD Resmi Pabrikan */}
                <div
                  className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                    officialAsset.hasPhoto
                      ? "border-sky-200 bg-sky-50/70 text-sky-950"
                      : "border-rose-200 bg-rose-50/80 text-rose-950"
                  }`}
                >
                  <div className="font-extrabold flex items-center gap-1.5">
                    {officialAsset.hasPhoto ? (
                      <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span>
                      Status Aset Resmi ({officialAsset.brand}):{" "}
                      {officialAsset.hasPhoto
                        ? officialAsset.has2dCad
                          ? "Foto & 2D CAD Tersedia"
                          : "Foto Resmi Tersedia (2D CAD Manual / Portal)"
                        : "Belum Ada Foto Produk Resmi Pabrikan"}
                    </span>
                  </div>
                  {officialAsset.missingReason && (
                    <p className="text-[11px] opacity-90">{officialAsset.missingReason}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                    {officialAsset.sourceUrl && officialAsset.hasPhoto && (
                      <a
                        href={officialAsset.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                      >
                        <span>Sumber Foto Resmi</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {officialAsset.portal.cadPortalUrl && (
                      <a
                        href={officialAsset.portal.cadPortalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                      >
                        <span>Portal CAD Resmi ({officialAsset.portal.brandLabel})</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
});
