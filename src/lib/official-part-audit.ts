import {
  isNameplateOrEnclosureShell,
  isSensorOrFieldComponent,
  type ComponentCategory,
  type PanelComponentInput,
  type PanelLayoutItem,
} from "./panel-layout-template";
import {
  resolveOfficialPartAsset,
  type OfficialAssetResolution,
  type OfficialAssetStatus,
} from "./official-part-assets";

export type AuditPartLocation = "MAIN" | "HMI" | "OP_MOUNTING" | "PR_UNPLACED";

export interface OfficialAssetAuditRow {
  key: string;
  itemIds: string[];
  componentId?: string;
  location: AuditPartLocation;
  partType: string;
  partName: string;
  category: ComponentCategory | "PR_CATALOG";
  brand: string;
  widthMm: number;
  heightMm: number;
  qty: number;
  status: OfficialAssetStatus;
  has2dCad: boolean;
  hasPhoto: boolean;
  matchedAssetId: string | null;
  frontImagePath: string | null;
  cad2dPath: string | null;
  custom2dCadSvg: string | null;
  customPhotoUrl: string | null;
  sourceUrl: string | null;
  cadSourceUrl: string | null;
  portalUrl: string | null;
  portalBrandLabel: string;
  requiresLogin: boolean;
  noOfficialCadSite: boolean;
  missingReason: string | null;
  resolution: OfficialAssetResolution;
}

export interface OfficialAssetAuditSummary {
  totalCount: number;
  completeCount: number;
  partialCount: number;
  missingCount: number;
  missingPhotoCount: number;
  missingCadCount: number;
  rows: OfficialAssetAuditRow[];
  missingForPdf: OfficialAssetAuditRow[];
}

function normalizeAuditKey(partType: string, partName: string, location: string): string {
  const code = (partType || partName || "").trim().toUpperCase().replace(/\s+/g, " ");
  return `${location}::${code}`;
}

function normalizeTypeToken(partType?: string | null, partName?: string | null): string {
  return (partType || partName || "").trim().toUpperCase().replace(/\s+/g, " ");
}

const LOCATION_ORDER: Record<AuditPartLocation, number> = {
  MAIN: 0,
  HMI: 1,
  OP_MOUNTING: 2,
  PR_UNPLACED: 3,
};

const STATUS_ORDER: Record<OfficialAssetStatus, number> = {
  MISSING: 0,
  PARTIAL_PHOTO_ONLY: 1,
  PARTIAL_CAD_ONLY: 2,
  COMPLETE: 3,
};

export function auditPanelLayoutAssets(params: {
  mainItems?: PanelLayoutItem[];
  hmiItems?: PanelLayoutItem[];
  opMountingItems?: PanelLayoutItem[];
  prComponents?: PanelComponentInput[];
}): OfficialAssetAuditSummary {
  const rowMap = new Map<string, OfficialAssetAuditRow>();
  const placedComponentIds = new Set<string>();
  const placedTypeTokens = new Set<string>();

  const prBrandById = new Map<string, string>();
  const prBrandByType = new Map<string, string>();
  for (const pr of params.prComponents || []) {
    const supplier = pr.supplier?.trim() || "";
    if (pr.id && supplier) {
      prBrandById.set(pr.id, supplier);
    }
    const token = normalizeTypeToken(pr.partType, pr.partName);
    if (token && supplier) {
      prBrandByType.set(token, supplier);
    }
  }

  const processLayoutItems = (
    items: PanelLayoutItem[] | undefined,
    location: "MAIN" | "HMI" | "OP_MOUNTING"
  ) => {
    if (!items || items.length === 0) return;

    for (const item of items) {
      if (item.type !== "COMPONENT") continue;

      if (item.componentId) {
        placedComponentIds.add(item.componentId);
      }
      const token = normalizeTypeToken(item.partType, item.partName || item.name);
      if (token) {
        placedTypeTokens.add(token);
      }

      const partType = (item.partType || item.tagLabel || item.name || "").trim();
      const partName = (item.partName || item.name || item.partType || "").trim();
      const key = normalizeAuditKey(partType, partName, location);

      const hintedBrand =
        (item.componentId ? prBrandById.get(item.componentId) : undefined) ||
        prBrandByType.get(token);

      const res = resolveOfficialPartAsset({
        partType,
        partName,
        brand: hintedBrand,
        specificModel: item.specificModel,
        custom2dCadSvg: item.custom2dCadSvg,
        customPhotoUrl: item.customPhotoUrl,
      });

      const existing = rowMap.get(key);
      if (existing) {
        existing.qty += 1;
        existing.itemIds.push(item.id);
        // Jika salah satu instance punya custom upload, pertahankan aset terlengkap
        if (!existing.has2dCad && res.has2dCad) {
          existing.has2dCad = res.has2dCad;
          existing.custom2dCadSvg = res.custom2dCadSvg;
          existing.cad2dPath = res.cad2dPath;
        }
        if (!existing.hasPhoto && res.hasPhoto) {
          existing.hasPhoto = res.hasPhoto;
          existing.customPhotoUrl = res.customPhotoUrl;
          existing.frontImagePath = res.frontImagePath;
        }
        existing.status =
          existing.has2dCad && existing.hasPhoto
            ? "COMPLETE"
            : existing.hasPhoto
              ? "PARTIAL_PHOTO_ONLY"
              : existing.has2dCad
                ? "PARTIAL_CAD_ONLY"
                : "MISSING";
      } else {
        rowMap.set(key, {
          key,
          itemIds: [item.id],
          componentId: item.componentId,
          location,
          partType: partType || partName || "UNKNOWN",
          partName: partName || partType || "Komponen Panel",
          category: item.category,
          brand: res.brand,
          widthMm: Math.round(item.widthMm * 10) / 10,
          heightMm: Math.round(item.heightMm * 10) / 10,
          qty: 1,
          status: res.status,
          has2dCad: res.has2dCad,
          hasPhoto: res.hasPhoto,
          matchedAssetId: res.matchedAssetId,
          frontImagePath: res.customPhotoUrl || res.frontImagePath,
          cad2dPath: res.cad2dPath,
          custom2dCadSvg: res.custom2dCadSvg,
          customPhotoUrl: res.customPhotoUrl,
          sourceUrl: res.sourceUrl,
          cadSourceUrl: res.cadSourceUrl,
          portalUrl: res.portal.cadPortalUrl,
          portalBrandLabel: res.portal.brandLabel,
          requiresLogin: res.portal.requiresLogin,
          noOfficialCadSite: res.portal.noOfficialCadSite,
          missingReason: res.missingReason,
          resolution: res,
        });
      }
    }
  };

  processLayoutItems(params.mainItems, "MAIN");
  processLayoutItems(params.hmiItems, "HMI");
  processLayoutItems(params.opMountingItems, "OP_MOUNTING");

  // Sertakan part PR yang layak masuk panel namun belum ditaruh di layout
  for (const pr of params.prComponents || []) {
    if (isSensorOrFieldComponent(pr.partType, pr.partName, pr.kelompok)) continue;
    if (isNameplateOrEnclosureShell(pr.partType, pr.partName, pr.kelompok)) continue;

    const token = normalizeTypeToken(pr.partType, pr.partName);
    if (pr.id && placedComponentIds.has(pr.id)) continue;
    if (token && placedTypeTokens.has(token)) continue;

    const key = normalizeAuditKey(pr.partType, pr.partName, "PR_UNPLACED");
    const res = resolveOfficialPartAsset({
      partType: pr.partType,
      partName: pr.partName,
      brand: pr.supplier,
    });

    const existing = rowMap.get(key);
    if (existing) {
      existing.qty += Math.max(1, pr.qty || 1);
    } else {
      rowMap.set(key, {
        key,
        itemIds: [],
        componentId: pr.id,
        location: "PR_UNPLACED",
        partType: (pr.partType || pr.partName || "UNKNOWN").trim(),
        partName: (pr.partName || pr.partType || "Part PR").trim(),
        category: "PR_CATALOG",
        brand: res.brand,
        widthMm: 0,
        heightMm: 0,
        qty: Math.max(1, pr.qty || 1),
        status: res.status,
        has2dCad: res.has2dCad,
        hasPhoto: res.hasPhoto,
        matchedAssetId: res.matchedAssetId,
        frontImagePath: res.frontImagePath,
        cad2dPath: res.cad2dPath,
        custom2dCadSvg: res.custom2dCadSvg,
        customPhotoUrl: res.customPhotoUrl,
        sourceUrl: res.sourceUrl,
        cadSourceUrl: res.cadSourceUrl,
        portalUrl: res.portal.cadPortalUrl,
        portalBrandLabel: res.portal.brandLabel,
        requiresLogin: res.portal.requiresLogin,
        noOfficialCadSite: res.portal.noOfficialCadSite,
        missingReason: res.missingReason,
        resolution: res,
      });
    }
  }

  const rows = Array.from(rowMap.values()).sort((a, b) => {
    const sDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (sDiff !== 0) return sDiff;
    const lDiff = LOCATION_ORDER[a.location] - LOCATION_ORDER[b.location];
    if (lDiff !== 0) return lDiff;
    return a.partType.localeCompare(b.partType);
  });

  const completeCount = rows.filter((r) => r.status === "COMPLETE").length;
  const partialCount = rows.filter(
    (r) => r.status === "PARTIAL_PHOTO_ONLY" || r.status === "PARTIAL_CAD_ONLY"
  ).length;
  const missingCount = rows.filter((r) => r.status === "MISSING").length;
  const missingPhotoCount = rows.filter((r) => !r.hasPhoto).length;
  const missingCadCount = rows.filter((r) => !r.has2dCad).length;
  const missingForPdf = rows.filter((r) => !r.has2dCad || !r.hasPhoto);

  return {
    totalCount: rows.length,
    completeCount,
    partialCount,
    missingCount,
    missingPhotoCount,
    missingCadCount,
    rows,
    missingForPdf,
  };
}
