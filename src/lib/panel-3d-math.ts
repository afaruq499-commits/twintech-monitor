import type { PanelLayoutItem } from "./panel-layout-template";

export interface ComponentExtrusionSpec {
  zBaseMm: number;
  zHeightMm: number;
  rearDepthMm: number;
  shape: "BOX" | "ROUND_DOOR" | "DUCT" | "RAIL";
  bodyColor: string;
  sideColor: string;
  topColor: string;
  faceBg: string;
}

export interface Camera3DState {
  pitchDeg: number;
  yawDeg: number;
  zoom: number;
  panX: number;
  panY: number;
}

export const CAMERA_3D_PRESETS: Record<
  "ISO_RIGHT" | "ISO_LEFT" | "FRONT" | "TOP" | "SIDE_RIGHT",
  Omit<Camera3DState, "panX" | "panY">
> = {
  ISO_RIGHT: { pitchDeg: 22, yawDeg: -32, zoom: 0.72 },
  ISO_LEFT: { pitchDeg: 22, yawDeg: 32, zoom: 0.72 },
  FRONT: { pitchDeg: 4, yawDeg: 0, zoom: 0.82 },
  TOP: { pitchDeg: 58, yawDeg: -10, zoom: 0.68 },
  SIDE_RIGHT: { pitchDeg: 14, yawDeg: -68, zoom: 0.7 },
};

function parseDuctDepthMm(profileSize?: string): number {
  if (!profileSize) return 60;
  const parts = profileSize.toLowerCase().split("x");
  const d = Number(parts[1]);
  return Number.isFinite(d) && d >= 20 && d <= 120 ? d : 60;
}

/**
 * Menghitung elevasi Z dasar (zBaseMm), tinggi ekstrusi depan (zHeightMm),
 * serta kedalaman bodi belakang pintu (rearDepthMm) dalam milimeter 1:1
 * agar setiap komponen tampil dengan proporsi fisik 3D nyata.
 */
export function getComponentExtrusionHeightMm(
  item: Pick<PanelLayoutItem, "type" | "category" | "specificModel" | "profileSize" | "widthMm">
): ComponentExtrusionSpec {
  if (item.type === "DIN_RAIL") {
    return {
      zBaseMm: 0,
      zHeightMm: 8,
      rearDepthMm: 0,
      shape: "RAIL",
      bodyColor: "#cbd5e1",
      sideColor: "#64748b",
      topColor: "#e2e8f0",
      faceBg: "#cbd5e1",
    };
  }

  if (item.type === "DUCT_HORIZONTAL" || item.type === "DUCT_VERTICAL") {
    const depth = parseDuctDepthMm(item.profileSize);
    return {
      zBaseMm: 0,
      zHeightMm: depth,
      rearDepthMm: 0,
      shape: "DUCT",
      bodyColor: "#475569",
      sideColor: "#334155",
      topColor: "#64748b",
      faceBg: "#475569",
    };
  }

  if (item.specificModel === "PLC_BASE_RACK") {
    return {
      zBaseMm: 0,
      zHeightMm: 14,
      rearDepthMm: 0,
      shape: "BOX",
      bodyColor: "#334155",
      sideColor: "#1e293b",
      topColor: "#475569",
      faceBg: "#334155",
    };
  }

  if (item.specificModel === "SERVO_DRIVE_E_DFAS") {
    return {
      zBaseMm: 8,
      zHeightMm: 148,
      rearDepthMm: 0,
      shape: "BOX",
      bodyColor: "#0f172a",
      sideColor: "#1e293b",
      topColor: "#334155",
      faceBg: "#0f172a",
    };
  }

  switch (item.category) {
    case "PLC":
      return {
        zBaseMm: item.specificModel?.startsWith("PLC_") ? 14 : 8,
        zHeightMm: item.specificModel?.startsWith("PLC_") ? 88 : 82,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: item.specificModel?.startsWith("PLC_") ? "#1e293b" : "#f8fafc",
        sideColor: "#334155",
        topColor: "#475569",
        faceBg: item.specificModel?.startsWith("PLC_") ? "#1e293b" : "#f8fafc",
      };

    case "POWER_SUPPLY":
      return {
        zBaseMm: 8,
        zHeightMm: 105,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#1e293b",
        sideColor: "#0f172a",
        topColor: "#475569",
        faceBg: "#1e293b",
      };

    case "MCCB":
      return {
        zBaseMm: 0,
        zHeightMm: 76,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#f1f5f9",
        sideColor: "#94a3b8",
        topColor: "#cbd5e1",
        faceBg: "#f8fafc",
      };

    case "MCB":
      return {
        zBaseMm: 8,
        zHeightMm: 70,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#ffffff",
        sideColor: "#cbd5e1",
        topColor: "#e2e8f0",
        faceBg: "#ffffff",
      };

    case "CONTACTOR":
      return {
        zBaseMm: 8,
        zHeightMm: 84,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#1e293b",
        sideColor: "#0f172a",
        topColor: "#475569",
        faceBg: "#f8fafc",
      };

    case "SAFETY_RELAY":
      return {
        zBaseMm: 8,
        zHeightMm: 72,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#facc15",
        sideColor: "#ca8a04",
        topColor: "#fde047",
        faceBg: "#facc15",
      };

    case "RELAY":
      if (
        item.specificModel === "RELAY_SOCKET_SLIM" ||
        item.specificModel === "RELAY_SOCKET_STD"
      ) {
        return {
          zBaseMm: 8,
          zHeightMm: 22,
          rearDepthMm: 0,
          shape: "BOX",
          bodyColor: "#1e293b",
          sideColor: "#0f172a",
          topColor: "#334155",
          faceBg: "#1e293b",
        };
      }
      return {
        zBaseMm: 8,
        zHeightMm: 62,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#0284c7",
        sideColor: "#0369a1",
        topColor: "#38bdf8",
        faceBg: "#0f172a",
      };

    case "NOISE_FILTER":
      return {
        zBaseMm: 0,
        zHeightMm: 46,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#cbd5e1",
        sideColor: "#64748b",
        topColor: "#e2e8f0",
        faceBg: "#e2e8f0",
      };

    case "HUB_SWITCH":
      return {
        zBaseMm: 8,
        zHeightMm: 78,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#1e293b",
        sideColor: "#0f172a",
        topColor: "#334155",
        faceBg: "#1e293b",
      };

    case "TERMINAL":
      return {
        zBaseMm: 8,
        zHeightMm: 42,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#94a3b8",
        sideColor: "#475569",
        topColor: "#cbd5e1",
        faceBg: "#e2e8f0",
      };

    case "SOCKET_OUTLET":
      return {
        zBaseMm: 4,
        zHeightMm: 42,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#f8fafc",
        sideColor: "#cbd5e1",
        topColor: "#e2e8f0",
        faceBg: "#ffffff",
      };

    case "HMI":
      return {
        zBaseMm: 0,
        zHeightMm: 10,
        rearDepthMm: 46,
        shape: "BOX",
        bodyColor: "#0f172a",
        sideColor: "#334155",
        topColor: "#475569",
        faceBg: "#0f172a",
      };

    case "EMERGENCY_STOP":
      return {
        zBaseMm: 0,
        zHeightMm: 34,
        rearDepthMm: 32,
        shape: "ROUND_DOOR",
        bodyColor: "#dc2626",
        sideColor: "#991b1b",
        topColor: "#ef4444",
        faceBg: "transparent",
      };

    case "SELECTOR_SWITCH":
      return {
        zBaseMm: 0,
        zHeightMm: 26,
        rearDepthMm: 30,
        shape: "ROUND_DOOR",
        bodyColor: "#1e293b",
        sideColor: "#0f172a",
        topColor: "#475569",
        faceBg: "transparent",
      };

    case "MAIN_SWITCH":
      return {
        zBaseMm: 0,
        zHeightMm: 38,
        rearDepthMm: 35,
        shape: "BOX",
        bodyColor: "#facc15",
        sideColor: "#a16207",
        topColor: "#fde047",
        faceBg: "#facc15",
      };

    case "PUSH_BUTTON":
    case "PILOT_LAMP":
    case "BUZZER":
      return {
        zBaseMm: 0,
        zHeightMm: 16,
        rearDepthMm: 30,
        shape: "ROUND_DOOR",
        bodyColor: "#475569",
        sideColor: "#334155",
        topColor: "#94a3b8",
        faceBg: "transparent",
      };

    case "TOWER_LAMP":
      return {
        zBaseMm: 0,
        zHeightMm: 52,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#1e293b",
        sideColor: "#0f172a",
        topColor: "#334155",
        faceBg: "#1e293b",
      };

    case "FAN":
      return {
        zBaseMm: 0,
        zHeightMm: 34,
        rearDepthMm: 12,
        shape: "BOX",
        bodyColor: "#1e293b",
        sideColor: "#0f172a",
        topColor: "#334155",
        faceBg: "#1e293b",
      };

    case "METER_DISPLAY":
      return {
        zBaseMm: 0,
        zHeightMm: 14,
        rearDepthMm: 62,
        shape: "BOX",
        bodyColor: "#1e293b",
        sideColor: "#0f172a",
        topColor: "#334155",
        faceBg: "#1e293b",
      };

    case "ACCESSORY":
      return {
        zBaseMm: 6,
        zHeightMm: 22,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: item.specificModel === "DIN_STOPPER" ? "#64748b" : "#d97706",
        sideColor: item.specificModel === "DIN_STOPPER" ? "#334155" : "#92400e",
        topColor: item.specificModel === "DIN_STOPPER" ? "#94a3b8" : "#f59e0b",
        faceBg: item.specificModel === "DIN_STOPPER" ? "#64748b" : "#d97706",
      };

    default:
      return {
        zBaseMm: 4,
        zHeightMm: 32,
        rearDepthMm: 0,
        shape: "BOX",
        bodyColor: "#cbd5e1",
        sideColor: "#64748b",
        topColor: "#e2e8f0",
        faceBg: "#ffffff",
      };
  }
}

/**
 * Mengonversi pergeseran kursor layar (dxPx, dyPx) menjadi pergeseran bidang XY panel (mm)
 * sesuai rotasi CSS 3D `rotateX(pitchDeg) rotateY(yawDeg)` dan skala zoom kamera.
 */
export function projectScreenDeltaToPanelPlane(
  dxPx: number,
  dyPx: number,
  camera: Pick<Camera3DState, "pitchDeg" | "yawDeg" | "zoom">
): { dxMm: number; dyMm: number } {
  const safeZoom = Math.max(0.15, camera.zoom || 1);
  const alpha = (camera.pitchDeg * Math.PI) / 180;
  const beta = (camera.yawDeg * Math.PI) / 180;

  const rawCosB = Math.cos(beta);
  const cosB =
    Math.abs(rawCosB) < 0.25 ? (rawCosB >= 0 ? 0.25 : -0.25) : rawCosB;

  const rawCosA = Math.cos(alpha);
  const cosA =
    Math.abs(rawCosA) < 0.25 ? (rawCosA >= 0 ? 0.25 : -0.25) : rawCosA;

  const sinA = Math.sin(alpha);
  const sinB = Math.sin(beta);

  // Matriks proyeksi layar:
  // dxScreen = zoom * cosB * vx
  // dyScreen = zoom * (sinA * sinB * vx + cosA * vy)
  const vx = dxPx / (safeZoom * cosB);
  const vy = (dyPx / safeZoom - sinA * sinB * vx) / cosA;

  return {
    dxMm: vx,
    dyMm: vy,
  };
}
