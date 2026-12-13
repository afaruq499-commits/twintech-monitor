"use client";

import React, { memo, useId, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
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
  type PartColorVariant,
  type PartVisualInput,
  type PartVisualSpec,
  type SwitchActionSpec,
} from "@/lib/part-visual-classifier";

const COLOR_PALETTE: Record<
  PartColorVariant,
  { main: string; light: string; dark: string; ink: string }
> = {
  green: { main: "#16a34a", light: "#4ade80", dark: "#14532d", ink: "#ffffff" },
  red: { main: "#dc2626", light: "#f87171", dark: "#7f1d1d", ink: "#ffffff" },
  yellow: { main: "#eab308", light: "#fde047", dark: "#854d0e", ink: "#0f172a" },
  blue: { main: "#2563eb", light: "#60a5fa", dark: "#1e3a8a", ink: "#ffffff" },
  orange: { main: "#ea580c", light: "#fb923c", dark: "#7c2d12", ink: "#ffffff" },
  white: { main: "#f8fafc", light: "#ffffff", dark: "#94a3b8", ink: "#0f172a" },
  black: { main: "#1e293b", light: "#475569", dark: "#020617", ink: "#ffffff" },
  slate: { main: "#64748b", light: "#cbd5e1", dark: "#334155", ink: "#ffffff" },
};

function PartHardwareSvg({
  spec,
  uid,
  className = "w-full h-full",
}: {
  spec: PartVisualSpec;
  uid: string;
  className?: string;
}) {
  const col = COLOR_PALETTE[spec.color] || COLOR_PALETTE.slate;
  const gMetal = `${uid}-metal`;
  const gDark = `${uid}-dark`;
  const gScreen = `${uid}-screen`;
  const gLens = `${uid}-lens`;

  return (
    <svg viewBox="0 0 100 100" className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={gMetal} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="45%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <linearGradient id={gDark} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={gScreen} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="60%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <radialGradient id={gLens} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="45%" stopColor={col.light} />
          <stop offset="100%" stopColor={col.dark} />
        </radialGradient>
      </defs>

      {/* Subtle blueprint card background */}
      <rect x="2" y="2" width="96" height="96" rx="14" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1.5" />

      {/* 1. SELECTOR SWITCH / KEY SWITCH */}
      {(spec.archetype === "SELECTOR_SWITCH" || spec.archetype === "KEY_SELECTOR_SWITCH") && (() => {
        const variant = spec.selectorInfo?.variant ?? "2_POSISI";
        const isKey = spec.archetype === "KEY_SELECTOR_SWITCH";
        const act = spec.switchAction;
        const isSpring = act?.mechanism === "SPRING_RETURN";
        const isUnknown = act?.mechanism === "UNKNOWN";
        const angle = isSpring ? 38 : variant === "1_POSISI" ? 42 : variant === "3_POSISI" ? 0 : -32;
        return (
          <g>
            {/* Escutcheon top plate */}
            <rect
              x="16"
              y="6"
              width="68"
              height="16"
              rx="3"
              fill={isSpring ? "#c2410c" : isUnknown ? "#991b1b" : "#0f172a"}
              stroke={isSpring ? "#9a3412" : "#475569"}
              strokeWidth="1"
            />
            <text x="50" y="16.5" textAnchor="middle" fontSize="7.2" fontWeight="900" fill="#ffffff">
              {isSpring
                ? "SPRING ↩"
                : isUnknown
                  ? "CEK TIPE"
                  : isKey
                    ? "KEY STAY"
                    : "STAY-PUT"}
            </text>

            {/* Indikator arah / pegas kembali di sekitar bezel */}
            {isSpring ? (
              <>
                <path
                  d="M 74 42 A 28 28 0 0 0 28 38"
                  fill="none"
                  stroke="#ea580c"
                  strokeWidth="2.2"
                  strokeDasharray="3.5 2"
                />
                <path d="M 24 41 L 30 33 L 33 41 Z" fill="#ea580c" />
              </>
            ) : (
              <>
                <circle cx="24" cy="40" r="2.2" fill="#059669" />
                <circle cx="76" cy="40" r="2.2" fill="#059669" />
              </>
            )}

            {/* Outer Chrome Ring Ø22mm */}
            <circle cx="50" cy="58" r="24" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="2" />
            <circle cx="50" cy="58" r="19" fill="#0f172a" stroke="#334155" strokeWidth="1" />

            {isKey ? (
              <g>
                <circle cx="50" cy="58" r="13" fill="#eab308" stroke="#854d0e" strokeWidth="1.5" />
                <rect x="48" y="48" width="4" height="20" rx="1" fill="#0f172a" />
                {/* Key handle protruding */}
                <g transform={`rotate(${angle}, 50, 58)`}>
                  <rect x="48" y="56" width="4" height="22" rx="1" fill="#94a3b8" stroke="#334155" strokeWidth="0.8" />
                  <circle cx="50" cy="82" r="7" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
                  <circle cx="50" cy="82" r="2.2" fill="#f8fafc" />
                </g>
              </g>
            ) : (
              <g transform={`rotate(${angle}, 50, 58)`}>
                {/* Rotary selector lever handle */}
                <rect x="42.5" y="36" width="15" height="44" rx="4" fill="#1e293b" stroke="#64748b" strokeWidth="1.4" />
                <rect x="47.5" y="39" width="5" height="16" rx="1.5" fill="#ffffff" />
                <circle cx="50" cy="58" r="4.5" fill="#334155" />
              </g>
            )}

            {/* Action mechanism badge bottom */}
            <rect
              x="14"
              y="83"
              width="72"
              height="12"
              rx="3"
              fill={isSpring ? "#fff7ed" : isUnknown ? "#fff1f2" : "#ecfdf5"}
              stroke={isSpring ? "#fb923c" : isUnknown ? "#fb7185" : "#34d399"}
              strokeWidth="1"
            />
            <text
              x="50"
              y="91.5"
              textAnchor="middle"
              fontSize="6.6"
              fontWeight="900"
              fill={isSpring ? "#c2410c" : isUnknown ? "#be123c" : "#065f46"}
            >
              {isSpring ? "SPRING RETURN" : isUnknown ? "CEK SPRING?" : "STAY-PUT"}
            </text>
          </g>
        );
      })()}

      {/* 2. EMERGENCY STOP */}
      {spec.archetype === "EMERGENCY_STOP" && (
        <g>
          <circle cx="50" cy="50" r="40" fill="#facc15" stroke="#ca8a04" strokeWidth="2.5" />
          <text x="50" y="21" textAnchor="middle" fontSize="6.8" fontWeight="900" fill="#713f12">EMERGENCY</text>
          <text x="50" y="84" textAnchor="middle" fontSize="6.8" fontWeight="900" fill="#713f12">STOP</text>
          <circle cx="50" cy="50" r="24" fill="#991b1b" />
          <circle cx="50" cy="49" r="21" fill="#dc2626" stroke="#fecaca" strokeWidth="0.8" />
          <ellipse cx="44" cy="42" rx="9" ry="5" fill="#fca5a5" opacity="0.45" />
          <circle cx="50" cy="50" r="9" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeDasharray="6 3" />
          <path d="M 55 43 L 59 49 L 53 50 Z" fill="#ffffff" />
        </g>
      )}

      {/* 3. PUSH BUTTON FLUSH / ILLUMINATED */}
      {(spec.archetype === "PUSH_BUTTON_FLUSH" || spec.archetype === "PUSH_BUTTON_ILLUMINATED") && (() => {
        const isIlluminated = spec.archetype === "PUSH_BUTTON_ILLUMINATED";
        const isLatching = spec.switchAction?.mechanism === "LATCHING";
        const isMomentary = spec.switchAction?.mechanism === "MOMENTARY";
        const topText = isIlluminated
          ? isLatching
            ? "LED LOCK"
            : isMomentary
              ? "LED MOM"
              : "LED Ø22"
          : isLatching
            ? "LATCHING"
            : isMomentary
              ? "MOMENTARY"
              : "CEK PB?";
        return (
          <g>
            <rect
              x="18"
              y="8"
              width="64"
              height="14"
              rx="2.5"
              fill={isLatching ? "#6d28d9" : isMomentary ? "#0f172a" : "#991b1b"}
            />
            <text x="50" y="17.5" textAnchor="middle" fontSize="6.6" fontWeight="900" fill="#ffffff">
              {topText}
            </text>
            <circle cx="50" cy="56" r="29" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="2" />
            <circle cx="50" cy="56" r="23" fill="#334155" />
            <circle cx="50" cy="56" r="20" fill={`url(#${gLens})`} stroke={col.dark} strokeWidth="1.2" />
            {isIlluminated && (
              <circle cx="50" cy="56" r="11" fill={col.light} opacity="0.55" />
            )}
            <ellipse cx="43" cy="48" rx="7" ry="4" fill="#ffffff" opacity="0.5" transform="rotate(-25 43 48)" />
          </g>
        );
      })()}

      {/* 4. PILOT LAMP */}
      {spec.archetype === "PILOT_LAMP" && (
        <g>
          <circle cx="50" cy="50" r="34" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="2.2" />
          <circle cx="50" cy="50" r="25" fill={`url(#${gLens})`} stroke={col.dark} strokeWidth="1.4" />
          {/* Fresnel diamond grid lines */}
          <line x1="28" y1="50" x2="72" y2="50" stroke="#ffffff" strokeWidth="0.9" opacity="0.55" />
          <line x1="50" y1="28" x2="50" y2="72" stroke="#ffffff" strokeWidth="0.9" opacity="0.55" />
          <circle cx="50" cy="50" r="14" fill="none" stroke="#ffffff" strokeWidth="0.9" opacity="0.5" />
          <ellipse cx="41" cy="40" rx="8" ry="4.5" fill="#ffffff" opacity="0.65" transform="rotate(-30 41 40)" />
        </g>
      )}

      {/* 5. TOWER LAMP */}
      {spec.archetype === "TOWER_LAMP" && (
        <g>
          <rect x="46" y="68" width="8" height="22" fill={`url(#${gMetal})`} />
          <ellipse cx="50" cy="90" rx="16" ry="4" fill="#1e293b" />
          <rect x="36" y="10" width="28" height="10" rx="3" fill="#0f172a" />
          <rect x="36" y="19" width="28" height="15" rx="1" fill="#ef4444" stroke="#991b1b" strokeWidth="1" />
          <rect x="36" y="34" width="28" height="15" rx="1" fill="#facc15" stroke="#a16207" strokeWidth="1" />
          <rect x="36" y="49" width="28" height="15" rx="1" fill="#22c55e" stroke="#166534" strokeWidth="1" />
          <rect x="38" y="64" width="24" height="7" rx="1" fill="#1e293b" />
          <rect x="40" y="20" width="4" height="42" fill="#ffffff" opacity="0.35" />
        </g>
      )}

      {/* 6. BUZZER */}
      {spec.archetype === "BUZZER" && (
        <g>
          <circle cx="50" cy="50" r="34" fill={`url(#${gDark})`} stroke="#475569" strokeWidth="2.5" />
          <circle cx="50" cy="50" r="25" fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="5 3" />
          <circle cx="50" cy="50" r="16" fill="none" stroke="#64748b" strokeWidth="1.4" strokeDasharray="4 3" />
          <circle cx="50" cy="50" r="7" fill="#dc2626" />
          <text x="50" y="81" textAnchor="middle" fontSize="7" fontWeight="900" fill="#cbd5e1">BUZZER</text>
        </g>
      )}

      {/* 7. PLC COMPACT / MODULAR */}
      {spec.archetype === "PLC_COMPACT" && (
        <g>
          <rect x="12" y="14" width="76" height="72" rx="4" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          {/* Top Input Terminal Block */}
          <rect x="15" y="17" width="70" height="14" rx="1.5" fill="#0f172a" />
          {[22, 30, 38, 46, 54, 62, 70, 78].map((x) => (
            <circle key={x} cx={x} cy="24" r="2.1" fill="#cbd5e1" />
          ))}
          {/* Center Face & LED Matrix */}
          <rect x="16" y="34" width="68" height="32" rx="2" fill="#f8fafc" />
          <circle cx="24" cy="41" r="2.2" fill="#22c55e" />
          <circle cx="31" cy="41" r="2.2" fill="#22c55e" />
          <circle cx="38" cy="41" r="2.2" fill="#ef4444" />
          <rect x="52" y="37" width="26" height="9" rx="1.5" fill="#1d4ed8" />
          <text x="65" y="43.5" textAnchor="middle" fontSize="6" fontWeight="900" fill="#ffffff">PLC CPU</text>
          {/* Ethernet port */}
          <rect x="20" y="50" width="14" height="11" rx="1.5" fill="#334155" />
          <text x="58" y="59" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#0f172a">FX5U / PLC</text>
          {/* Bottom Output Terminal Block */}
          <rect x="15" y="69" width="70" height="14" rx="1.5" fill="#0f172a" />
          {[22, 30, 38, 46, 54, 62, 70, 78].map((x) => (
            <circle key={x} cx={x} cy="76" r="2.1" fill="#cbd5e1" />
          ))}
        </g>
      )}
      {spec.archetype === "PLC_MODULAR" && (
        <g>
          {/* Base rack */}
          <rect x="8" y="14" width="84" height="72" rx="3" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
          {[12, 29, 46, 63, 76].map((rx, idx) => (
            <g key={rx}>
              <rect x={rx} y="18" width={idx === 4 ? 12 : 15} height="64" rx="1.5" fill={idx === 0 ? "#1e293b" : "#334155"} stroke="#0f172a" strokeWidth="1" />
              <rect x={rx + 1.5} y="20" width={idx === 4 ? 9 : 12} height="8" rx="1" fill={idx <= 1 ? "#2563eb" : "#0284c7"} />
              <circle cx={rx + 5} cy="33" r="1.6" fill="#22c55e" />
              <rect x={rx + 2} y="38" width={idx === 4 ? 8 : 11} height="38" rx="1" fill="#0f172a" />
            </g>
          ))}
        </g>
      )}

      {/* 8. SERVO DRIVE & SERVO MOTOR */}
      {spec.archetype === "SERVO_DRIVE" && (
        <g>
          <rect x="28" y="8" width="44" height="84" rx="3" fill="#0f172a" stroke="#334155" strokeWidth="1.8" />
          <rect x="31" y="11" width="38" height="10" rx="1" fill="#facc15" />
          <text x="50" y="18" textAnchor="middle" fontSize="6" fontWeight="900" fill="#0f172a">SERVO AMP</text>
          {/* 7-seg LED display */}
          <rect x="33" y="24" width="34" height="12" rx="1.5" fill="#020617" stroke="#475569" strokeWidth="0.8" />
          <text x="50" y="33" textAnchor="middle" fontSize="8" fontFamily="monospace" fontWeight="900" fill="#22c55e">r 000</text>
          {/* CN1 / CN2 connectors */}
          <rect x="35" y="41" width="13" height="24" rx="1.5" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
          <rect x="52" y="41" width="13" height="18" rx="1.5" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
          <rect x="32" y="72" width="36" height="15" rx="1.5" fill="#ea580c" />
          <text x="50" y="82" textAnchor="middle" fontSize="6" fontWeight="800" fill="#ffffff">L1 L2 U V W</text>
        </g>
      )}
      {spec.archetype === "SERVO_MOTOR" && (
        <g>
          {/* Mounting flange & shaft */}
          <rect x="10" y="45" width="16" height="10" rx="1" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="1" />
          <rect x="26" y="26" width="8" height="48" rx="1.5" fill={`url(#${gMetal})`} stroke="#334155" strokeWidth="1.2" />
          {/* Finned motor stator */}
          <rect x="34" y="24" width="44" height="52" rx="3" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
          {[30, 38, 46, 54, 62, 69].map((y) => (
            <line key={y} x1="36" y1={y} x2="76" y2={y} stroke="#475569" strokeWidth="1.6" />
          ))}
          {/* Encoder cap & plugs */}
          <rect x="78" y="30" width="11" height="40" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
          <rect x="64" y="14" width="10" height="10" rx="1.5" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
          <rect x="49" y="14" width="10" height="10" rx="1.5" fill="#64748b" stroke="#334155" strokeWidth="1" />
        </g>
      )}

      {/* 9. HMI TOUCHSCREEN */}
      {spec.archetype === "HMI_TOUCH" && (
        <g>
          <rect x="8" y="18" width="84" height="64" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="2" />
          <rect x="14" y="26" width="72" height="48" rx="2" fill={`url(#${gScreen})`} stroke="#1e293b" strokeWidth="1" />
          <rect x="16" y="28" width="68" height="8" rx="1" fill="#1d4ed8" />
          <rect x="20" y="41" width="26" height="16" rx="2" fill="#0f172a" opacity="0.7" stroke="#38bdf8" strokeWidth="0.8" />
          <rect x="52" y="41" width="26" height="16" rx="2" fill="#15803d" opacity="0.85" />
          <text x="65" y="51" textAnchor="middle" fontSize="6" fontWeight="900" fill="#ffffff">AUTO</text>
          <polygon points="14,26 42,26 14,56" fill="#ffffff" opacity="0.1" />
          <text x="50" y="23.5" textAnchor="middle" fontSize="5" fontWeight="800" fill="#94a3b8">GOT TOUCH HMI</text>
        </g>
      )}

      {/* 10. POWER SUPPLY */}
      {spec.archetype === "POWER_SUPPLY" && (
        <g>
          <rect x="24" y="10" width="52" height="80" rx="3" fill={`url(#${gDark})`} stroke="#0f172a" strokeWidth="1.8" />
          {/* Top -V/+V terminals */}
          <rect x="27" y="13" width="46" height="12" rx="1" fill="#475569" />
          {[33, 42, 58, 67].map((x) => (
            <circle key={x} cx={x} cy="19" r="2.2" fill="#e2e8f0" />
          ))}
          <circle cx="34" cy="34" r="2.8" fill="#22c55e" />
          <text x="54" y="36" textAnchor="middle" fontSize="7" fontWeight="900" fill="#38bdf8">24VDC</text>
          {/* Cooling honeycomb */}
          <rect x="30" y="42" width="40" height="24" rx="2" fill="#020617" />
          {[47, 52, 57, 62].map((y) => (
            <line key={y} x1="33" y1={y} x2="67" y2={y} stroke="#475569" strokeWidth="1.5" strokeDasharray="3 2" />
          ))}
          {/* Bottom L/N/PE */}
          <rect x="27" y="74" width="46" height="12" rx="1" fill="#475569" />
          <text x="50" y="82.5" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#f8fafc">L   N   PE</text>
        </g>
      )}

      {/* 11. MCB & MCCB & LOTO */}
      {spec.archetype === "MCB" && (() => {
        const p = Math.min(3, Math.max(1, spec.poleCount));
        const unitW = 22;
        const totalW = p * unitW;
        const startX = (100 - totalW) / 2;
        return (
          <g>
            {Array.from({ length: p }).map((_, idx) => {
              const bx = startX + idx * unitW;
              return (
                <g key={idx}>
                  <rect x={bx + 0.5} y="12" width={unitW - 1} height="76" rx="2" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
                  <circle cx={bx + unitW / 2} cy="20" r="3" fill="#475569" />
                  <circle cx={bx + unitW / 2} cy="80" r="3" fill="#475569" />
                  <rect x={bx + 4} y="37" width={unitW - 8} height="22" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                  <rect x={bx + 5} y="39" width={unitW - 10} height="10" rx="1.5" fill="#ea580c" />
                  <rect x={bx + 7} y="62" width={unitW - 14} height="4" rx="1" fill="#16a34a" />
                </g>
              );
            })}
            {/* Crossbar linking multi-pole toggles */}
            {p > 1 && (
              <rect x={startX + 6} y="41" width={totalW - 12} height="5" rx="1" fill="#c2410c" />
            )}
          </g>
        );
      })()}

      {spec.archetype === "MCCB" && (
        <g>
          <rect x="20" y="10" width="60" height="80" rx="3" fill="#f1f5f9" stroke="#475569" strokeWidth="1.8" />
          {[32, 50, 68].map((x) => (
            <g key={x}>
              <circle cx={x} cy="18" r="3.5" fill="#334155" />
              <circle cx={x} cy="82" r="3.5" fill="#334155" />
            </g>
          ))}
          <rect x="28" y="28" width="44" height="44" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
          <rect x="39" y="37" width="22" height="24" rx="2" fill="#0f172a" />
          <rect x="42" y="40" width="16" height="8" rx="1" fill="#16a34a" />
          <text x="50" y="69" textAnchor="middle" fontSize="7" fontWeight="900" fill="#0f172a">MCCB 3P</text>
        </g>
      )}

      {spec.archetype === "MAIN_SWITCH_LOTO" && (
        <g>
          <rect x="14" y="14" width="72" height="72" rx="6" fill="#facc15" stroke="#a16207" strokeWidth="2" />
          <circle cx="50" cy="50" r="24" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
          <g transform="rotate(-35 50 50)">
            <rect x="43" y="24" width="14" height="52" rx="3" fill="#991b1b" stroke="#ffffff" strokeWidth="1.2" />
          </g>
          <text x="50" y="81" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#0f172a">LOTO LOCK</text>
        </g>
      )}

      {/* 12. NOISE FILTER */}
      {spec.archetype === "NOISE_FILTER" && (
        <g>
          <rect x="22" y="14" width="56" height="72" rx="3" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="1.8" />
          <rect x="25" y="16" width="50" height="14" rx="1" fill="#1e293b" />
          <rect x="25" y="70" width="50" height="14" rx="1" fill="#1e293b" />
          <text x="50" y="48" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#0f172a">EMI</text>
          <text x="50" y="57" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#334155">FILTER</text>
        </g>
      )}

      {/* 13. RELAY MY2N / SAFETY RELAY / CONTACTOR */}
      {spec.archetype === "RELAY_MY" && (
        <g>
          {/* Black DIN socket */}
          <rect x="28" y="14" width="44" height="72" rx="2.5" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
          {[36, 46, 54, 64].map((x) => (
            <g key={x}>
              <circle cx={x} cy="20" r="2.2" fill="#94a3b8" />
              <circle cx={x} cy="80" r="2.2" fill="#94a3b8" />
            </g>
          ))}
          {/* Transparent Relay Body */}
          <rect x="33" y="25" width="34" height="48" rx="3" fill="#38bdf8" fillOpacity="0.28" stroke="#0284c7" strokeWidth="1.5" />
          {/* Copper Coil */}
          <rect x="41" y="34" width="18" height="22" rx="2" fill="#d97706" stroke="#92400e" strokeWidth="1" />
          <circle cx="50" cy="64" r="3" fill="#ef4444" />
        </g>
      )}

      {spec.archetype === "SAFETY_RELAY" && (
        <g>
          <rect x="22" y="12" width="56" height="76" rx="3" fill="#facc15" stroke="#a16207" strokeWidth="1.8" />
          <rect x="24" y="14" width="52" height="13" rx="1" fill="#713f12" />
          <rect x="24" y="73" width="52" height="13" rx="1" fill="#713f12" />
          <circle cx="35" cy="36" r="2.6" fill="#22c55e" />
          <circle cx="50" cy="36" r="2.6" fill="#22c55e" />
          <circle cx="65" cy="36" r="2.6" fill="#22c55e" />
          <text x="50" y="53" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0f172a">G9SA</text>
          <text x="50" y="63" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#854d0e">SAFETY</text>
        </g>
      )}

      {spec.archetype === "CONTACTOR" && (
        <g>
          <rect x="22" y="12" width="56" height="76" rx="3" fill="#1e293b" stroke="#0f172a" strokeWidth="1.8" />
          <rect x="24" y="14" width="52" height="14" rx="1" fill="#334155" />
          <rect x="24" y="72" width="52" height="14" rx="1" fill="#334155" />
          {[34, 50, 66].map((x) => (
            <g key={x}>
              <circle cx={x} cy="21" r="2.8" fill="#cbd5e1" />
              <circle cx={x} cy="79" r="2.8" fill="#cbd5e1" />
            </g>
          ))}
          <rect x="30" y="34" width="40" height="32" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
          <rect x="42" y="42" width="16" height="10" rx="1.5" fill="#2563eb" />
          <text x="50" y="62" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#f8fafc">LC1D</text>
        </g>
      )}

      {/* 14. SENSORS (Proximity, Photo, Reed, Limit) */}
      {spec.archetype === "PROXIMITY_SENSOR" && (
        <g>
          {/* Yellow sensing tip */}
          <rect x="16" y="40" width="10" height="20" rx="2" fill="#f59e0b" stroke="#b45309" strokeWidth="1" />
          {/* Threaded brass/nickel barrel */}
          <rect x="26" y="38" width="44" height="24" rx="2" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="1.4" />
          {/* Threads */}
          {[32, 37, 42, 47, 52, 57, 62].map((x) => (
            <line key={x} x1={x} y1="38" x2={x} y2="62" stroke="#64748b" strokeWidth="1" />
          ))}
          {/* Locknuts */}
          <rect x="36" y="34" width="6" height="32" rx="1" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
          <rect x="54" y="34" width="6" height="32" rx="1" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
          {/* Orange LED collar + cable */}
          <rect x="70" y="40" width="7" height="20" rx="1.5" fill="#ea580c" />
          <path d="M 77 50 Q 90 50 90 74" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          <text x="50" y="84" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#0f172a">{spec.sensorThread}</text>
        </g>
      )}

      {spec.archetype === "PHOTO_SENSOR" && (
        <g>
          <rect x="28" y="20" width="38" height="58" rx="3" fill="#0f172a" stroke="#334155" strokeWidth="1.6" />
          <circle cx="40" cy="36" r="7" fill="#0284c7" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="40" cy="54" r="7" fill="#dc2626" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="58" cy="27" r="2.2" fill="#22c55e" />
          <circle cx="58" cy="34" r="2.2" fill="#f97316" />
          <path d="M 47 78 L 47 90" stroke="#1e293b" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="8" y1="36" x2="32" y2="36" stroke="#ef4444" strokeWidth="1.4" strokeDasharray="3 2" />
        </g>
      )}

      {spec.archetype === "REED_SWITCH" && (
        <g>
          <rect x="24" y="38" width="44" height="18" rx="4" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="30" y="41" width="16" height="6" rx="1.5" fill="#2563eb" />
          <circle cx="56" cy="47" r="3" fill="#ef4444" />
          <path d="M 68 47 Q 86 47 86 76" fill="none" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          <text x="46" y="72" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#0f172a">AUTO SW</text>
        </g>
      )}

      {spec.archetype === "LIMIT_SWITCH" && (
        <g>
          <rect x="30" y="38" width="38" height="44" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
          <path d="M 49 38 L 68 18" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
          <circle cx="70" cy="17" r="7" fill={`url(#${gMetal})`} stroke="#334155" strokeWidth="1.5" />
          <circle cx="49" cy="56" r="10" fill="#020617" stroke="#64748b" strokeWidth="1" />
        </g>
      )}

      {/* 15. SOLENOID VALVE & CYLINDER */}
      {spec.archetype === "SOLENOID_VALVE" && (
        <g>
          {/* Aluminum body */}
          <rect x="16" y="46" width="50" height="24" rx="2" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="1.5" />
          <circle cx="28" cy="58" r="4" fill="#0284c7" />
          <circle cx="42" cy="58" r="4" fill="#0284c7" />
          <circle cx="56" cy="58" r="4" fill="#0284c7" />
          {/* Pilot Solenoid Coils */}
          <rect x="66" y="42" width="18" height="28" rx="2" fill="#0f172a" stroke="#334155" strokeWidth="1.2" />
          <circle cx="75" cy="50" r="2.2" fill="#ef4444" />
          <rect x="30" y="32" width="24" height="14" rx="1.5" fill="#1e293b" />
          <text x="42" y="41.5" textAnchor="middle" fontSize="6" fontWeight="800" fill="#38bdf8">24VDC</text>
        </g>
      )}

      {spec.archetype === "PNEUMATIC_CYLINDER" && (
        <g>
          <rect x="26" y="30" width="44" height="40" rx="3" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="1.5" />
          {/* Chrome piston rod */}
          <rect x="70" y="44" width="22" height="12" rx="1" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
          {/* Auto switch grooves & mounting holes */}
          <circle cx="34" cy="38" r="2.5" fill="#1e293b" />
          <circle cx="62" cy="38" r="2.5" fill="#1e293b" />
          <circle cx="34" cy="62" r="2.5" fill="#1e293b" />
          <circle cx="62" cy="62" r="2.5" fill="#1e293b" />
          <rect x="38" y="45" width="20" height="10" rx="1" fill="#334155" />
        </g>
      )}

      {/* 16. HUB SWITCH, TEMP CONTROLLER, FAN, SOCKET, TERMINAL, DUCT, RAIL, CABLE, ENCLOSURE */}
      {spec.archetype === "HUB_SWITCH" && (
        <g>
          <rect x="30" y="10" width="40" height="80" rx="3" fill="#0f172a" stroke="#475569" strokeWidth="1.6" />
          {[22, 35, 48, 61, 74].map((y) => (
            <g key={y}>
              <rect x="37" y={y} width="18" height="9" rx="1" fill="#020617" stroke="#64748b" strokeWidth="0.9" />
              <circle cx="61" cy={y + 4.5} r="2" fill="#22c55e" />
            </g>
          ))}
        </g>
      )}

      {spec.archetype === "TEMP_CONTROLLER" && (
        <g>
          <rect x="14" y="14" width="72" height="72" rx="4" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          <rect x="22" y="22" width="56" height="18" rx="2" fill="#020617" />
          <text x="72" y="35" textAnchor="end" fontSize="11" fontFamily="monospace" fontWeight="900" fill="#ef4444">120.5</text>
          <rect x="22" y="44" width="56" height="16" rx="2" fill="#020617" />
          <text x="72" y="56" textAnchor="end" fontSize="10" fontFamily="monospace" fontWeight="900" fill="#22c55e">120.0</text>
          {[24, 42, 60].map((x) => (
            <rect key={x} x={x} y="66" width="14" height="11" rx="1.5" fill="#475569" />
          ))}
        </g>
      )}

      {spec.archetype === "COOLING_FAN" && (
        <g>
          <rect x="14" y="14" width="72" height="72" rx="6" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          <circle cx="50" cy="50" r="30" fill="#020617" stroke="#475569" strokeWidth="1.5" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M 50 50 Q 62 32 74 39 Q 68 54 50 50 Z"
              fill="#475569"
              transform={`rotate(${deg}, 50, 50)`}
            />
          ))}
          <circle cx="50" cy="50" r="9" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
          {[
            [21, 21],
            [79, 21],
            [21, 79],
            [79, 79],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3" fill="#94a3b8" />
          ))}
        </g>
      )}

      {spec.archetype === "SOCKET_OUTLET" && (
        <g>
          <rect x="16" y="16" width="68" height="68" rx="6" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
          <circle cx="50" cy="50" r="22" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx="41" cy="50" r="3.2" fill="#0f172a" />
          <circle cx="59" cy="50" r="3.2" fill="#0f172a" />
          <rect x="47" y="29" width="6" height="5" fill="#eab308" />
          <rect x="47" y="66" width="6" height="5" fill="#eab308" />
        </g>
      )}

      {spec.archetype === "TERMINAL_BLOCK" && (
        <g>
          {[22, 34, 46, 58, 70].map((x) => (
            <g key={x}>
              <rect x={x} y="18" width="11" height="64" rx="1.5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.1" />
              <circle cx={x + 5.5} cy="27" r="2.3" fill="#334155" />
              <circle cx={x + 5.5} cy="73" r="2.3" fill="#334155" />
              <rect x={x + 1.5} y="43" width="8" height="14" rx="1" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.6" />
            </g>
          ))}
        </g>
      )}

      {spec.archetype === "CABLE_DUCT" && (
        <g>
          <rect x="12" y="26" width="76" height="48" rx="2" fill="#64748b" stroke="#334155" strokeWidth="1.6" />
          {[18, 28, 38, 48, 58, 68, 78].map((x) => (
            <rect key={x} x={x} y="28" width="4" height="22" rx="1.5" fill="#1e293b" />
          ))}
          <rect x="12" y="52" width="76" height="22" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
        </g>
      )}

      {spec.archetype === "DIN_RAIL" && (
        <g>
          <rect x="10" y="34" width="80" height="32" rx="2" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="1.5" />
          <line x1="10" y1="41" x2="90" y2="41" stroke="#475569" strokeWidth="1" />
          <line x1="10" y1="59" x2="90" y2="59" stroke="#475569" strokeWidth="1" />
          {[22, 44, 66].map((x) => (
            <rect key={x} x={x} y="46" width="12" height="8" rx="4" fill="#334155" />
          ))}
        </g>
      )}

      {spec.archetype === "CABLE_WIRE" && (
        <g>
          <circle cx="50" cy="50" r="28" fill="none" stroke={col.main} strokeWidth="9" />
          <circle cx="50" cy="50" r="19" fill="none" stroke={col.dark} strokeWidth="2.5" />
          <line x1="50" y1="78" x2="86" y2="78" stroke={col.main} strokeWidth="6" strokeLinecap="round" />
          <line x1="86" y1="78" x2="92" y2="78" stroke="#d97706" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}

      {spec.archetype === "CABLE_GLAND" && (
        <g>
          <rect x="28" y="36" width="44" height="28" rx="3" fill={`url(#${gMetal})`} stroke="#475569" strokeWidth="1.5" />
          <rect x="38" y="28" width="10" height="44" rx="2" fill="#94a3b8" stroke="#334155" strokeWidth="1.2" />
          <rect x="64" y="40" width="12" height="20" rx="2" fill="#0f172a" />
        </g>
      )}

      {spec.archetype === "PANEL_ENCLOSURE" && (
        <g>
          <rect x="18" y="12" width="64" height="76" rx="4" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
          <rect x="24" y="18" width="52" height="64" rx="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.2" />
          <rect x="70" y="44" width="4" height="12" rx="1" fill="#0f172a" />
          <rect x="21" y="26" width="4" height="9" fill="#475569" />
          <rect x="21" y="65" width="4" height="9" fill="#475569" />
        </g>
      )}

      {spec.archetype === "GENERIC_PART" && (
        <g>
          <rect x="20" y="20" width="60" height="60" rx="8" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
          <rect x="28" y="30" width="44" height="24" rx="3" fill="#1e293b" />
          <text x="50" y="45" textAnchor="middle" fontSize="8" fontWeight="900" fill="#38bdf8">PART</text>
          <line x1="28" y1="63" x2="72" y2="63" stroke="#64748b" strokeWidth="3" strokeLinecap="round" />
          <line x1="28" y1="71" x2="58" y2="71" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
    </svg>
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
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [modalOpen, setModalOpen] = useState(false);

  const spec = resolvePartVisualSpec({
    partType,
    partName,
    merek,
    spesifikasi,
    kategori,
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
      <PartHardwareSvg spec={spec} uid={uid} />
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
                  <div className="w-40 h-40 shrink-0 rounded-2xl border-2 border-slate-200 bg-slate-50 p-1.5 shadow-inner">
                    <PartHardwareSvg spec={spec} uid={`${uid}-lg`} />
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
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
});
