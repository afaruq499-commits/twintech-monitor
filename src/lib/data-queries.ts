import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import {
  ARRIVED_PURCHASE_STATUSES,
  COMPONENT_DEPENDENT_WORK_TYPES,
  type ComponentImportStatus,
  type PrStatus,
  type ProjectPriority,
  type ProjectStatus,
  type PurchaseStatus,
  type ScheduleCellStatus,
  type WorkType,
} from "@/lib/constants";
import { addDaysIso, todayIsoLocal, toIsoDateStr } from "@/lib/date-utils";
import {
  findProposedDelays,
  type ConflictSettings,
  type ScheduledWorkEntry,
} from "@/lib/schedule";
import { rankProjectPriorities } from "@/lib/priority/score";
import {
  computeChecklistProgress,
  deriveChecklistDetection,
  parseFileChecklistJson,
  PROJECT_CHECKLIST_KEYS,
  type ProjectChecklistKey,
} from "@/lib/project-checklist";
import {
  extractJobdeskTasksForDate,
  parseJobdeskPlanJson,
} from "@/lib/jobdesk-plan";

export interface AppSettingsDTO extends ConflictSettings {
  namaPerusahaan: string;
  alamatPerusahaan: string;
  telpPerusahaan: string;
  faxPerusahaan: string;
  logoBase64: string | null;
}

export interface ProjectPresenceFlags {
  id: string;
  hasPlcAddresses: boolean;
  hasFlowchart: boolean;
  hasWiringPdf: boolean;
  hasPlcProgram: boolean;
  hasHmiProgram: boolean;
  hasGambar: boolean;
  shortGambarUrl: string | null;
}

/**
 * Mengambil status keberadaan berkas & JSON besar proyek langsung di PostgreSQL
 * tanpa menarik muatan teks Base64 / JSON multi-megabyte melalui jaringan.
 */
export async function getProjectPresenceFlagsMap(): Promise<
  Map<string, ProjectPresenceFlags>
> {
  try {
    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        hasPlcAddresses: boolean;
        hasFlowchart: boolean;
        hasWiringPdf: boolean;
        hasPlcProgram: boolean;
        hasHmiProgram: boolean;
        hasGambar: boolean;
        shortGambarUrl: string | null;
      }>
    >`
      SELECT
        id,
        (plc_addresses_json IS NOT NULL AND length(btrim(plc_addresses_json)) > 2 AND btrim(plc_addresses_json) <> '[]') AS "hasPlcAddresses",
        (flow_sequence_json IS NOT NULL AND length(btrim(flow_sequence_json)) > 2) AS "hasFlowchart",
        (wiring_diagram_pdf_url IS NOT NULL AND wiring_diagram_pdf_url <> '') AS "hasWiringPdf",
        (plc_program_file_url IS NOT NULL AND plc_program_file_url <> '') AS "hasPlcProgram",
        (hmi_program_file_url IS NOT NULL AND hmi_program_file_url <> '') AS "hasHmiProgram",
        (gambar_url IS NOT NULL AND gambar_url <> '') AS "hasGambar",
        CASE
          WHEN gambar_url IS NOT NULL AND gambar_url <> '' AND gambar_url NOT LIKE 'data:%'
            THEN gambar_url
          ELSE NULL
        END AS "shortGambarUrl"
      FROM projects
    `;

    const map = new Map<string, ProjectPresenceFlags>();
    for (const r of rows) {
      map.set(r.id, {
        id: r.id,
        hasPlcAddresses: Boolean(r.hasPlcAddresses),
        hasFlowchart: Boolean(r.hasFlowchart),
        hasWiringPdf: Boolean(r.hasWiringPdf),
        hasPlcProgram: Boolean(r.hasPlcProgram),
        hasHmiProgram: Boolean(r.hasHmiProgram),
        hasGambar: Boolean(r.hasGambar),
        shortGambarUrl: r.shortGambarUrl ?? null,
      });
    }
    return map;
  } catch {
    return new Map<string, ProjectPresenceFlags>();
  }
}

export interface ProjectDetailPresenceFlags {
  id: string;
  hasPlcAddresses: boolean;
  hasFlowchart: boolean;
  hasPanelLayout: boolean;
  hasPanelMain: boolean;
  hasPanelHmi: boolean;
  hasWiringPdf: boolean;
  hasPlcProgram: boolean;
  hasHmiProgram: boolean;
  hasGambar: boolean;
  shortGambarUrl: string | null;
  shortWiringPdfUrl: string | null;
  shortPlcProgramUrl: string | null;
  shortHmiProgramUrl: string | null;
}

/**
 * Mengambil flag keberadaan berkas & JSON besar untuk satu proyek langsung di PostgreSQL
 * tanpa mengunduh kolom TEXT/Base64 multi-megabyte pada render awal Detail Proyek.
 */
export async function getProjectDetailPresenceFlags(
  projectId: string
): Promise<ProjectDetailPresenceFlags | null> {
  try {
    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        hasPlcAddresses: boolean;
        hasFlowchart: boolean;
        hasPanelLayout: boolean;
        hasPanelMain: boolean;
        hasPanelHmi: boolean;
        hasWiringPdf: boolean;
        hasPlcProgram: boolean;
        hasHmiProgram: boolean;
        hasGambar: boolean;
        shortGambarUrl: string | null;
        shortWiringPdfUrl: string | null;
        shortPlcProgramUrl: string | null;
        shortHmiProgramUrl: string | null;
      }>
    >`
      SELECT
        id,
        (plc_addresses_json IS NOT NULL AND length(btrim(plc_addresses_json)) > 2 AND btrim(plc_addresses_json) <> '[]') AS "hasPlcAddresses",
        (flow_sequence_json IS NOT NULL AND length(btrim(flow_sequence_json)) > 2) AS "hasFlowchart",
        (panel_layout_json IS NOT NULL AND length(btrim(panel_layout_json)) > 2) AS "hasPanelLayout",
        (panel_layout_json IS NOT NULL AND length(btrim(panel_layout_json)) > 2 AND (left(btrim(panel_layout_json), 2) = '[{' OR panel_layout_json LIKE '%"items":[{%')) AS "hasPanelMain",
        (panel_layout_json IS NOT NULL AND panel_layout_json LIKE '%"hmi"%' AND panel_layout_json LIKE '%"items":[{%') AS "hasPanelHmi",
        (wiring_diagram_pdf_url IS NOT NULL AND wiring_diagram_pdf_url <> '') AS "hasWiringPdf",
        (plc_program_file_url IS NOT NULL AND plc_program_file_url <> '') AS "hasPlcProgram",
        (hmi_program_file_url IS NOT NULL AND hmi_program_file_url <> '') AS "hasHmiProgram",
        (gambar_url IS NOT NULL AND gambar_url <> '') AS "hasGambar",
        CASE
          WHEN gambar_url IS NOT NULL AND gambar_url <> '' AND gambar_url NOT LIKE 'data:%'
            THEN gambar_url
          ELSE NULL
        END AS "shortGambarUrl",
        CASE
          WHEN wiring_diagram_pdf_url IS NOT NULL AND wiring_diagram_pdf_url <> '' AND wiring_diagram_pdf_url NOT LIKE 'data:%'
            THEN wiring_diagram_pdf_url
          ELSE NULL
        END AS "shortWiringPdfUrl",
        CASE
          WHEN plc_program_file_url IS NOT NULL AND plc_program_file_url <> '' AND plc_program_file_url NOT LIKE 'data:%'
            THEN plc_program_file_url
          ELSE NULL
        END AS "shortPlcProgramUrl",
        CASE
          WHEN hmi_program_file_url IS NOT NULL AND hmi_program_file_url <> '' AND hmi_program_file_url NOT LIKE 'data:%'
            THEN hmi_program_file_url
          ELSE NULL
        END AS "shortHmiProgramUrl"
      FROM projects
      WHERE id = ${projectId}
      LIMIT 1
    `;

    const r = rows[0];
    if (!r) return null;

    return {
      id: r.id,
      hasPlcAddresses: Boolean(r.hasPlcAddresses),
      hasFlowchart: Boolean(r.hasFlowchart),
      hasPanelLayout: Boolean(r.hasPanelLayout),
      hasPanelMain: Boolean(r.hasPanelMain),
      hasPanelHmi: Boolean(r.hasPanelHmi),
      hasWiringPdf: Boolean(r.hasWiringPdf),
      hasPlcProgram: Boolean(r.hasPlcProgram),
      hasHmiProgram: Boolean(r.hasHmiProgram),
      hasGambar: Boolean(r.hasGambar),
      shortGambarUrl: r.shortGambarUrl ?? null,
      shortWiringPdfUrl: r.shortWiringPdfUrl ?? null,
      shortPlcProgramUrl: r.shortPlcProgramUrl ?? null,
      shortHmiProgramUrl: r.shortHmiProgramUrl ?? null,
    };
  } catch {
    return null;
  }
}

const getAppSettingsCached = unstable_cache(
  async (): Promise<AppSettingsDTO> => {
    let row = await prisma.setting.findUnique({ where: { id: "default" } });
    if (!row) {
      row = await prisma.setting.create({
        data: {
          id: "default",
          kapasitasPerHari: 1,
          jenisDikecualikan: JSON.stringify(["MEETING"]),
          namaPerusahaan: "PT. Twintech Precision",
          alamatPerusahaan:
            "Multiguna 1, Jl. Mahoni 1 No. 9 Lippo Cikarang 17550, Indonesia",
          telpPerusahaan: "+62 (21) 89902228",
          faxPerusahaan: "+62 (21) 89902229",
        },
      });
    }

    let jenisDikecualikan: WorkType[] = ["MEETING"];
    try {
      const parsed = JSON.parse(row.jenisDikecualikan);
      if (Array.isArray(parsed)) jenisDikecualikan = parsed as WorkType[];
    } catch {
      jenisDikecualikan = ["MEETING"];
    }

    return {
      kapasitasPerHari: row.kapasitasPerHari,
      jenisDikecualikan,
      namaPerusahaan: row.namaPerusahaan,
      alamatPerusahaan: row.alamatPerusahaan,
      telpPerusahaan: row.telpPerusahaan,
      faxPerusahaan: row.faxPerusahaan,
      logoBase64: row.logoBase64,
    };
  },
  ["app-settings-default"],
  { revalidate: 300, tags: ["app-settings"] }
);

export async function getAppSettings(): Promise<AppSettingsDTO> {
  return getAppSettingsCached();
}

export async function getAllScheduledEntries(): Promise<ScheduledWorkEntry[]> {
  const cells = await prisma.scheduleCell.findMany({
    select: {
      id: true,
      workItemId: true,
      tanggal: true,
      status: true,
      workItem: {
        select: {
          judul: true,
          jenis: true,
          bolehParalel: true,
          laneId: true,
          lane: {
            select: {
              nama: true,
              projectId: true,
              project: {
                select: {
                  nama: true,
                  bolehParalel: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { tanggal: "asc" },
  });

  return cells.map((c) => ({
    cellId: c.id,
    workItemId: c.workItemId,
    judul: c.workItem.judul,
    jenis: c.workItem.jenis as WorkType,
    bolehParalel: c.workItem.bolehParalel,
    projectBolehParalel: c.workItem.lane.project.bolehParalel,
    projectId: c.workItem.lane.projectId,
    projectNama: c.workItem.lane.project.nama,
    laneId: c.workItem.laneId,
    laneNama: c.workItem.lane.nama,
    tanggal: toIsoDateStr(c.tanggal)!,
    status: c.status as ScheduleCellStatus,
  }));
}

/**
 * Daftar proyek super-ringan tanpa memuat nested lanes/cells ataupun berkas Base64.
 * Cocok untuk halaman Buat PR, Import PR, Import Schedule, dan AI Sizing.
 */
export async function getProjectsBasicList() {
  const projects = await prisma.project.findMany({
    select: {
      id: true,
      kode: true,
      nama: true,
      client: true,
      pic: true,
      komponenInti: true,
      components: {
        where: { statusImport: { not: "HILANG_DI_REVISI" } },
        select: { id: true },
      },
      _count: {
        select: { lanes: true },
      },
    },
    orderBy: [{ updatedAt: "desc" }],
  });

  return projects.map((p) => ({
    id: p.id,
    kode: p.kode,
    nama: p.nama,
    client: p.client,
    pic: p.pic,
    komponenInti: p.komponenInti,
    totalComponents: p.components.length,
    lanesCount: p._count.lanes,
  }));
}

export async function getProjectsOverview() {
  const [projects, flagsMap] = await Promise.all([
    prisma.project.findMany({
      select: {
        id: true,
        kode: true,
        nama: true,
        client: true,
        komponenInti: true,
        deskripsi: true,
        tanggalMulai: true,
        deadline: true,
        prioritas: true,
        tipeProyek: true,
        status: true,
        prStatus: true,
        catatan: true,
        warna: true,
        pic: true,
        bolehParalel: true,
        urutanManual: true,
        wiringDiagramPdfName: true,
        plcProgramFileName: true,
        hmiProgramFileName: true,
        fileChecklistJson: true,
        updatedAt: true,
        components: {
          select: {
            id: true,
            statusPembelian: true,
            statusImport: true,
            perluDicek: true,
          },
        },
        lanes: {
          select: {
            id: true,
            nama: true,
            tanggalMulai: true,
            jumlahHari: true,
            workItems: {
              select: {
                scheduleCells: {
                  select: { id: true },
                },
              },
            },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
    getProjectPresenceFlagsMap(),
  ]);

  return projects.map((p) => {
    const activeComps = p.components.filter(
      (c) => c.statusImport !== "HILANG_DI_REVISI"
    );
    const totalComponents = activeComps.length;
    const arrivedComponents = activeComps.filter((c) =>
      ARRIVED_PURCHASE_STATUSES.includes(c.statusPembelian as PurchaseStatus)
    ).length;
    const checkCount = activeComps.filter((c) => c.perluDicek).length;

    const scheduledCellsCount = p.lanes.reduce(
      (sum, l) =>
        sum + l.workItems.reduce((ws, w) => ws + w.scheduleCells.length, 0),
      0
    );

    const flags = flagsMap.get(p.id);
    const checklistProgress = computeChecklistProgress(
      parseFileChecklistJson(p.fileChecklistJson),
      deriveChecklistDetection({
        prStatus: p.prStatus,
        componentsCount: totalComponents,
        lanesCount: p.lanes.length,
        scheduleCellsCount: scheduledCellsCount,
        wiringDiagramPdfName: p.wiringDiagramPdfName,
        plcProgramFileName: p.plcProgramFileName,
        hmiProgramFileName: p.hmiProgramFileName,
        hasPlcAddressesOverride: flags?.hasPlcAddresses ?? false,
        hasFlowchartOverride: flags?.hasFlowchart ?? false,
        hasWiringPdfOverride: flags?.hasWiringPdf ?? false,
        hasPlcProgramOverride: flags?.hasPlcProgram ?? false,
        hasHmiProgramOverride: flags?.hasHmiProgram ?? false,
      })
    );

    const lazyGambarUrl = flags?.shortGambarUrl
      ? flags.shortGambarUrl
      : flags?.hasGambar
        ? `/api/projects/${p.id}/image?v=${p.updatedAt.getTime()}`
        : null;

    return {
      id: p.id,
      kode: p.kode,
      nama: p.nama,
      client: p.client,
      komponenInti: p.komponenInti,
      deskripsi: p.deskripsi,
      tanggalMulai: toIsoDateStr(p.tanggalMulai),
      deadline: toIsoDateStr(p.deadline),
      prioritas: p.prioritas as ProjectPriority,
      tipeProyek: p.tipeProyek ?? "AUTOMATION_KECIL",
      status: p.status as ProjectStatus,
      prStatus: p.prStatus as PrStatus,
      catatan: p.catatan,
      warna: p.warna,
      pic: p.pic,
      bolehParalel: p.bolehParalel,
      urutanManual: p.urutanManual,
      gambarUrl: lazyGambarUrl,
      flowSequenceJson: null,
      wiringDiagramPdfUrl: null,
      wiringDiagramPdfName: p.wiringDiagramPdfName,
      totalComponents,
      arrivedComponents,
      checkCount,
      progressPct: checklistProgress.progressPct,
      checklistCompletedCount: checklistProgress.completedCount,
      checklistTotalCount: checklistProgress.totalCount,
      lanesCount: p.lanes.length,
      scheduledCellsCount,
      lanes: p.lanes.map((l) => ({
        id: l.id,
        nama: l.nama,
        tanggalMulai: toIsoDateStr(l.tanggalMulai)!,
        jumlahHari: l.jumlahHari,
      })),
    };
  });
}

export async function getProjectDetail(projectId: string) {
  const [p, components, prImports, lanes, flags] = await Promise.all([
    prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        kode: true,
        nama: true,
        client: true,
        komponenInti: true,
        deskripsi: true,
        tanggalMulai: true,
        deadline: true,
        prioritas: true,
        tipeProyek: true,
        status: true,
        prStatus: true,
        catatan: true,
        warna: true,
        pic: true,
        bolehParalel: true,
        urutanManual: true,
        wiringDiagramPdfName: true,
        plcProgramFileName: true,
        plcProgramFileSize: true,
        hmiProgramFileName: true,
        hmiProgramFileSize: true,
        fileChecklistJson: true,
        updatedAt: true,
      },
    }),
    prisma.component.findMany({
      where: { projectId },
      orderBy: [{ urutan: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        projectId: true,
        urutan: true,
        kelompok: true,
        noPr: true,
        partType: true,
        partName: true,
        supplier: true,
        qty: true,
        unit: true,
        catatanPr: true,
        tanggalPakai: true,
        hargaSatuan: true,
        hargaRaw: true,
        total: true,
        statusPembelian: true,
        estimasiTiba: true,
        perluDicek: true,
        alasanDicek: true,
        statusImport: true,
        catatan: true,
      },
    }),
    prisma.prImport.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        namaFile: true,
        tanggalRevisi: true,
        mode: true,
        createdAt: true,
      },
    }),
    prisma.lane.findMany({
      where: { projectId },
      orderBy: [{ urutan: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        projectId: true,
        urutan: true,
        nama: true,
        subjudul: true,
        tanggalMulai: true,
        jumlahHari: true,
        deadline: true,
        pic: true,
        workItems: {
          orderBy: { urutan: "asc" },
          select: {
            id: true,
            laneId: true,
            urutan: true,
            jenis: true,
            judul: true,
            bolehParalel: true,
            pic: true,
            deadline: true,
            components: {
              select: { componentId: true },
            },
            subScopes: {
              orderBy: { urutan: "asc" },
              select: {
                id: true,
                urutan: true,
                judul: true,
                details: {
                  orderBy: { urutan: "asc" },
                  select: {
                    id: true,
                    urutan: true,
                    teks: true,
                  },
                },
              },
            },
            scheduleCells: {
              orderBy: { tanggal: "asc" },
              select: {
                id: true,
                workItemId: true,
                tanggal: true,
                status: true,
                warnaCustom: true,
                catatan: true,
                delayDikonfirmasi: true,
              },
            },
          },
        },
      },
    }),
    getProjectDetailPresenceFlags(projectId),
  ]);

  if (!p) return null;

  const versionTag = p.updatedAt ? p.updatedAt.getTime() : 0;
  const hasGambar = flags?.hasGambar ?? false;
  const hasPlcAddresses = flags?.hasPlcAddresses ?? false;
  const hasFlowchart = flags?.hasFlowchart ?? false;
  const hasPanelLayout = flags?.hasPanelLayout ?? false;
  const hasPanelMain = flags?.hasPanelMain ?? false;
  const hasPanelHmi = flags?.hasPanelHmi ?? false;
  const hasWiringPdf = flags?.hasWiringPdf ?? false;
  const hasPlcProgram = flags?.hasPlcProgram ?? false;
  const hasHmiProgram = flags?.hasHmiProgram ?? false;

  const gambarUrl = hasGambar
    ? flags?.shortGambarUrl ?? `/api/projects/${p.id}/image?v=${versionTag}`
    : null;
  const wiringDiagramPdfUrl = hasWiringPdf
    ? flags?.shortWiringPdfUrl ??
      `/api/projects/${p.id}/asset?type=wiring_pdf&v=${versionTag}`
    : null;
  const plcProgramFileUrl = hasPlcProgram
    ? flags?.shortPlcProgramUrl ??
      `/api/projects/${p.id}/asset?type=plc_program&download=1&v=${versionTag}`
    : null;
  const hmiProgramFileUrl = hasHmiProgram
    ? flags?.shortHmiProgramUrl ??
      `/api/projects/${p.id}/asset?type=hmi_program&download=1&v=${versionTag}`
    : null;

  return {
    id: p.id,
    kode: p.kode,
    nama: p.nama,
    client: p.client,
    komponenInti: p.komponenInti,
    deskripsi: p.deskripsi,
    tanggalMulai: toIsoDateStr(p.tanggalMulai),
    deadline: toIsoDateStr(p.deadline),
    prioritas: p.prioritas as ProjectPriority,
    tipeProyek: p.tipeProyek ?? "AUTOMATION_KECIL",
    status: p.status as ProjectStatus,
    prStatus: p.prStatus as PrStatus,
    catatan: p.catatan,
    warna: p.warna,
    pic: p.pic,
    bolehParalel: p.bolehParalel,
    urutanManual: p.urutanManual,
    plcAddressesJson: null as string | null,
    gambarUrl,
    flowSequenceJson: null as string | null,
    wiringDiagramPdfUrl,
    wiringDiagramPdfName: p.wiringDiagramPdfName,
    plcProgramFileUrl,
    plcProgramFileName: p.plcProgramFileName,
    plcProgramFileSize: p.plcProgramFileSize,
    hmiProgramFileUrl,
    hmiProgramFileName: p.hmiProgramFileName,
    hmiProgramFileSize: p.hmiProgramFileSize,
    panelLayoutJson: null as string | null,
    fileChecklistJson: p.fileChecklistJson,
    hasGambar,
    hasPlcAddresses,
    hasFlowchart,
    hasPanelLayout,
    hasPanelMain,
    hasPanelHmi,
    hasWiringPdf,
    hasPlcProgram,
    hasHmiProgram,
    updatedAt: p.updatedAt
      ? p.updatedAt.toISOString()
      : new Date(0).toISOString(),
    components: components.map((c) => ({
      id: c.id,
      projectId: c.projectId,
      urutan: c.urutan,
      kelompok: c.kelompok,
      noPr: c.noPr,
      partType: c.partType,
      partName: c.partName,
      supplier: c.supplier,
      qty: c.qty,
      unit: c.unit,
      catatanPr: c.catatanPr,
      tanggalPakai: toIsoDateStr(c.tanggalPakai),
      hargaSatuan: c.hargaSatuan,
      hargaRaw: c.hargaRaw,
      total: c.total,
      statusPembelian: c.statusPembelian as PurchaseStatus,
      estimasiTiba: toIsoDateStr(c.estimasiTiba),
      perluDicek: c.perluDicek,
      alasanDicek: c.alasanDicek,
      statusImport: c.statusImport as ComponentImportStatus,
      catatan: c.catatan,
    })),
    prImports: prImports.map((imp) => ({
      id: imp.id,
      namaFile: imp.namaFile,
      tanggalRevisi: toIsoDateStr(imp.tanggalRevisi),
      mode: imp.mode,
      createdAt: imp.createdAt.toISOString(),
    })),
    lanes: lanes.map((l) => ({
      id: l.id,
      projectId: l.projectId,
      urutan: l.urutan,
      nama: l.nama,
      subjudul: l.subjudul,
      tanggalMulai: toIsoDateStr(l.tanggalMulai)!,
      jumlahHari: l.jumlahHari,
      deadline: toIsoDateStr(l.deadline),
      pic: l.pic,
      workItems: l.workItems.map((wi) => ({
        id: wi.id,
        laneId: wi.laneId,
        urutan: wi.urutan,
        jenis: wi.jenis as WorkType,
        judul: wi.judul,
        bolehParalel: wi.bolehParalel,
        pic: wi.pic,
        deadline: toIsoDateStr(wi.deadline),
        componentIds: wi.components.map((wc) => wc.componentId),
        subScopes: wi.subScopes.map((ss) => ({
          id: ss.id,
          urutan: ss.urutan,
          judul: ss.judul,
          details: ss.details.map((d) => ({
            id: d.id,
            urutan: d.urutan,
            teks: d.teks,
          })),
        })),
        scheduleCells: wi.scheduleCells.map((sc) => ({
          id: sc.id,
          workItemId: sc.workItemId,
          tanggal: toIsoDateStr(sc.tanggal)!,
          status: sc.status as ScheduleCellStatus,
          warnaCustom: sc.warnaCustom,
          catatan: sc.catatan,
          delayDikonfirmasi: sc.delayDikonfirmasi,
        })),
      })),
    })),
  };
}

export interface DashboardAlertItem {
  key: string;
  severity: "DANGER" | "WARNING" | "INFO";
  category: "DELAY" | "DEADLINE" | "KOMPONEN" | "PR_CHECK";
  title: string;
  description: string;
  href: string;
  cellId?: string;
}

export interface ProjectChecklistItemSummary {
  key: ProjectChecklistKey;
  label: string;
  isComplete: boolean;
}

export interface ProjectChecklistSummaryItem {
  id: string;
  kode: string | null;
  nama: string;
  client: string;
  warna: string;
  status: string;
  prioritas: string;
  tipeProyek?: string;
  deadline: string | null;
  completedCount: number;
  totalCount: number;
  progressPct: number;
  items: ProjectChecklistItemSummary[];
}

export async function getDashboardSummary() {
  const todayIso = todayIsoLocal();
  const tomorrowIso = addDaysIso(todayIso, 1);
  const next7Iso = addDaysIso(todayIso, 6);

  const [projects, allCells, dismissals, jobdeskRow, flagsMap] = await Promise.all([
    prisma.project.findMany({
      select: {
        id: true,
        kode: true,
        nama: true,
        client: true,
        status: true,
        prioritas: true,
        tipeProyek: true,
        deadline: true,
        urutanManual: true,
        warna: true,
        pic: true,
        prStatus: true,
        wiringDiagramPdfName: true,
        plcProgramFileName: true,
        hmiProgramFileName: true,
        fileChecklistJson: true,
        components: {
          select: {
            statusPembelian: true,
            statusImport: true,
            perluDicek: true,
          },
        },
        lanes: {
          select: {
            id: true,
            workItems: {
              select: {
                scheduleCells: {
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.scheduleCell.findMany({
      select: {
        id: true,
        workItemId: true,
        subScopeId: true,
        taskDetailId: true,
        tanggal: true,
        status: true,
        warnaCustom: true,
        catatan: true,
        delayDikonfirmasi: true,
        subScope: { select: { judul: true, urutan: true } },
        taskDetail: { select: { teks: true, urutan: true } },
        workItem: {
          select: {
            judul: true,
            urutan: true,
            jenis: true,
            bolehParalel: true,
            pic: true,
            laneId: true,
            lane: {
              select: {
                nama: true,
                pic: true,
                projectId: true,
                project: {
                  select: {
                    nama: true,
                    client: true,
                    warna: true,
                    pic: true,
                    bolehParalel: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { tanggal: "asc" },
    }),
    prisma.alertDismissal.findMany({ select: { alertKey: true } }),
    prisma.jobdeskPlan
      .findUnique({ where: { id: "default" } })
      .catch(() => null),
    getProjectPresenceFlagsMap(),
  ]);

  const dismissedKeys = new Set(dismissals.map((d) => d.alertKey));

  const activeProjects = projects.filter((p) => p.status !== "SELESAI");
  let missingComponentsCount = 0;
  let needsCheckCount = 0;
  let totalComponents = 0;
  let arrivedComponents = 0;
  let orderedComponents = 0;
  let notYetPrComponents = 0;

  for (const p of activeProjects) {
    for (const c of p.components) {
      if (c.statusImport === "HILANG_DI_REVISI") continue;
      totalComponents++;
      if (ARRIVED_PURCHASE_STATUSES.includes(c.statusPembelian as PurchaseStatus)) {
        arrivedComponents++;
      } else {
        missingComponentsCount++;
        if (c.statusPembelian === "BELUM_PR") {
          notYetPrComponents++;
        } else {
          orderedComponents++;
        }
      }
      if (c.perluDicek) {
        needsCheckCount++;
      }
    }
  }

  const readinessPct =
    totalComponents === 0
      ? 0
      : Math.round((arrivedComponents / totalComponents) * 100);

  const ranked = rankProjectPriorities(
    projects.map((p) => ({
      id: p.id,
      kode: p.kode,
      nama: p.nama,
      client: p.client,
      status: p.status as ProjectStatus,
      prioritas: p.prioritas as ProjectPriority,
      deadline: toIsoDateStr(p.deadline),
      urutanManual: p.urutanManual,
      warna: p.warna,
      scheduledCellsCount: p.lanes.reduce(
        (s, l) => s + l.workItems.reduce((ws, w) => ws + w.scheduleCells.length, 0),
        0
      ),
      components: p.components.map((c) => ({
        statusPembelian: c.statusPembelian as PurchaseStatus,
        statusImport: c.statusImport as ComponentImportStatus,
      })),
    })),
    todayIso
  );

  const atRiskProjects = ranked.filter((r) => r.isDeadlineRisk);

  const normalizedCells = allCells.map((c) => ({
    id: c.id,
    workItemId: c.workItemId,
    workItemJudul: c.workItem.judul,
    workItemPic: c.workItem.pic ?? c.workItem.lane.pic ?? c.workItem.lane.project.pic,
    workItemUrutan: c.workItem.urutan,
    subScopeId: c.subScopeId,
    subScopeJudul: c.subScope?.judul ?? null,
    subScopeUrutan: c.subScope?.urutan ?? null,
    taskDetailId: c.taskDetailId,
    taskDetailTeks: c.taskDetail?.teks ?? null,
    taskDetailUrutan: c.taskDetail?.urutan ?? null,
    jenis: c.workItem.jenis as WorkType,
    bolehParalel: c.workItem.bolehParalel || c.workItem.lane.project.bolehParalel,
    laneId: c.workItem.laneId,
    laneNama: c.workItem.lane.nama,
    projectId: c.workItem.lane.projectId,
    projectNama: c.workItem.lane.project.nama,
    projectClient: c.workItem.lane.project.client,
    projectWarna: c.workItem.lane.project.warna,
    tanggal: toIsoDateStr(c.tanggal)!,
    status: c.status as ScheduleCellStatus,
    warnaCustom: c.warnaCustom,
    catatan: c.catatan,
    delayDikonfirmasi: c.delayDikonfirmasi,
  }));

  function groupCellsBySubScope(cells: typeof normalizedCells) {
    const map = new Map<
      string,
      {
        id: string;
        workItemId: string;
        workItemJudul: string;
        workItemPic?: string | null;
        workItemUrutan?: number | null;
        subScopeId?: string | null;
        subScopeJudul?: string | null;
        subScopeUrutan?: number | null;
        jenis: WorkType;
        bolehParalel: boolean;
        laneId: string;
        laneNama: string;
        projectId: string;
        projectNama: string;
        projectClient: string;
        projectWarna: string;
        tanggal: string;
        statuses: ScheduleCellStatus[];
        warnaCustom?: string | null;
        catatan: string | null;
        pointsCount: number;
      }
    >();

    for (const c of cells) {
      // Grouping per tanggal, per workItemId, dan per subScope (point 1., 2., 3.)
      const ssKey = c.subScopeId || "no_subscope";
      const key = `${c.tanggal}___${c.workItemId}___${ssKey}`;

      if (!map.has(key)) {
        map.set(key, {
          id: c.id,
          workItemId: c.workItemId,
          workItemJudul: c.workItemJudul,
          workItemPic: c.workItemPic,
          workItemUrutan: c.workItemUrutan,
          subScopeId: c.subScopeId,
          subScopeJudul: c.subScopeJudul,
          subScopeUrutan: c.subScopeUrutan,
          jenis: c.jenis,
          bolehParalel: c.bolehParalel,
          laneId: c.laneId,
          laneNama: c.laneNama,
          projectId: c.projectId,
          projectNama: c.projectNama,
          projectClient: c.projectClient,
          projectWarna: c.projectWarna,
          tanggal: c.tanggal,
          statuses: [c.status],
          warnaCustom: c.warnaCustom,
          catatan: c.catatan,
          pointsCount: 1,
        });
      } else {
        const item = map.get(key)!;
        item.statuses.push(c.status);
        item.pointsCount += 1;
        if (!item.catatan && c.catatan) {
          item.catatan = c.catatan;
        }
        if (!item.warnaCustom && c.warnaCustom) {
          item.warnaCustom = c.warnaCustom;
        }
      }
    }

    return Array.from(map.values())
      .map((item) => {
        // Prioritas status: DELAY > ON_PROGRESS > DONE > TARGET
        let status: ScheduleCellStatus = "TARGET";
        if (item.statuses.includes("DELAY")) status = "DELAY";
        else if (item.statuses.includes("ON_PROGRESS")) status = "ON_PROGRESS";
        else if (item.statuses.length > 0 && item.statuses.every((s) => s === "DONE"))
          status = "DONE";
        else if (item.statuses.includes("TARGET")) status = "TARGET";
        else status = item.statuses[0] || "TARGET";

        return {
          id: item.id,
          workItemId: item.workItemId,
          workItemJudul: item.workItemJudul,
          workItemPic: item.workItemPic,
          workItemUrutan: item.workItemUrutan,
          subScopeId: item.subScopeId,
          subScopeJudul: item.subScopeJudul,
          subScopeUrutan: item.subScopeUrutan,
          jenis: item.jenis,
          bolehParalel: item.bolehParalel,
          laneId: item.laneId,
          laneNama: item.laneNama,
          projectId: item.projectId,
          projectNama: item.projectNama,
          projectClient: item.projectClient,
          projectWarna: item.projectWarna,
          tanggal: item.tanggal,
          status,
          warnaCustom: item.warnaCustom,
          catatan: item.catatan,
          pointsCount: item.pointsCount,
        };
      })
      .sort((a, b) => {
        if ((a.workItemUrutan ?? 0) !== (b.workItemUrutan ?? 0)) {
          return (a.workItemUrutan ?? 0) - (b.workItemUrutan ?? 0);
        }
        if ((a.subScopeUrutan ?? 0) !== (b.subScopeUrutan ?? 0)) {
          return (a.subScopeUrutan ?? 0) - (b.subScopeUrutan ?? 0);
        }
        return a.id.localeCompare(b.id);
      });
  }

  const scheduleTodayTasks = groupCellsBySubScope(
    normalizedCells.filter((c) => c.tanggal === todayIso)
  );
  const scheduleTomorrowTasks = groupCellsBySubScope(
    normalizedCells.filter((c) => c.tanggal === tomorrowIso)
  );

  const parsedJobdeskPlan = jobdeskRow
    ? parseJobdeskPlanJson(jobdeskRow.dataJson, jobdeskRow.judul)
    : null;
  const projectMetaById = new Map(
    projects.map((p) => [
      p.id,
      { nama: p.nama, client: p.client, warna: p.warna, kode: p.kode },
    ])
  );

  const jobdeskTodayTasks = parsedJobdeskPlan
    ? extractJobdeskTasksForDate(
        parsedJobdeskPlan,
        todayIso,
        projectMetaById,
        scheduleTodayTasks
      )
    : [];
  const jobdeskTomorrowTasks = parsedJobdeskPlan
    ? extractJobdeskTasksForDate(
        parsedJobdeskPlan,
        tomorrowIso,
        projectMetaById,
        scheduleTomorrowTasks
      )
    : [];

  type DashboardTaskItem =
    | (typeof scheduleTodayTasks)[number]
    | (typeof jobdeskTodayTasks)[number];

  const todayTasks: DashboardTaskItem[] = [
    ...scheduleTodayTasks,
    ...jobdeskTodayTasks,
  ];
  const tomorrowTasks: DashboardTaskItem[] = [
    ...scheduleTomorrowTasks,
    ...jobdeskTomorrowTasks,
  ];
  const next7DaysTasks = normalizedCells.filter(
    (c) => c.tanggal >= todayIso && c.tanggal <= next7Iso
  );

  const proposedDelays = findProposedDelays(normalizedCells, todayIso);

  // Kumpulkan daftar alert yang belum diselesaikan
  const alerts: DashboardAlertItem[] = [];

  for (const pd of proposedDelays) {
    const key = `delay:${pd.id}`;
    if (dismissedKeys.has(key)) continue;
    alerts.push({
      key,
      severity: "DANGER",
      category: "DELAY",
      title: `Usulan Status DELAY: ${pd.workItemJudul}`,
      description: `Proyek ${pd.projectNama} (${pd.laneNama}) pada ${pd.tanggal} masih berstatus ${pd.status}. Konfirmasi ubah ke DELAY?`,
      href: `/jadwal/lane/${pd.laneId}`,
      cellId: pd.id,
    });
  }

  for (const risk of atRiskProjects) {
    const key = `deadline:${risk.project.id}:${risk.project.deadline}`;
    if (dismissedKeys.has(key)) continue;
    alerts.push({
      key,
      severity: "DANGER",
      category: "DEADLINE",
      title: `Risiko Deadline < 7 Hari: ${risk.project.nama}`,
      description: `${risk.reasons[0]}. ${risk.riskReasons.join("; ")}.`,
      href: `/proyek/${risk.project.id}`,
    });
  }

  for (const p of activeProjects) {
    const unarrived = p.components.filter(
      (c) =>
        c.statusImport !== "HILANG_DI_REVISI" &&
        !ARRIVED_PURCHASE_STATUSES.includes(c.statusPembelian as PurchaseStatus)
    );
    if (unarrived.length > 0) {
      const upcomingDependentCells = normalizedCells.filter(
        (c) =>
          c.projectId === p.id &&
          c.tanggal >= todayIso &&
          COMPONENT_DEPENDENT_WORK_TYPES.includes(c.jenis) &&
          c.status !== "DONE"
      );
      if (upcomingDependentCells.length > 0) {
        const key = `comp-warn:${p.id}:${unarrived.length}`;
        if (!dismissedKeys.has(key)) {
          alerts.push({
            key,
            severity: "WARNING",
            category: "KOMPONEN",
            title: `Jadwal Wiring/Instalasi Dengan Komponen Belum Lengkap: ${p.nama}`,
            description: `Ada ${upcomingDependentCells.length} jadwal wiring/instalasi aktif sementara ${unarrived.length} komponen belum datang.`,
            href: `/proyek/${p.id}?tab=komponen`,
          });
        }
      }
    }

    const checks = p.components.filter(
      (c) => c.statusImport !== "HILANG_DI_REVISI" && c.perluDicek
    );
    if (checks.length > 0) {
      const key = `pr-check:${p.id}:${checks.length}`;
      if (!dismissedKeys.has(key)) {
        alerts.push({
          key,
          severity: "INFO",
          category: "PR_CHECK",
          title: `${checks.length} Baris PR Perlu Dicek: ${p.nama}`,
          description: `Terdapat harga ekspresi tidak baku atau data komponen belum lengkap dari hasil import PR.`,
          href: `/proyek/${p.id}?tab=komponen&filter=check`,
        });
      }
    }
  }

  const SHORT_DAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const dailyScheduleStats = Array.from({ length: 7 }, (_, offset) => {
    const dateIso = addDaysIso(todayIso, offset);
    const [y, m, d] = dateIso.split("-").map(Number);
    const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const schedDayTasks = groupCellsBySubScope(
      normalizedCells.filter((c) => c.tanggal === dateIso)
    );
    const jobdeskDayTasks = parsedJobdeskPlan
      ? extractJobdeskTasksForDate(
          parsedJobdeskPlan,
          dateIso,
          projectMetaById,
          schedDayTasks
        )
      : [];
    const dayTasks = [...schedDayTasks, ...jobdeskDayTasks];
    let doneCount = 0;
    let delayCount = 0;
    let activeCount = 0;
    for (const t of dayTasks) {
      if (t.status === "DONE") doneCount++;
      else if (t.status === "DELAY") delayCount++;
      else activeCount++;
    }
    return {
      date: dateIso,
      shortDay: SHORT_DAYS_ID[utcDay] ?? "",
      dayNum: String(d),
      doneCount,
      activeCount,
      delayCount,
      totalCount: dayTasks.length,
    };
  });

  const CHECKLIST_LABELS: Record<ProjectChecklistKey, string> = {
    komponen_pr: "PR Komponen",
    schedule_pengerjaan: "Jadwal",
    alamat_io: "Alamat I/O",
    layout_panel_hmi: "Panel HMI",
    layout_panel_utama: "Panel Utama",
    flowchart: "Flowchart",
    diagram_wiring: "Wiring",
    pemprograman: "Program",
  };

  const projectChecklists: ProjectChecklistSummaryItem[] = projects
    .filter((p) => p.tipeProyek !== "AFTER_SALES")
    .map((p) => {
    const activeComps = p.components.filter(
      (c) => c.statusImport !== "HILANG_DI_REVISI"
    );
    const scheduledCellsCount = p.lanes.reduce(
      (sum, l) =>
        sum + l.workItems.reduce((ws, w) => ws + w.scheduleCells.length, 0),
      0
    );

    const flags = flagsMap.get(p.id);
    const manualState = parseFileChecklistJson(p.fileChecklistJson);
    const detection = deriveChecklistDetection({
      prStatus: p.prStatus,
      componentsCount: activeComps.length,
      lanesCount: p.lanes.length,
      scheduleCellsCount: scheduledCellsCount,
      wiringDiagramPdfName: p.wiringDiagramPdfName,
      plcProgramFileName: p.plcProgramFileName,
      hmiProgramFileName: p.hmiProgramFileName,
      hasPlcAddressesOverride: flags?.hasPlcAddresses ?? false,
      hasFlowchartOverride: flags?.hasFlowchart ?? false,
      hasWiringPdfOverride: flags?.hasWiringPdf ?? false,
      hasPlcProgramOverride: flags?.hasPlcProgram ?? false,
      hasHmiProgramOverride: flags?.hasHmiProgram ?? false,
    });

    const progress = computeChecklistProgress(manualState, detection);

    const items: ProjectChecklistItemSummary[] = PROJECT_CHECKLIST_KEYS.map((key) => ({
      key,
      label: CHECKLIST_LABELS[key],
      isComplete: Boolean(progress.autoByKey[key] || manualState[key]?.checked),
    }));

    return {
      id: p.id,
      kode: p.kode,
      nama: p.nama,
      client: p.client,
      warna: p.warna,
      status: p.status,
      prioritas: p.prioritas,
      tipeProyek: p.tipeProyek,
      deadline: toIsoDateStr(p.deadline),
      completedCount: progress.completedCount,
      totalCount: progress.totalCount,
      progressPct: progress.progressPct,
      items,
    };
  });

  projectChecklists.sort((a, b) => {
    if (a.status !== "SELESAI" && b.status === "SELESAI") return -1;
    if (a.status === "SELESAI" && b.status !== "SELESAI") return 1;
    if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return a.nama.localeCompare(b.nama);
  });

  return {
    todayIso,
    tomorrowIso,
    cards: {
      activeProjectsCount: activeProjects.length,
      missingComponentsCount,
      next7DaysCount: next7DaysTasks.length,
      atRiskProjectsCount: atRiskProjects.length,
      needsCheckCount,
    },
    readinessStats: {
      totalComponents,
      arrivedComponents,
      orderedComponents,
      notYetPrComponents,
      readinessPct,
    },
    dailyScheduleStats,
    todayTasks,
    tomorrowTasks,
    next7DaysTasks,
    alerts,
    topPriorities: ranked.slice(0, 5),
    projectChecklists,
  };
}

export async function getHistoricalMlSamples() {
  const projects = await prisma.project.findMany({
    select: {
      id: true,
      nama: true,
      komponenInti: true,
      deskripsi: true,
      components: {
        where: { statusImport: { not: "HILANG_DI_REVISI" } },
        select: {
          partType: true,
          partName: true,
          qty: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return projects
    .filter(
      (p) =>
        Boolean((p.komponenInti ?? p.deskripsi ?? "").trim()) &&
        p.components.length >= 2
    )
    .map((p) => ({
      projectId: p.id,
      projectName: p.nama,
      coreDescription: (p.komponenInti || p.deskripsi || "").trim(),
      components: p.components.map((c) => ({
        partType: c.partType,
        partName: c.partName,
        qty: c.qty,
      })),
    }));
}
