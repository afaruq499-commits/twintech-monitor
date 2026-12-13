"use client";

import React from "react";
import {
  getFanCutoutSpec,
  type PanelLayoutItem,
} from "@/lib/panel-layout-template";

export type Cad2DRenderMode = "REALISTIC" | "CAD_2D";

interface DrawCtx {
  item: PanelLayoutItem;
  w: number;
  h: number;
  isMono: boolean;
  isSelected: boolean;
  stroke: string;
  detailStroke: string;
  dimStroke: string;
  label: string;
}

function getShortCode(item: PanelLayoutItem, maxLen = 14): string {
  const raw = (
    item.tagLabel ||
    item.partType ||
    item.partName ||
    item.name ||
    ""
  ).trim();
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, Math.max(4, maxLen - 2))}..`;
}

function pal(ctx: DrawCtx, color: string, monoFill = "#ffffff"): string {
  return ctx.isMono ? monoFill : color;
}

function renderScrewTerminal(
  cx: number,
  cy: number,
  r: number,
  strokeCol: string,
  fillCol: string,
  detailCol: string
) {
  const cross = r * 0.58;
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={fillCol}
        stroke={strokeCol}
        strokeWidth="0.35"
      />
      <line
        x1={cx - cross}
        y1={cy - cross}
        x2={cx + cross}
        y2={cy + cross}
        stroke={detailCol}
        strokeWidth="0.32"
      />
      <line
        x1={cx + cross}
        y1={cy - cross}
        x2={cx - cross}
        y2={cy + cross}
        stroke={detailCol}
        strokeWidth="0.24"
      />
    </g>
  );
}

function renderBomBadge(w: number, bomNumber?: number) {
  if (typeof bomNumber !== "number") return null;
  return (
    <g pointerEvents="none">
      <circle cx={Math.min(w - 5.5, 5.5)} cy="5.5" r="4.5" fill="#0f172a" />
      <text
        x={Math.min(w - 5.5, 5.5)}
        y="7.1"
        textAnchor="middle"
        fontSize="4.6"
        fontFamily="monospace"
        fontWeight="bold"
        fill="#ffffff"
      >
        {bomNumber}
      </text>
    </g>
  );
}

function renderPlcCompactDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke, label } = ctx;
  const cols = Math.max(6, Math.min(18, Math.floor((w - 16) / 6.2)));
  const pitch = (w - 14) / cols;
  const screwR = Math.max(1.25, Math.min(2.1, pitch * 0.28));
  const bayTop = h * 0.28;
  const bayH = h * 0.44;
  const isMitsubishi = /FX5|FX3|MELSEC|MITSUBISHI/i.test(
    `${ctx.item.partType || ""} ${ctx.item.specificModel || ""} ${ctx.item.name}`
  );
  const bodyBg = pal(ctx, isMitsubishi ? "#f1f5f9" : "#e2e8f0", "#ffffff");
  const termBg = pal(ctx, "#334155", "#f8fafc");
  const screwFill = pal(ctx, "#cbd5e1", "#ffffff");
  const bezelBg = pal(ctx, "#1e293b", "#f1f5f9");

  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="1.2"
        fill={bodyBg}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {/* Garis cover engsel atas & bawah */}
      <rect
        x="2"
        y="2"
        width={w - 4}
        height={bayTop - 4}
        fill={pal(ctx, "#e2e8f0", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.45"
      />
      <rect
        x="2"
        y={bayTop + bayH + 2}
        width={w - 4}
        height={h - bayTop - bayH - 4}
        fill={pal(ctx, "#e2e8f0", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.45"
      />
      {/* Blok terminal 2 baris atas & bawah + dinding pemisah */}
      <rect
        x="5.5"
        y="4"
        width={w - 11}
        height={bayTop - 8}
        fill={termBg}
        stroke={stroke}
        strokeWidth="0.4"
      />
      <rect
        x="5.5"
        y={bayTop + bayH + 4}
        width={w - 11}
        height={Math.max(8, h - bayTop - bayH - 8)}
        fill={termBg}
        stroke={stroke}
        strokeWidth="0.4"
      />
      {Array.from({ length: cols }).map((_, i) => {
        const cx = 7 + (i + 0.5) * pitch;
        const barX = 7 + i * pitch;
        const topY1 = 4 + (bayTop - 8) * 0.3;
        const topY2 = 4 + (bayTop - 8) * 0.72;
        const botBase = bayTop + bayH + 4;
        const botH = Math.max(8, h - bayTop - bayH - 8);
        const botY1 = botBase + botH * 0.28;
        const botY2 = botBase + botH * 0.72;
        return (
          <g key={i}>
            {i > 0 && (
              <>
                <line
                  x1={barX}
                  y1="4"
                  x2={barX}
                  y2={bayTop - 4}
                  stroke={detailStroke}
                  strokeWidth="0.35"
                />
                <line
                  x1={barX}
                  y1={botBase}
                  x2={barX}
                  y2={botBase + botH}
                  stroke={detailStroke}
                  strokeWidth="0.35"
                />
              </>
            )}
            <React.Fragment key={`t1-${i}`}>
              {renderScrewTerminal(
                cx,
                topY1,
                screwR,
                stroke,
                screwFill,
                detailStroke
              )}
            </React.Fragment>
            <React.Fragment key={`t2-${i}`}>
              {renderScrewTerminal(
                cx - pitch * 0.16,
                topY2,
                screwR * 0.9,
                stroke,
                screwFill,
                detailStroke
              )}
            </React.Fragment>
            <React.Fragment key={`b1-${i}`}>
              {renderScrewTerminal(
                cx - pitch * 0.16,
                botY1,
                screwR * 0.9,
                stroke,
                screwFill,
                detailStroke
              )}
            </React.Fragment>
            <React.Fragment key={`b2-${i}`}>
              {renderScrewTerminal(
                cx,
                botY2,
                screwR,
                stroke,
                screwFill,
                detailStroke
              )}
            </React.Fragment>
          </g>
        );
      })}

      {/* Bay tengah gelap (LED X/Y, Ethernet, SD, RUN/STOP switch, Serial) */}
      <rect
        x="2.5"
        y={bayTop}
        width={w - 5}
        height={bayH}
        rx="0.8"
        fill={bezelBg}
        stroke={stroke}
        strokeWidth="0.55"
      />
      {/* LED array Input X (atas bay) & Output Y (bawah bay) */}
      {Array.from({ length: Math.min(16, cols) }).map((_, i) => {
        const lx = 8 + i * ((w * 0.44) / Math.min(16, cols));
        return (
          <g key={`led-${i}`}>
            <rect
              x={lx}
              y={bayTop + 3.2}
              width="2.1"
              height="1.6"
              fill={pal(ctx, i < 2 ? "#22c55e" : "#475569", "#ffffff")}
              stroke={detailStroke}
              strokeWidth="0.25"
            />
            <rect
              x={lx}
              y={bayTop + bayH - 4.8}
              width="2.1"
              height="1.6"
              fill={pal(ctx, i === 0 ? "#f59e0b" : "#475569", "#ffffff")}
              stroke={detailStroke}
              strokeWidth="0.25"
            />
          </g>
        );
      })}

      {/* Port RJ45 Ethernet + Slot SD Card di sebelah kiri/tengah */}
      <rect
        x={w * 0.08}
        y={bayTop + bayH * 0.3}
        width={Math.min(11, w * 0.14)}
        height={Math.min(11, bayH * 0.4)}
        fill={pal(ctx, "#0f172a", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.45"
      />
      <rect
        x={w * 0.08 + 2}
        y={bayTop + bayH * 0.3 + 2}
        width={Math.max(4, Math.min(11, w * 0.14) - 4)}
        height={Math.max(3, Math.min(11, bayH * 0.4) - 4)}
        fill={pal(ctx, "#334155", "#e2e8f0")}
        stroke={dimStroke}
        strokeWidth="0.25"
      />

      {/* Toggle RUN/STOP + PWR/RUN/ERR Status LEDs */}
      <rect
        x={w * 0.28}
        y={bayTop + bayH * 0.28}
        width="5"
        height="9"
        rx="0.8"
        fill={pal(ctx, "#0f172a", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.4"
      />
      <circle
        cx={w * 0.28 + 2.5}
        cy={bayTop + bayH * 0.28 + 3}
        r="1.4"
        fill={pal(ctx, "#e2e8f0", "#cbd5e1")}
        stroke={stroke}
        strokeWidth="0.3"
      />
      {[
        { yOff: 0.28, c: "#22c55e" },
        { yOff: 0.43, c: "#22c55e" },
        { yOff: 0.58, c: "#ef4444" },
        { yOff: 0.73, c: "#f59e0b" },
      ].map((st, idx) => (
        <circle
          key={idx}
          cx={w * 0.38}
          cy={bayTop + bayH * st.yOff}
          r="1.1"
          fill={pal(ctx, idx < 2 ? st.c : "#475569", "#ffffff")}
          stroke={detailStroke}
          strokeWidth="0.3"
        />
      ))}

      {/* Label silkscreen pabrikan */}
      <rect
        x={w * 0.47}
        y={bayTop + bayH * 0.28}
        width={w * 0.46}
        height={bayH * 0.44}
        rx="0.8"
        fill={pal(ctx, "#0f172a", "#ffffff")}
        stroke={dimStroke}
        strokeWidth="0.35"
      />
      <text
        x={w * 0.7}
        y={bayTop + bayH * 0.54}
        textAnchor="middle"
        fontSize={Math.max(3.8, Math.min(6.4, w * 0.055))}
        fontFamily="monospace"
        fontWeight="bold"
        fill={pal(ctx, "#f8fafc", "#0f172a")}
      >
        {label}
      </text>
      {isMitsubishi && (
        <rect
          x={w * 0.49}
          y={bayTop + bayH * 0.32}
          width="6"
          height="2.2"
          fill={pal(ctx, "#dc2626", "#334155")}
        />
      )}
    </g>
  );
}

function renderPlcModularDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke } = ctx;
  const model = ctx.item.specificModel || "";

  if (model === "PLC_BASE_RACK") {
    const slotCount = Math.max(4, Math.floor((w - 20) / 30));
    return (
      <g>
        <rect
          x="0.5"
          y="0.5"
          width={w - 1}
          height={h - 1}
          fill={pal(ctx, "#334155", "#ffffff")}
          stroke={stroke}
          strokeWidth={ctx.isSelected ? 1.7 : 0.9}
        />
        <rect
          x="3"
          y="6"
          width={w - 6}
          height={h - 12}
          fill={pal(ctx, "#1e293b", "#f8fafc")}
          stroke={detailStroke}
          strokeWidth="0.45"
        />
        {Array.from({ length: slotCount }).map((_, idx) => {
          const sx = 12 + idx * ((w - 24) / slotCount);
          return (
            <g key={idx}>
              <rect
                x={sx}
                y={h * 0.25}
                width="8"
                height={h * 0.5}
                fill={pal(ctx, "#0f172a", "#e2e8f0")}
                stroke={dimStroke}
                strokeWidth="0.4"
              />
              <line
                x1={sx + 4}
                y1={h * 0.28}
                x2={sx + 4}
                y2={h * 0.72}
                stroke={pal(ctx, "#facc15", "#475569")}
                strokeWidth="0.7"
                strokeDasharray="1.5,1"
              />
            </g>
          );
        })}
        {[
          [4.5, 4.5],
          [w - 4.5, 4.5],
          [4.5, h - 4.5],
          [w - 4.5, h - 4.5],
        ].map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r="2.1"
            fill={pal(ctx, "#94a3b8", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.4"
          />
        ))}
      </g>
    );
  }

  const isCpu = model === "PLC_CPU_MODULE";
  const isPsu = model === "PLC_POWER_MODULE";
  const isCclink = model === "PLC_CCLINK_MODULE";

  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="0.8"
        fill={pal(ctx, "#1e293b", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {/* Louver ventilasi atas */}
      {Array.from({ length: 4 }).map((_, i) => (
        <line
          key={i}
          x1="3"
          y1={3.5 + i * 2}
          x2={w - 3}
          y2={3.5 + i * 2}
          stroke={detailStroke}
          strokeWidth="0.5"
        />
      ))}
      <rect
        x="2"
        y="12"
        width={w - 4}
        height={h - 18}
        fill={pal(ctx, "#0f172a", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.4"
      />
      {isPsu ? (
        <>
          <circle
            cx={w * 0.35}
            cy="20"
            r="1.6"
            fill={pal(ctx, "#22c55e", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.35"
          />
          {Array.from({ length: 5 }).map((_, i) => (
            <React.Fragment key={i}>
              {renderScrewTerminal(
                w * 0.5,
                h * 0.42 + i * 7.5,
                2.1,
                stroke,
                pal(ctx, "#cbd5e1", "#ffffff"),
                detailStroke
              )}
            </React.Fragment>
          ))}
        </>
      ) : isCpu ? (
        <>
          {Array.from({ length: 5 }).map((_, i) => (
            <rect
              key={i}
              x={w * 0.24}
              y={16 + i * 4.2}
              width="4"
              height="2"
              fill={pal(ctx, i < 2 ? "#22c55e" : "#475569", "#ffffff")}
              stroke={detailStroke}
              strokeWidth="0.3"
            />
          ))}
          <rect
            x={w * 0.25}
            y={h * 0.45}
            width={w * 0.5}
            height="14"
            fill={pal(ctx, "#334155", "#e2e8f0")}
            stroke={stroke}
            strokeWidth="0.4"
          />
          <rect
            x={w * 0.28}
            y={h * 0.65}
            width={w * 0.44}
            height="12"
            fill={pal(ctx, "#475569", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.4"
          />
        </>
      ) : isCclink ? (
        <>
          <circle
            cx={w * 0.5}
            cy={h * 0.34}
            r="4.2"
            fill={pal(ctx, "#cbd5e1", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.45"
          />
          <circle
            cx={w * 0.5}
            cy={h * 0.48}
            r="4.2"
            fill={pal(ctx, "#cbd5e1", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.45"
          />
          <rect
            x={w * 0.25}
            y={h * 0.6}
            width={w * 0.5}
            height={h * 0.24}
            fill={pal(ctx, "#059669", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.45"
          />
        </>
      ) : (
        <>
          {/* 16-pt LED matrix + 18-pt screw strip */}
          {Array.from({ length: 8 }).map((_, i) => (
            <g key={i}>
              <rect
                x={w * 0.25}
                y={15 + i * 3}
                width="2.8"
                height="1.6"
                fill={pal(ctx, i < 2 ? "#22c55e" : "#475569", "#ffffff")}
                stroke={dimStroke}
                strokeWidth="0.2"
              />
              <rect
                x={w * 0.58}
                y={15 + i * 3}
                width="2.8"
                height="1.6"
                fill={pal(ctx, "#475569", "#ffffff")}
                stroke={dimStroke}
                strokeWidth="0.2"
              />
            </g>
          ))}
          {Array.from({ length: 7 }).map((_, i) => (
            <React.Fragment key={i}>
              {renderScrewTerminal(
                w * 0.5,
                h * 0.48 + i * 5.2,
                1.6,
                stroke,
                pal(ctx, "#cbd5e1", "#ffffff"),
                detailStroke
              )}
            </React.Fragment>
          ))}
        </>
      )}
      <text
        x={w / 2}
        y={h - 2.2}
        textAnchor="middle"
        fontSize={Math.max(3.2, Math.min(4.8, w * 0.15))}
        fontFamily="monospace"
        fontWeight="bold"
        fill={pal(ctx, "#f8fafc", "#0f172a")}
      >
        {getShortCode(ctx.item, 6)}
      </text>
    </g>
  );
}

function renderServoDriveDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke, label } = ctx;
  const mainW = Math.max(12, w - 5);
  return (
    <g>
      {/* Sirip heatsink aluminium terlihat di sisi kiri */}
      <rect
        x="0.5"
        y="3"
        width="5"
        height={h - 6}
        fill={pal(ctx, "#94a3b8", "#f1f5f9")}
        stroke={stroke}
        strokeWidth="0.55"
      />
      {Array.from({ length: Math.max(4, Math.floor((h - 10) / 8)) }).map(
        (_, i) => (
          <line
            key={i}
            x1="0.8"
            y1={6 + i * 8}
            x2="5"
            y2={6 + i * 8}
            stroke={detailStroke}
            strokeWidth="0.35"
          />
        )
      )}

      {/* Bodi depan Servo Drive */}
      <rect
        x="5"
        y="0.5"
        width={mainW - 0.5}
        height={h - 1}
        rx="1"
        fill={pal(ctx, "#1e293b", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {/* Louver ventilasi atas */}
      {Array.from({ length: 4 }).map((_, i) => (
        <line
          key={i}
          x1="8"
          y1={3.5 + i * 2.2}
          x2={w - 3}
          y2={3.5 + i * 2.2}
          stroke={dimStroke}
          strokeWidth="0.55"
        />
      ))}

      {/* Layar 7-Segment LED + 4 Tombol Keypad */}
      <rect
        x="8"
        y={h * 0.1}
        width={mainW - 6}
        height={h * 0.14}
        rx="0.8"
        fill={pal(ctx, "#020617", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.5"
      />
      <rect
        x="10.5"
        y={h * 0.115}
        width={mainW - 11}
        height={h * 0.065}
        fill={pal(ctx, "#450a0a", "#ffffff")}
        stroke={dimStroke}
        strokeWidth="0.35"
      />
      <text
        x={5 + mainW / 2}
        y={h * 0.16}
        textAnchor="middle"
        fontSize={Math.max(4, Math.min(7, w * 0.12))}
        fontFamily="monospace"
        fontWeight="bold"
        fill={pal(ctx, "#ef4444", "#0f172a")}
      >
        8.8.8.8
      </text>
      {Array.from({ length: 4 }).map((_, i) => {
        const bx = 10.5 + i * ((mainW - 11) / 4) + 1;
        return (
          <rect
            key={i}
            x={bx}
            y={h * 0.195}
            width={Math.max(2.5, (mainW - 11) / 4 - 2)}
            height="3.2"
            rx="0.5"
            fill={pal(ctx, "#64748b", "#e2e8f0")}
            stroke={stroke}
            strokeWidth="0.3"
          />
        );
      })}

      {/* Konektor bertingkat CN3, CN1 (50-pin SCSI), CN2 + CHARGE LED */}
      <circle
        cx={w - 6}
        cy={h * 0.28}
        r="1.3"
        fill={pal(ctx, "#ef4444", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.3"
      />
      {[
        { y: h * 0.31, ch: h * 0.09, lbl: "CN3" },
        { y: h * 0.43, ch: h * 0.16, lbl: "CN1" },
        { y: h * 0.62, ch: h * 0.09, lbl: "CN2" },
      ].map((cn, idx) => (
        <g key={idx}>
          <rect
            x="9"
            y={cn.y}
            width={mainW - 9}
            height={cn.ch}
            rx="0.8"
            fill={pal(ctx, "#cbd5e1", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.55"
          />
          <rect
            x="11"
            y={cn.y + 2}
            width={Math.max(4, mainW - 13)}
            height={Math.max(2, cn.ch - 4)}
            fill={pal(ctx, "#0f172a", "#e2e8f0")}
            stroke={detailStroke}
            strokeWidth="0.35"
          />
          <text
            x={w - 4}
            y={cn.y + cn.ch / 2 + 1.4}
            textAnchor="end"
            fontSize="3.2"
            fontFamily="monospace"
            fill={pal(ctx, "#94a3b8", "#334155")}
          >
            {cn.lbl}
          </text>
        </g>
      ))}

      {/* Blok Terminal Pluggable L1/L2/L3/U/V/W + Baut PE */}
      <rect
        x="8"
        y={h * 0.74}
        width={mainW - 6}
        height={h * 0.17}
        rx="0.8"
        fill={pal(ctx, "#047857", "#f8fafc")}
        stroke={stroke}
        strokeWidth="0.5"
      />
      {Array.from({ length: 4 }).map((_, i) => (
        <React.Fragment key={i}>
          {renderScrewTerminal(
            12 + i * ((mainW - 14) / 3.5),
            h * 0.82,
            1.6,
            stroke,
            pal(ctx, "#d1d5db", "#ffffff"),
            detailStroke
          )}
        </React.Fragment>
      ))}
      <text
        x={5 + mainW / 2}
        y={h - 2.2}
        textAnchor="middle"
        fontSize={Math.max(3.6, Math.min(5.8, w * 0.1))}
        fontFamily="monospace"
        fontWeight="bold"
        fill={pal(ctx, "#f8fafc", "#0f172a")}
      >
        {label}
      </text>
    </g>
  );
}

function renderPowerSupplyDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke, label } = ctx;
  const isTrafo = ctx.item.specificModel === "TRAFO_STEPDOWN";

  if (isTrafo) {
    return (
      <g>
        <rect
          x="0.5"
          y="0.5"
          width={w - 1}
          height={h - 1}
          fill={pal(ctx, "#cbd5e1", "#ffffff")}
          stroke={stroke}
          strokeWidth={ctx.isSelected ? 1.7 : 0.9}
        />
        {/* Kaki mounting & laminasi E-I */}
        <rect
          x="4"
          y="3"
          width={w - 8}
          height="13"
          fill={pal(ctx, "#1e293b", "#f8fafc")}
          stroke={stroke}
          strokeWidth="0.5"
        />
        <rect
          x="4"
          y={h - 16}
          width={w - 8}
          height="13"
          fill={pal(ctx, "#1e293b", "#f8fafc")}
          stroke={stroke}
          strokeWidth="0.5"
        />
        {Array.from({ length: 4 }).map((_, i) => (
          <g key={i}>
            {renderScrewTerminal(
              9 + i * ((w - 18) / 3),
              9.5,
              1.9,
              stroke,
              pal(ctx, "#e2e8f0", "#ffffff"),
              detailStroke
            )}
            {renderScrewTerminal(
              9 + i * ((w - 18) / 3),
              h - 9.5,
              1.9,
              stroke,
              pal(ctx, "#e2e8f0", "#ffffff"),
              detailStroke
            )}
          </g>
        ))}
        {/* Kumparan tembaga / inti besi */}
        <rect
          x={w * 0.16}
          y="20"
          width={w * 0.68}
          height={h - 40}
          fill={pal(ctx, "#b45309", "#f1f5f9")}
          stroke={stroke}
          strokeWidth="0.6"
        />
        <rect
          x={w * 0.25}
          y="20"
          width={w * 0.5}
          height={h - 40}
          fill={pal(ctx, "#475569", "#ffffff")}
          stroke={stroke}
          strokeWidth="0.6"
        />
        <text
          x={w / 2}
          y={h / 2 + 2}
          textAnchor="middle"
          fontSize="5.2"
          fontFamily="monospace"
          fontWeight="bold"
          fill={pal(ctx, "#ffffff", "#0f172a")}
        >
          {label}
        </text>
      </g>
    );
  }

  const termCount = w >= 42 ? 5 : 4;
  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="1.2"
        fill={pal(ctx, "#334155", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {/* Louver slot pendingin atas & bawah */}
      <rect
        x="2"
        y="2"
        width={w - 4}
        height={h * 0.14}
        fill={pal(ctx, "#1e293b", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.4"
      />
      {Array.from({ length: Math.max(4, Math.floor((w - 8) / 4.2)) }).map(
        (_, i) => (
          <line
            key={i}
            x1={4.5 + i * 4.2}
            y1="3.5"
            x2={4.5 + i * 4.2}
            y2={h * 0.14}
            stroke={dimStroke}
            strokeWidth="0.7"
          />
        )
      )}

      {/* Panel muka SMPS (S8VK-style) */}
      <rect
        x="2.5"
        y={h * 0.18}
        width={w - 5}
        height={h * 0.52}
        rx="0.8"
        fill={pal(ctx, "#0f172a", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.45"
      />
      <text
        x={w / 2}
        y={h * 0.34}
        textAnchor="middle"
        fontSize={Math.max(4, Math.min(6.4, w * 0.13))}
        fontFamily="monospace"
        fontWeight="bold"
        fill={pal(ctx, "#f8fafc", "#0f172a")}
      >
        {label}
      </text>
      <text
        x={w / 2}
        y={h * 0.44}
        textAnchor="middle"
        fontSize={Math.max(3.2, Math.min(4.6, w * 0.095))}
        fontFamily="monospace"
        fill={pal(ctx, "#38bdf8", "#475569")}
      >
        24VDC SMPS
      </text>

      {/* DC ON LED & Yellow V.ADJ Potentiometer */}
      <circle
        cx={w * 0.28}
        cy={h * 0.58}
        r="1.8"
        fill={pal(ctx, "#22c55e", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.35"
      />
      <text
        x={w * 0.28}
        y={h * 0.65}
        textAnchor="middle"
        fontSize="2.8"
        fontFamily="monospace"
        fill={pal(ctx, "#94a3b8", "#334155")}
      >
        DC ON
      </text>
      <circle
        cx={w * 0.7}
        cy={h * 0.58}
        r="2.6"
        fill={pal(ctx, "#facc15", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.4"
      />
      <line
        x1={w * 0.7 - 1.6}
        y1={h * 0.58}
        x2={w * 0.7 + 1.6}
        y2={h * 0.58}
        stroke={stroke}
        strokeWidth="0.45"
      />
      <text
        x={w * 0.7}
        y={h * 0.65}
        textAnchor="middle"
        fontSize="2.8"
        fontFamily="monospace"
        fill={pal(ctx, "#94a3b8", "#334155")}
      >
        V.ADJ
      </text>

      {/* Blok Terminal Bawah Recessed (L, N, FG, -V, +V) */}
      <rect
        x="2"
        y={h * 0.73}
        width={w - 4}
        height={h * 0.23}
        fill={pal(ctx, "#1e293b", "#f8fafc")}
        stroke={stroke}
        strokeWidth="0.45"
      />
      {Array.from({ length: termCount }).map((_, i) => {
        const pitch = (w - 6) / termCount;
        const cx = 3 + (i + 0.5) * pitch;
        return (
          <g key={i}>
            {i > 0 && (
              <line
                x1={3 + i * pitch}
                y1={h * 0.73}
                x2={3 + i * pitch}
                y2={h * 0.96}
                stroke={detailStroke}
                strokeWidth="0.35"
              />
            )}
            {renderScrewTerminal(
              cx,
              h * 0.85,
              Math.min(2.1, pitch * 0.3),
              stroke,
              pal(ctx, "#d1d5db", "#ffffff"),
              detailStroke
            )}
          </g>
        );
      })}
    </g>
  );
}

function renderMcbDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke, label } = ctx;
  const poles =
    ctx.item.specificModel === "MCB_3P" || w >= 48
      ? 3
      : ctx.item.specificModel === "MCB_2P" || w >= 30
        ? 2
        : 1;
  const poleW = w / poles;
  const noseY = h * 0.27;
  const noseH = h * 0.46;

  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="0.8"
        fill={pal(ctx, "#f8fafc", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />

      {/* Garis batas antar-kutub 18mm & lubang terminal atas/bawah */}
      {Array.from({ length: poles }).map((_, i) => {
        const px = i * poleW;
        const cx = px + poleW / 2;
        return (
          <g key={i}>
            {i > 0 && (
              <line
                x1={px}
                y1="1"
                x2={px}
                y2={h - 1}
                stroke={dimStroke}
                strokeWidth="0.45"
                strokeDasharray="2,1"
              />
            )}
            {/* Terowongan klem & sekrup atas */}
            <rect
              x={cx - poleW * 0.32}
              y="2.5"
              width={poleW * 0.64}
              height={noseY - 6}
              rx="1"
              fill={pal(ctx, "#e2e8f0", "#ffffff")}
              stroke={detailStroke}
              strokeWidth="0.4"
            />
            {renderScrewTerminal(
              cx,
              noseY * 0.48,
              Math.min(2.6, poleW * 0.16),
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}

            {/* Terowongan klem & sekrup bawah */}
            <rect
              x={cx - poleW * 0.32}
              y={noseY + noseH + 3.5}
              width={poleW * 0.64}
              height={h - noseY - noseH - 6}
              rx="1"
              fill={pal(ctx, "#e2e8f0", "#ffffff")}
              stroke={detailStroke}
              strokeWidth="0.4"
            />
            {renderScrewTerminal(
              cx,
              noseY + noseH + (h - noseY - noseH) * 0.52,
              Math.min(2.6, poleW * 0.16),
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}
          </g>
        );
      })}

      {/* Escutcheon 45mm bertingkat tengah */}
      <rect
        x="1"
        y={noseY}
        width={w - 2}
        height={noseH}
        fill={pal(ctx, "#ffffff", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.6"
      />
      <rect
        x="2"
        y={noseY + 1.8}
        width={w - 4}
        height="2.4"
        fill={pal(ctx, "#059669", "#e2e8f0")}
      />
      <text
        x={w / 2}
        y={noseY + 10}
        textAnchor="middle"
        fontSize={Math.max(3.4, Math.min(5.2, w * 0.12))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {label}
      </text>

      {/* Jendela status TRIP / ON & tuas toggle terkopel */}
      <rect
        x={w * 0.16}
        y={noseY + noseH * 0.34}
        width={w * 0.68}
        height="3.8"
        fill={pal(ctx, "#dc2626", "#f8fafc")}
        stroke={stroke}
        strokeWidth="0.35"
      />
      <rect
        x={w * 0.14}
        y={noseY + noseH * 0.48}
        width={w * 0.72}
        height={noseH * 0.32}
        rx="1.2"
        fill={pal(ctx, "#1e293b", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.55"
      />
      <rect
        x={w * 0.18}
        y={noseY + noseH * 0.54}
        width={w * 0.64}
        height={noseH * 0.14}
        rx="0.6"
        fill={pal(ctx, "#0f172a", "#e2e8f0")}
        stroke={detailStroke}
        strokeWidth="0.3"
      />
    </g>
  );
}

function renderMccbDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, label } = ctx;
  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="1.5"
        fill={pal(ctx, "#475569", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.8 : 0.9}
      />
      {/* 3 sekat fase atas & bawah */}
      {[0, 1, 2].map((i) => {
        const cx = (w / 3) * (i + 0.5);
        return (
          <g key={i}>
            {i > 0 && (
              <>
                <line
                  x1={(w / 3) * i}
                  y1="1"
                  x2={(w / 3) * i}
                  y2={h * 0.24}
                  stroke={stroke}
                  strokeWidth="0.7"
                />
                <line
                  x1={(w / 3) * i}
                  y1={h * 0.76}
                  x2={(w / 3) * i}
                  y2={h - 1}
                  stroke={stroke}
                  strokeWidth="0.7"
                />
              </>
            )}
            {renderScrewTerminal(
              cx,
              h * 0.12,
              Math.min(4.2, w * 0.065),
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}
            {renderScrewTerminal(
              cx,
              h * 0.88,
              Math.min(4.2, w * 0.065),
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}
          </g>
        );
      })}
      {/* Badan & tuas tengah MCCB */}
      <rect
        x="3"
        y={h * 0.24}
        width={w - 6}
        height={h * 0.52}
        fill={pal(ctx, "#f8fafc", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.6"
      />
      <rect
        x={w * 0.36}
        y={h * 0.36}
        width={w * 0.28}
        height={h * 0.24}
        rx="1.2"
        fill={pal(ctx, "#0f172a", "#e2e8f0")}
        stroke={stroke}
        strokeWidth="0.6"
      />
      <circle
        cx={w * 0.74}
        cy={h * 0.64}
        r="2.4"
        fill={pal(ctx, "#ef4444", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.4"
      />
      <text
        x={w / 2}
        y={h * 0.32}
        textAnchor="middle"
        fontSize={Math.max(4.4, Math.min(7, w * 0.1))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {label}
      </text>
    </g>
  );
}

function renderContactorOrTorDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, label } = ctx;
  const spec = ctx.item.specificModel || "";
  const hay = `${spec} ${ctx.item.partType || ""} ${ctx.item.partName || ""} ${ctx.item.name || ""}`;
  const isTor =
    spec === "THERMAL_OVERLOAD" ||
    (spec !== "CONTACTOR_3P" && /LRD|OVERLOAD|\bTOR\b/i.test(hay));

  if (isTor) {
    return (
      <g>
        <rect
          x="0.5"
          y="7"
          width={w - 1}
          height={h - 7.5}
          rx="1"
          fill={pal(ctx, "#334155", "#ffffff")}
          stroke={stroke}
          strokeWidth={ctx.isSelected ? 1.7 : 0.85}
        />
        {/* 3 copper mounting prongs di bagian atas */}
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={w * 0.16 + i * (w * 0.3)}
            y="0.5"
            width="3.5"
            height="7"
            fill={pal(ctx, "#d97706", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.45"
          />
        ))}
        {/* Dial pengatur arus FLA + tombol RESET biru + STOP merah */}
        <circle
          cx={w * 0.28}
          cy={h * 0.38}
          r={Math.min(6, w * 0.14)}
          fill={pal(ctx, "#e2e8f0", "#ffffff")}
          stroke={stroke}
          strokeWidth="0.55"
        />
        <line
          x1={w * 0.28 - 2}
          y1={h * 0.38}
          x2={w * 0.28 + 2}
          y2={h * 0.38}
          stroke={stroke}
          strokeWidth="0.5"
        />
        <rect
          x={w * 0.56}
          y={h * 0.28}
          width={w * 0.18}
          height="8"
          rx="1"
          fill={pal(ctx, "#2563eb", "#f8fafc")}
          stroke={stroke}
          strokeWidth="0.45"
        />
        <rect
          x={w * 0.77}
          y={h * 0.28}
          width={w * 0.14}
          height="8"
          rx="1"
          fill={pal(ctx, "#dc2626", "#f8fafc")}
          stroke={stroke}
          strokeWidth="0.45"
        />
        {/* 3 terminal daya bawah + 95/96/97/98 */}
        <rect
          x="2"
          y={h * 0.65}
          width={w - 4}
          height={h * 0.3}
          fill={pal(ctx, "#1e293b", "#f8fafc")}
          stroke={detailStroke}
          strokeWidth="0.4"
        />
        {Array.from({ length: 4 }).map((_, i) => (
          <React.Fragment key={i}>
            {renderScrewTerminal(
              w * 0.14 + i * (w * 0.24),
              h * 0.8,
              2.2,
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}
          </React.Fragment>
        ))}
        <text
          x={w / 2}
          y={h * 0.6}
          textAnchor="middle"
          fontSize="4.6"
          fontFamily="monospace"
          fontWeight="bold"
          fill={pal(ctx, "#f8fafc", "#0f172a")}
        >
          {label}
        </text>
      </g>
    );
  }

  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="1.2"
        fill={pal(ctx, "#334155", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {/* 4 terminal cages atas & bawah */}
      {[0, 1, 2, 3].map((i) => {
        const pitch = (w - 4) / 4;
        const cx = 2 + (i + 0.5) * pitch;
        return (
          <g key={i}>
            {i > 0 && (
              <>
                <line
                  x1={2 + i * pitch}
                  y1="1"
                  x2={2 + i * pitch}
                  y2={h * 0.24}
                  stroke={detailStroke}
                  strokeWidth="0.45"
                />
                <line
                  x1={2 + i * pitch}
                  y1={h * 0.76}
                  x2={2 + i * pitch}
                  y2={h - 1}
                  stroke={detailStroke}
                  strokeWidth="0.45"
                />
              </>
            )}
            {renderScrewTerminal(
              cx,
              h * 0.13,
              Math.min(2.2, pitch * 0.28),
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}
            {renderScrewTerminal(
              cx,
              h * 0.87,
              Math.min(2.2, pitch * 0.28),
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}
          </g>
        );
      })}
      {/* Kamar tengah kontaktor + jendela status koil */}
      <rect
        x="2"
        y={h * 0.24}
        width={w - 4}
        height={h * 0.52}
        fill={pal(ctx, "#f8fafc", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.55"
      />
      <rect
        x="2.5"
        y={h * 0.24}
        width={w - 5}
        height="3.2"
        fill={pal(ctx, "#10b981", "#e2e8f0")}
      />
      <rect
        x={w * 0.25}
        y={h * 0.42}
        width={w * 0.5}
        height={h * 0.17}
        rx="0.8"
        fill={pal(ctx, "#1e293b", "#f1f5f9")}
        stroke={stroke}
        strokeWidth="0.45"
      />
      <text
        x={w / 2}
        y={h * 0.71}
        textAnchor="middle"
        fontSize={Math.max(3.8, Math.min(5.6, w * 0.12))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {label}
      </text>
    </g>
  );
}

function renderRelayDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke, label } = ctx;
  const cols = w >= 26 ? 4 : 2;
  const pitch = (w - 4) / cols;
  const hoodX = Math.max(2, w * 0.1);
  const hoodW = w - hoodX * 2;
  const hoodY = h * 0.23;
  const hoodH = h * 0.54;

  return (
    <g>
      {/* Soket PYF dasar */}
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="1"
        fill={pal(ctx, "#1e293b", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {/* Sekrup terminal soket atas & bawah */}
      {Array.from({ length: cols }).map((_, i) => {
        const cx = 2 + (i + 0.5) * pitch;
        return (
          <g key={i}>
            {renderScrewTerminal(
              cx,
              h * 0.11,
              Math.min(1.8, pitch * 0.3),
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}
            {renderScrewTerminal(
              cx,
              h * 0.89,
              Math.min(1.8, pitch * 0.3),
              stroke,
              pal(ctx, "#cbd5e1", "#ffffff"),
              detailStroke
            )}
          </g>
        );
      })}
      {/* Klip kawat penahan sisi kiri/kanan */}
      <line
        x1="1.2"
        y1={h * 0.24}
        x2="1.2"
        y2={h * 0.76}
        stroke={pal(ctx, "#94a3b8", "#334155")}
        strokeWidth="0.65"
      />
      <line
        x1={w - 1.2}
        y1={h * 0.24}
        x2={w - 1.2}
        y2={h * 0.76}
        stroke={pal(ctx, "#94a3b8", "#334155")}
        strokeWidth="0.65"
      />

      {/* Tutup transparan polikarbonat memperlihatkan kumparan tembaga & kontak */}
      <rect
        x={hoodX}
        y={hoodY}
        width={hoodW}
        height={hoodH}
        rx="1.2"
        fill={pal(ctx, "#e0f2fe", "#ffffff")}
        fillOpacity={ctx.isMono ? 1 : 0.85}
        stroke={stroke}
        strokeWidth="0.6"
      />
      {/* Bobin koil tembaga di dalam relay */}
      <rect
        x={hoodX + hoodW * 0.22}
        y={hoodY + hoodH * 0.42}
        width={hoodW * 0.56}
        height={hoodH * 0.38}
        rx="0.6"
        fill={pal(ctx, "#b45309", "#f1f5f9")}
        stroke={stroke}
        strokeWidth="0.45"
      />
      {/* Bilah kontak kuningan atas */}
      {[-0.2, 0.2].map((off, idx) => (
        <line
          key={idx}
          x1={w / 2 + hoodW * off}
          y1={hoodY + 3}
          x2={w / 2 + hoodW * off}
          y2={hoodY + hoodH * 0.42}
          stroke={pal(ctx, "#d97706", "#334155")}
          strokeWidth="0.65"
        />
      ))}
      <circle
        cx={w / 2}
        cy={hoodY + hoodH * 0.22}
        r="1.4"
        fill={pal(ctx, "#22c55e", "#ffffff")}
        stroke={dimStroke}
        strokeWidth="0.3"
      />
      <text
        x={w / 2}
        y={hoodY + hoodH - 1.8}
        textAnchor="middle"
        fontSize={Math.max(3.2, Math.min(4.8, w * 0.16))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {getShortCode(ctx.item, 7)}
      </text>
      <text
        x={w / 2}
        y={hoodY - 2}
        textAnchor="middle"
        fontSize="2.8"
        fontFamily="monospace"
        fill={pal(ctx, "#94a3b8", "#334155")}
      >
        {label}
      </text>
    </g>
  );
}

function renderSafetyRelayDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, label } = ctx;
  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="1"
        fill={pal(ctx, "#facc15", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {/* Blok terminal pluggable hijau atas & bawah */}
      <rect
        x="2"
        y="2"
        width={w - 4}
        height={h * 0.16}
        fill={pal(ctx, "#15803d", "#f8fafc")}
        stroke={stroke}
        strokeWidth="0.45"
      />
      <rect
        x="2"
        y={h * 0.82}
        width={w - 4}
        height={h * 0.16}
        fill={pal(ctx, "#15803d", "#f8fafc")}
        stroke={stroke}
        strokeWidth="0.45"
      />
      {Array.from({ length: 4 }).map((_, i) => (
        <g key={i}>
          {renderScrewTerminal(
            3.5 + (i + 0.5) * ((w - 7) / 4),
            2 + h * 0.08,
            1.4,
            stroke,
            pal(ctx, "#e2e8f0", "#ffffff"),
            detailStroke
          )}
          {renderScrewTerminal(
            3.5 + (i + 0.5) * ((w - 7) / 4),
            h * 0.9,
            1.4,
            stroke,
            pal(ctx, "#e2e8f0", "#ffffff"),
            detailStroke
          )}
        </g>
      ))}
      <rect
        x="2.5"
        y={h * 0.22}
        width={w - 5}
        height={h * 0.56}
        fill={pal(ctx, "#fef08a", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.4"
      />
      {[0, 1, 2, 3].map((i) => (
        <circle
          key={i}
          cx={w * 0.28}
          cy={h * 0.3 + i * 5}
          r="1.1"
          fill={pal(ctx, i === 0 ? "#22c55e" : "#475569", "#ffffff")}
          stroke={stroke}
          strokeWidth="0.3"
        />
      ))}
      <text
        x={w * 0.55}
        y={h * 0.72}
        textAnchor="middle"
        fontSize={Math.max(3.4, Math.min(4.8, w * 0.14))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {getShortCode(ctx.item, 7)}
      </text>
      <text
        x={w * 0.62}
        y={h * 0.42}
        textAnchor="middle"
        fontSize="3.4"
        fontFamily="monospace"
        fill="#0f172a"
      >
        {label.slice(0, 6)}
      </text>
    </g>
  );
}

function renderNoiseFilterDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, label } = ctx;
  const cols = w >= 46 ? 3 : 2;
  return (
    <g>
      {/* Pelat telinga mounting kiri/kanan dengan lubang baut */}
      <rect
        x="0.5"
        y="3"
        width={w - 1}
        height={h - 6}
        rx="1"
        fill={pal(ctx, "#cbd5e1", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {[
        [3.2, 7.5],
        [w - 3.2, 7.5],
        [3.2, h - 7.5],
        [w - 3.2, h - 7.5],
      ].map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="1.7"
          fill="#ffffff"
          stroke={stroke}
          strokeWidth="0.4"
        />
      ))}
      {/* Terminal block LINE atas & LOAD bawah */}
      <rect
        x="5"
        y="0.5"
        width={w - 10}
        height={h * 0.22}
        fill={pal(ctx, "#1e293b", "#f8fafc")}
        stroke={stroke}
        strokeWidth="0.5"
      />
      <rect
        x="5"
        y={h * 0.775}
        width={w - 10}
        height={h * 0.22}
        fill={pal(ctx, "#1e293b", "#f8fafc")}
        stroke={stroke}
        strokeWidth="0.5"
      />
      {Array.from({ length: cols }).map((_, i) => {
        const cx = 6 + (i + 0.5) * ((w - 12) / cols);
        return (
          <g key={i}>
            {renderScrewTerminal(
              cx,
              h * 0.115,
              1.9,
              stroke,
              pal(ctx, "#e2e8f0", "#ffffff"),
              detailStroke
            )}
            {renderScrewTerminal(
              cx,
              h * 0.885,
              1.9,
              stroke,
              pal(ctx, "#e2e8f0", "#ffffff"),
              detailStroke
            )}
          </g>
        );
      })}
      {/* Nameplate skematik LC filter */}
      <rect
        x="7"
        y={h * 0.28}
        width={w - 14}
        height={h * 0.44}
        fill={pal(ctx, "#f8fafc", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.4"
      />
      <text
        x={w / 2}
        y={h * 0.46}
        textAnchor="middle"
        fontSize={Math.max(3.6, Math.min(5.8, w * 0.12))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {label}
      </text>
      <text
        x={w / 2}
        y={h * 0.62}
        textAnchor="middle"
        fontSize="3.2"
        fontFamily="monospace"
        fill={pal(ctx, "#475569", "#334155")}
      >
        EMI FILTER
      </text>
    </g>
  );
}

function renderHubSwitchDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, label } = ctx;
  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="1"
        fill={pal(ctx, "#1e293b", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {/* Blok terminal power 24V hijau di atas */}
      <rect
        x="3"
        y="2"
        width={w - 6}
        height="7"
        fill={pal(ctx, "#15803d", "#f8fafc")}
        stroke={stroke}
        strokeWidth="0.4"
      />
      {/* 5 port RJ45 Ethernet berderet vertikal */}
      {Array.from({ length: 5 }).map((_, i) => {
        const py = 12 + i * ((h - 22) / 5);
        const ph = Math.max(7, (h - 26) / 5);
        return (
          <g key={i}>
            <rect
              x={w * 0.28}
              y={py}
              width={w * 0.56}
              height={ph}
              rx="0.6"
              fill={pal(ctx, "#0f172a", "#f8fafc")}
              stroke={pal(ctx, "#94a3b8", stroke)}
              strokeWidth="0.45"
            />
            <rect
              x={w * 0.36}
              y={py + 1.5}
              width={w * 0.38}
              height={Math.max(3, ph - 3)}
              fill={pal(ctx, "#334155", "#ffffff")}
              stroke={detailStroke}
              strokeWidth="0.3"
            />
            <circle
              cx={w * 0.16}
              cy={py + ph / 2}
              r="1.1"
              fill={pal(ctx, i < 2 ? "#22c55e" : "#475569", "#ffffff")}
              stroke={detailStroke}
              strokeWidth="0.25"
            />
          </g>
        );
      })}
      <text
        x={w / 2}
        y={h - 2.2}
        textAnchor="middle"
        fontSize="3.4"
        fontFamily="monospace"
        fontWeight="bold"
        fill={pal(ctx, "#f8fafc", "#0f172a")}
      >
        {getShortCode(ctx.item, 7)}
      </text>
      <text
        x={w / 2}
        y={7.2}
        textAnchor="middle"
        fontSize="2.8"
        fontFamily="monospace"
        fill={pal(ctx, "#ffffff", "#0f172a")}
      >
        {label.slice(0, 6)}
      </text>
    </g>
  );
}

function renderTerminalDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, label } = ctx;
  const isTwoStep = ctx.item.specificModel === "TERMINAL_2STEP";
  const isStopper = ctx.item.specificModel === "DIN_STOPPER";
  const slices = isStopper ? 1 : Math.max(1, Math.min(12, Math.floor(w / 6)));
  const sliceW = w / slices;

  if (isStopper) {
    return (
      <g>
        <rect
          x="0.5"
          y="0.5"
          width={w - 1}
          height={h - 1}
          fill={pal(ctx, "#64748b", "#ffffff")}
          stroke={stroke}
          strokeWidth={ctx.isSelected ? 1.6 : 0.8}
        />
        {renderScrewTerminal(
          w / 2,
          h / 2,
          Math.min(2.2, w * 0.25),
          stroke,
          pal(ctx, "#e2e8f0", "#ffffff"),
          detailStroke
        )}
      </g>
    );
  }

  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        fill={pal(ctx, "#cbd5e1", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      {Array.from({ length: slices }).map((_, i) => {
        const sx = i * sliceW;
        const cx = sx + sliceW / 2;
        const isLastPe = slices >= 4 && i === slices - 1;
        const isBlueSlice = slices >= 5 && i === slices - 2;
        const sliceFill = isLastPe
          ? pal(ctx, "#84cc16", "#f8fafc")
          : isBlueSlice
            ? pal(ctx, "#60a5fa", "#f1f5f9")
            : pal(ctx, i % 2 === 0 ? "#cbd5e1" : "#e2e8f0", "#ffffff");
        return (
          <g key={i}>
            <rect
              x={sx}
              y="0.8"
              width={sliceW}
              height={h - 1.6}
              fill={sliceFill}
              stroke={detailStroke}
              strokeWidth="0.35"
            />
            {renderScrewTerminal(
              cx,
              h * 0.2,
              Math.min(1.6, sliceW * 0.26),
              stroke,
              "#ffffff",
              detailStroke
            )}
            {isTwoStep && (
              <>
                <React.Fragment key={`m1-${i}`}>
                  {renderScrewTerminal(
                    cx,
                    h * 0.38,
                    Math.min(1.4, sliceW * 0.24),
                    stroke,
                    "#ffffff",
                    detailStroke
                  )}
                </React.Fragment>
                <React.Fragment key={`m2-${i}`}>
                  {renderScrewTerminal(
                    cx,
                    h * 0.62,
                    Math.min(1.4, sliceW * 0.24),
                    stroke,
                    "#ffffff",
                    detailStroke
                  )}
                </React.Fragment>
              </>
            )}
            {renderScrewTerminal(
              cx,
              h * 0.8,
              Math.min(1.6, sliceW * 0.26),
              stroke,
              "#ffffff",
              detailStroke
            )}
          </g>
        );
      })}
      {/* Pita tag putih di tengah blok terminal */}
      <rect
        x="1.5"
        y={h * 0.44}
        width={w - 3}
        height={h * 0.12}
        fill="#ffffff"
        stroke={detailStroke}
        strokeWidth="0.3"
      />
      <text
        x={w / 2}
        y={h * 0.525}
        textAnchor="middle"
        fontSize={Math.max(3, Math.min(4.6, h * 0.08))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {label}
      </text>
    </g>
  );
}

function renderSocketOutletDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke, label } = ctx;
  const cx = w / 2;
  const cy = h * 0.5;
  const rWell = Math.min(w * 0.41, h * 0.275);
  const topH = h * 0.2;
  const midY = topH;
  const midH = h * 0.6;
  const botY = topH + midH;
  const botH = h - botY - 2;
  const topTag =
    /^(SOCKET|SN-16|FTK-250|STOP)/i.test(label) ? "FORT" : label.slice(0, 7);

  return (
    <g>
      {/* Klip pengunci DIN-rail warna biru menonjol tipis di bagian tengah bawah */}
      <rect
        x={cx - 4.5}
        y={h - 2.6}
        width="9"
        height="2.4"
        rx="0.6"
        fill={pal(ctx, "#2563eb", "#cbd5e1")}
        stroke={stroke}
        strokeWidth="0.45"
      />

      {/* Bodi dasar modular DIN-rail 2.5 module (FORT FTK-250 / SN-16) */}
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 2.4}
        rx="1.2"
        fill={pal(ctx, "#e8e9e4", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />

      {/* Bahu atas recessed: 1 terowongan sekrup PE di kiri + silkscreen merek kanan */}
      <rect
        x="0.8"
        y="0.8"
        width={w - 1.6}
        height={topH - 0.8}
        fill={pal(ctx, "#dcdfd9", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.4"
      />
      <circle
        cx={w * 0.26}
        cy={topH * 0.52}
        r={Math.min(4.2, w * 0.095)}
        fill={pal(ctx, "#475569", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.45"
      />
      {renderScrewTerminal(
        w * 0.26,
        topH * 0.52,
        Math.min(2.6, w * 0.06),
        stroke,
        pal(ctx, "#cbd5e1", "#ffffff"),
        detailStroke
      )}
      <text
        x={w * 0.68}
        y={topH * 0.62}
        textAnchor="middle"
        fontSize={Math.max(4.4, Math.min(6.4, w * 0.13))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {topTag}
      </text>

      {/* Blok tengah 45x45mm menonjol depan */}
      <rect
        x="0.8"
        y={midY}
        width={w - 1.6}
        height={midH}
        fill={pal(ctx, "#f4f5f0", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.65"
      />

      {/* Sumur bulat Schuko dalam */}
      <circle
        cx={cx}
        cy={cy}
        r={rWell}
        fill={pal(ctx, "#d4d7d1", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.7"
      />
      <circle
        cx={cx}
        cy={cy}
        r={rWell * 0.86}
        fill={pal(ctx, "#dcdfd9", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.4"
      />

      {/* Lekuk pemandu steker di sisi kiri & kanan sumur */}
      <rect
        x={cx - rWell - 0.6}
        y={cy - 2.2}
        width="2.2"
        height="4.4"
        fill={pal(ctx, "#cbd5e1", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.35"
      />
      <rect
        x={cx + rWell - 1.6}
        y={cy - 2.2}
        width="2.2"
        height="4.4"
        fill={pal(ctx, "#cbd5e1", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.35"
      />

      {/* Klip arde pegas krom Schuko di bagian atas & bawah sumur */}
      <path
        d={`M ${cx - 2.4} ${cy - rWell * 0.94} L ${cx + 2.4} ${cy - rWell * 0.94} L ${cx + 1.8} ${cy - rWell * 0.72} L ${cx - 1.8} ${cy - rWell * 0.72} Z`}
        fill={pal(ctx, "#94a3b8", "#e2e8f0")}
        stroke={stroke}
        strokeWidth="0.35"
      />
      <path
        d={`M ${cx - 2.4} ${cy + rWell * 0.94} L ${cx + 2.4} ${cy + rWell * 0.94} L ${cx + 1.8} ${cy + rWell * 0.72} L ${cx - 1.8} ${cy + rWell * 0.72} Z`}
        fill={pal(ctx, "#94a3b8", "#e2e8f0")}
        stroke={stroke}
        strokeWidth="0.35"
      />

      {/* Lubang pin daya horizontal kiri & kanan + sekrup pengikat tengah */}
      <circle
        cx={cx - rWell * 0.44}
        cy={cy}
        r={Math.max(1.7, rWell * 0.14)}
        fill="#0f172a"
        stroke={dimStroke}
        strokeWidth="0.3"
      />
      <circle
        cx={cx + rWell * 0.44}
        cy={cy}
        r={Math.max(1.7, rWell * 0.14)}
        fill="#0f172a"
        stroke={dimStroke}
        strokeWidth="0.3"
      />
      <circle
        cx={cx}
        cy={cy}
        r="1.2"
        fill={pal(ctx, "#94a3b8", "#ffffff")}
        stroke={detailStroke}
        strokeWidth="0.3"
      />

      {/* Bahu bawah recessed: 2 terowongan sekrup klem L & N */}
      <rect
        x="0.8"
        y={botY}
        width={w - 1.6}
        height={botH}
        fill={pal(ctx, "#dcdfd9", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.4"
      />
      {[w * 0.28, w * 0.72].map((sx, idx) => (
        <g key={idx}>
          <circle
            cx={sx}
            cy={botY + botH * 0.5}
            r={Math.min(4.2, w * 0.095)}
            fill={pal(ctx, "#475569", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.45"
          />
          {renderScrewTerminal(
            sx,
            botY + botH * 0.5,
            Math.min(2.6, w * 0.06),
            stroke,
            pal(ctx, "#cbd5e1", "#ffffff"),
            detailStroke
          )}
        </g>
      ))}
    </g>
  );
}

function renderHmiDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke, label } = ctx;
  const padX = Math.max(8, w * 0.06);
  const padY = Math.max(8, h * 0.08);
  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="2"
        fill={pal(ctx, "#1e293b", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.8 : 0.95}
      />
      <rect
        x="3"
        y="3"
        width={w - 6}
        height={h - 6}
        rx="1.2"
        fill="none"
        stroke={dimStroke}
        strokeWidth="0.4"
      />
      {/* Area layar sentuh aktif */}
      <rect
        x={padX}
        y={padY}
        width={w - padX * 2}
        height={h - padY * 2 - 4}
        fill={pal(ctx, "#0f172a", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.6"
      />
      {/* Grafis layar HMI */}
      <rect
        x={padX + 4}
        y={padY + 4}
        width={w - padX * 2 - 8}
        height="10"
        fill={pal(ctx, "#1d4ed8", "#e2e8f0")}
        stroke={detailStroke}
        strokeWidth="0.3"
      />
      <text
        x={w / 2}
        y={h * 0.5}
        textAnchor="middle"
        fontSize={Math.max(5.5, Math.min(11, w * 0.055))}
        fontFamily="monospace"
        fontWeight="bold"
        fill={pal(ctx, "#38bdf8", "#0f172a")}
      >
        {label}
      </text>
      <circle
        cx={w - padX - 4}
        cy={h - padY / 2 - 1}
        r="1.8"
        fill={pal(ctx, "#22c55e", "#ffffff")}
        stroke={stroke}
        strokeWidth="0.35"
      />
    </g>
  );
}

function renderDoorPilotDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, dimStroke, label } = ctx;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.42;
  const cat = ctx.item.category;
  const model = ctx.item.specificModel || "";

  if (cat === "MAIN_SWITCH") {
    return (
      <g>
        <rect
          x="0.5"
          y="0.5"
          width={w - 1}
          height={h - 1}
          rx="1.5"
          fill={pal(ctx, "#facc15", "#ffffff")}
          stroke={stroke}
          strokeWidth={ctx.isSelected ? 1.8 : 0.9}
        />
        {[
          [4, 4],
          [w - 4, 4],
          [4, h - 4],
          [w - 4, h - 4],
        ].map(([sx, sy], idx) => (
          <circle
            key={idx}
            cx={sx}
            cy={sy}
            r="1.4"
            fill={pal(ctx, "#94a3b8", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.35"
          />
        ))}
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.68}
          fill={pal(ctx, "#dc2626", "#f8fafc")}
          stroke={stroke}
          strokeWidth="0.65"
        />
        <rect
          x={cx - r * 0.18}
          y={cy - r * 0.72}
          width={r * 0.36}
          height={r * 1.44}
          rx="1.2"
          transform={`rotate(-35 ${cx} ${cy})`}
          fill={pal(ctx, "#991b1b", "#ffffff")}
          stroke={stroke}
          strokeWidth="0.55"
        />
        <text
          x={cx}
          y={h - 2.2}
          textAnchor="middle"
          fontSize="3.6"
          fontFamily="monospace"
          fontWeight="bold"
          fill="#0f172a"
        >
          {label.slice(0, 8)}
        </text>
      </g>
    );
  }

  if (cat === "METER_DISPLAY") {
    return (
      <g>
        <rect
          x="0.5"
          y="0.5"
          width={w - 1}
          height={h - 1}
          rx="1.5"
          fill={pal(ctx, "#1e293b", "#ffffff")}
          stroke={stroke}
          strokeWidth={ctx.isSelected ? 1.7 : 0.85}
        />
        <rect
          x="4"
          y="4"
          width={w - 8}
          height={h * 0.45}
          fill={pal(ctx, "#020617", "#f8fafc")}
          stroke={detailStroke}
          strokeWidth="0.5"
        />
        <text
          x={cx}
          y={h * 0.34}
          textAnchor="middle"
          fontSize="6.8"
          fontFamily="monospace"
          fontWeight="bold"
          fill={pal(ctx, "#ef4444", "#0f172a")}
        >
          00.0
        </text>
        <text
          x={cx}
          y={h - 4}
          textAnchor="middle"
          fontSize="4"
          fontFamily="monospace"
          fontWeight="bold"
          fill={pal(ctx, "#f8fafc", "#0f172a")}
        >
          {getShortCode(ctx.item, 7)}
        </text>
      </g>
    );
  }

  if (cat === "TOWER_LAMP") {
    return (
      <g>
        <rect
          x={cx - r * 0.72}
          y="1"
          width={r * 1.44}
          height={h - 2}
          rx="2"
          fill={pal(ctx, "#1e293b", "#ffffff")}
          stroke={stroke}
          strokeWidth="0.7"
        />
        {[
          { y: h * 0.14, c: "#ef4444" },
          { y: h * 0.34, c: "#facc15" },
          { y: h * 0.54, c: "#22c55e" },
        ].map((tier, idx) => (
          <rect
            key={idx}
            x={cx - r * 0.6}
            y={tier.y}
            width={r * 1.2}
            height={h * 0.17}
            fill={pal(ctx, tier.c, "#ffffff")}
            stroke={stroke}
            strokeWidth="0.5"
          />
        ))}
        <text
          x={cx}
          y={h - 2}
          textAnchor="middle"
          fontSize="3.6"
          fontFamily="monospace"
          fontWeight="bold"
          fill={pal(ctx, "#f8fafc", "#0f172a")}
        >
          {getShortCode(ctx.item, 6)}
        </text>
      </g>
    );
  }

  let capColor = "#22c55e";
  if (cat === "EMERGENCY_STOP") capColor = "#dc2626";
  else if (model.includes("RED") || model.includes("STOP")) capColor = "#ef4444";
  else if (model.includes("YELLOW") || model.includes("RESET"))
    capColor = "#facc15";
  else if (model.includes("BLUE")) capColor = "#2563eb";
  else if (model.includes("WHITE")) capColor = "#f8fafc";
  else if (model.includes("BLACK")) capColor = "#1e293b";
  else if (model.includes("ORANGE")) capColor = "#f97316";

  return (
    <g>
      {/* Garis sumbu teknik */}
      <line
        x1="1"
        y1={cy}
        x2={w - 1}
        y2={cy}
        stroke={dimStroke}
        strokeWidth="0.35"
        strokeDasharray="3,1.5,0.8,1.5"
      />
      <line
        x1={cx}
        y1="1"
        x2={cx}
        y2={h - 1}
        stroke={dimStroke}
        strokeWidth="0.35"
        strokeDasharray="3,1.5,0.8,1.5"
      />

      {cat === "EMERGENCY_STOP" && (
        <circle
          cx={cx}
          cy={cy}
          r={r * 1.04}
          fill={pal(ctx, "#facc15", "#ffffff")}
          stroke={stroke}
          strokeWidth="0.7"
        />
      )}

      {/* Bezel luar */}
      <circle
        cx={cx}
        cy={cy}
        r={cat === "EMERGENCY_STOP" ? r * 0.78 : r * 0.92}
        fill={pal(ctx, "#475569", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.6 : 0.75}
      />

      {/* Wajah bagian dalam sesuai jenis pilot device */}
      {cat === "SELECTOR_SWITCH" ? (
        <>
          <circle
            cx={cx}
            cy={cy}
            r={r * 0.68}
            fill={pal(ctx, "#0f172a", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.5"
          />
          <rect
            x={cx - r * 0.16}
            y={cy - r * 0.76}
            width={r * 0.32}
            height={r * 1.52}
            rx="1"
            transform={`rotate(${model.includes("KEY") ? 0 : -28} ${cx} ${cy})`}
            fill={pal(ctx, "#cbd5e1", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.55"
          />
        </>
      ) : cat === "BUZZER" ? (
        <>
          <circle
            cx={cx}
            cy={cy}
            r={r * 0.72}
            fill={pal(ctx, "#1e293b", "#ffffff")}
            stroke={stroke}
            strokeWidth="0.5"
          />
          {[0.52, 0.32].map((f, idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={r * f}
              fill="none"
              stroke={detailStroke}
              strokeWidth="0.45"
              strokeDasharray="2,1.5"
            />
          ))}
        </>
      ) : (
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.68}
          fill={pal(ctx, capColor, "#ffffff")}
          stroke={stroke}
          strokeWidth="0.55"
        />
      )}

      <text
        x={cx}
        y={h - 1.2}
        textAnchor="middle"
        fontSize="3.4"
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {getShortCode(ctx.item, 7)}
      </text>
    </g>
  );
}

function renderFanDwg(ctx: DrawCtx) {
  const { w, h, stroke, dimStroke } = ctx;
  const nominal = Math.max(w, h);
  const fanSpec = getFanCutoutSpec(nominal);
  const scaleFactor = Math.min(w, h) / Math.max(1, fanSpec.nominalSizeMm);
  const cx = w / 2;
  const cy = h / 2;
  const rCutout = Math.min(
    (fanSpec.cutoutDiaMm / 2) * scaleFactor,
    Math.min(w, h) * 0.44
  );
  const rScrew = Math.max(1.2, (fanSpec.screwHoleDiaMm / 2) * scaleFactor);
  const hp = Math.min(fanSpec.halfPitchMm * scaleFactor, Math.min(w, h) * 0.44);

  if (ctx.isMono) {
    return (
      <g>
        <rect
          x="0.5"
          y="0.5"
          width={w - 1}
          height={h - 1}
          fill="#ffffff"
          stroke={stroke}
          strokeWidth="0.9"
          strokeDasharray="3,2"
        />
        <line
          x1={cx - rCutout - 4}
          y1={cy}
          x2={cx + rCutout + 4}
          y2={cy}
          stroke={dimStroke}
          strokeWidth="0.5"
          strokeDasharray="4,2,1,2"
        />
        <line
          x1={cx}
          y1={cy - rCutout - 4}
          x2={cx}
          y2={cy + rCutout + 4}
          stroke={dimStroke}
          strokeWidth="0.5"
          strokeDasharray="4,2,1,2"
        />
        <circle
          cx={cx}
          cy={cy}
          r={rCutout}
          fill="none"
          stroke={stroke}
          strokeWidth="1.2"
        />
        {[
          [-hp, -hp],
          [hp, -hp],
          [-hp, hp],
          [hp, hp],
        ].map(([dx, dy], idx) => (
          <circle
            key={idx}
            cx={cx + dx}
            cy={cy + dy}
            r={rScrew}
            fill="none"
            stroke={stroke}
            strokeWidth="0.8"
          />
        ))}
        <text
          x={cx}
          y={cy + 2.2}
          textAnchor="middle"
          fontSize={Math.max(4.5, Math.min(8, w * 0.08))}
          fontFamily="monospace"
          fontWeight="bold"
          fill="#0f172a"
        >
          Ø{fanSpec.cutoutDiaMm}
        </text>
      </g>
    );
  }

  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="2"
        fill="#1e293b"
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.8 : 0.95}
      />
      <circle
        cx={cx}
        cy={cy}
        r={rCutout}
        fill="#0f172a"
        stroke="#475569"
        strokeWidth="1"
      />
      {/* 7 bilah kipas impeller */}
      {Array.from({ length: 7 }).map((_, i) => (
        <ellipse
          key={i}
          cx={cx}
          cy={cy - rCutout * 0.54}
          rx={rCutout * 0.22}
          ry={rCutout * 0.42}
          transform={`rotate(${(i * 360) / 7} ${cx} ${cy})`}
          fill="#475569"
          stroke="#94a3b8"
          strokeWidth="0.4"
        />
      ))}
      <circle
        cx={cx}
        cy={cy}
        r={rCutout * 0.28}
        fill="#334155"
        stroke="#cbd5e1"
        strokeWidth="0.6"
      />
      {[
        [-hp, -hp],
        [hp, -hp],
        [-hp, hp],
        [hp, hp],
      ].map(([dx, dy], idx) => (
        <circle
          key={idx}
          cx={cx + dx}
          cy={cy + dy}
          r={rScrew}
          fill="#cbd5e1"
          stroke="#0f172a"
          strokeWidth="0.5"
        />
      ))}
    </g>
  );
}

function renderGenericIndustrialDwg(ctx: DrawCtx) {
  const { w, h, stroke, detailStroke, label } = ctx;
  return (
    <g>
      <rect
        x="0.5"
        y="0.5"
        width={w - 1}
        height={h - 1}
        rx="1"
        fill={pal(ctx, "#f1f5f9", "#ffffff")}
        stroke={stroke}
        strokeWidth={ctx.isSelected ? 1.7 : 0.85}
      />
      <rect
        x="2"
        y="2"
        width={w - 4}
        height={Math.min(7, h * 0.16)}
        fill={pal(ctx, "#cbd5e1", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.35"
      />
      <rect
        x="2"
        y={h - 2 - Math.min(7, h * 0.16)}
        width={w - 4}
        height={Math.min(7, h * 0.16)}
        fill={pal(ctx, "#cbd5e1", "#f8fafc")}
        stroke={detailStroke}
        strokeWidth="0.35"
      />
      <text
        x={w / 2}
        y={h / 2 + 1.5}
        textAnchor="middle"
        fontSize={Math.max(3.6, Math.min(6.2, w * 0.14))}
        fontFamily="monospace"
        fontWeight="bold"
        fill="#0f172a"
      >
        {label}
      </text>
      {w >= 26 && h >= 28 && (
        <text
          x={w / 2}
          y={h / 2 + 7.5}
          textAnchor="middle"
          fontSize="3.4"
          fontFamily="monospace"
          fill={pal(ctx, "#475569", "#334155")}
        >
          {Math.round(w)}×{Math.round(h)}
        </text>
      )}
    </g>
  );
}

export function CadDwg2DPartRenderer({
  item,
  mode,
  isSelected = false,
  bomNumber,
}: {
  item: PanelLayoutItem;
  mode: Cad2DRenderMode;
  isSelected?: boolean;
  bomNumber?: number;
}) {
  const w = Math.max(8, item.widthMm);
  const h = Math.max(8, item.heightMm);
  const isMono = mode === "CAD_2D";
  const ctx: DrawCtx = {
    item,
    w,
    h,
    isMono,
    isSelected,
    stroke: isSelected ? "#2563eb" : "#0f172a",
    detailStroke: isMono ? "#334155" : "#475569",
    dimStroke: isMono ? "#64748b" : "#94a3b8",
    label: getShortCode(item, w < 30 ? 7 : w < 55 ? 11 : 16),
  };

  const spec = item.specificModel || "";
  const cat = item.category;
  const hay = `${spec} ${item.partType || ""} ${item.partName || ""} ${item.name || ""}`;

  let content: React.ReactNode;

  if (cat === "FAN" || spec === "COOLING_FAN") {
    content = renderFanDwg(ctx);
  } else if (spec === "SERVO_DRIVE_E_DFAS" || /SERVO|E-DFAS|MR-J|MINAS|ASDA|INVERTER|VFD/i.test(hay)) {
    content = renderServoDriveDwg(ctx);
  } else if (spec.startsWith("PLC_") && spec !== "FX5_EXT") {
    content = renderPlcModularDwg(ctx);
  } else if (cat === "PLC" || /FX5U|FX3|CPU|PLC/i.test(hay)) {
    content = renderPlcCompactDwg(ctx);
  } else if (cat === "POWER_SUPPLY" || spec.includes("S8VK") || spec === "TRAFO_STEPDOWN") {
    content = renderPowerSupplyDwg(ctx);
  } else if (cat === "MCB") {
    content = renderMcbDwg(ctx);
  } else if (cat === "MCCB") {
    content = renderMccbDwg(ctx);
  } else if (cat === "CONTACTOR" || spec === "THERMAL_OVERLOAD" || /LRD|OVERLOAD|\bTOR\b|CONTACTOR|LC1D/i.test(hay)) {
    content = renderContactorOrTorDwg(ctx);
  } else if (cat === "SAFETY_RELAY" || /G9SA|G9SE|XPS|SAFETY RELAY/i.test(hay)) {
    content = renderSafetyRelayDwg(ctx);
  } else if (cat === "RELAY" || /MY2|MY4|G2R|PYF|RELAY/i.test(hay)) {
    content = renderRelayDwg(ctx);
  } else if (cat === "NOISE_FILTER" || /RSAL|RTEN|FILTER/i.test(hay)) {
    content = renderNoiseFilterDwg(ctx);
  } else if (cat === "HUB_SWITCH" || /MOXA|EDS-|SWITCH HUB/i.test(hay)) {
    content = renderHubSwitchDwg(ctx);
  } else if (cat === "TERMINAL" || spec === "DIN_STOPPER") {
    content = renderTerminalDwg(ctx);
  } else if (
    cat === "SOCKET_OUTLET" ||
    /UTICON|SOCKET|STOP KONTAK|SN[-\s]?0?16|FTK[-\s]?250/i.test(hay)
  ) {
    content = renderSocketOutletDwg(ctx);
  } else if (cat === "HMI") {
    content = renderHmiDwg(ctx);
  } else if (
    cat === "EMERGENCY_STOP" ||
    cat === "PUSH_BUTTON" ||
    cat === "SELECTOR_SWITCH" ||
    cat === "PILOT_LAMP" ||
    cat === "BUZZER" ||
    cat === "TOWER_LAMP" ||
    cat === "MAIN_SWITCH" ||
    cat === "METER_DISPLAY"
  ) {
    content = renderDoorPilotDwg(ctx);
  } else {
    content = renderGenericIndustrialDwg(ctx);
  }

  return (
    <g>
      {content}
      {renderBomBadge(w, bomNumber)}
    </g>
  );
}
