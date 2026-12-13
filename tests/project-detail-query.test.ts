import { beforeEach, describe, expect, it, vi } from "vitest";

const mockProjectFindUnique = vi.fn();
const mockComponentFindMany = vi.fn();
const mockPrImportFindMany = vi.fn();
const mockLaneFindMany = vi.fn();
const mockQueryRaw = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    project: {
      findUnique: (...args: unknown[]) => mockProjectFindUnique(...args),
    },
    component: {
      findMany: (...args: unknown[]) => mockComponentFindMany(...args),
    },
    prImport: {
      findMany: (...args: unknown[]) => mockPrImportFindMany(...args),
    },
    lane: {
      findMany: (...args: unknown[]) => mockLaneFindMany(...args),
    },
    $queryRaw: (...args: unknown[]) => mockQueryRaw(...args),
  },
}));

describe("getProjectDetail slim parallel query", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses Promise.all with explicit selects omitting heavy text blobs and sets lazy asset endpoints", async () => {
    const updatedAt = new Date("2026-12-14T01:00:00.000Z");
    mockProjectFindUnique.mockResolvedValue({
      id: "proj-1",
      kode: "26-RKI-01",
      nama: "Mesin Test",
      client: "PT ROKI",
      komponenInti: null,
      deskripsi: "Deskripsi singkat",
      tanggalMulai: new Date("2026-12-01T00:00:00.000Z"),
      deadline: new Date("2026-12-20T00:00:00.000Z"),
      prioritas: "TINGGI",
      tipeProyek: "AUTOMATION_KECIL",
      status: "WIRING",
      prStatus: "APPROVED",
      catatan: null,
      warna: "#2563eb",
      pic: "Faruq",
      bolehParalel: false,
      urutanManual: null,
      wiringDiagramPdfName: "Wiring.pdf",
      plcProgramFileName: "Main.gx3",
      plcProgramFileSize: 102400,
      hmiProgramFileName: "Screen.gtx",
      hmiProgramFileSize: 204800,
      fileChecklistJson: null,
      updatedAt,
    });
    mockComponentFindMany.mockResolvedValue([]);
    mockPrImportFindMany.mockResolvedValue([
      {
        id: "imp-1",
        namaFile: "PR_Rev1.xlsx",
        tanggalRevisi: null,
        mode: "INITIAL",
        createdAt: new Date("2026-12-02T00:00:00.000Z"),
      },
    ]);
    mockLaneFindMany.mockResolvedValue([]);
    mockQueryRaw.mockResolvedValue([
      {
        id: "proj-1",
        hasPlcAddresses: true,
        hasFlowchart: true,
        hasPanelLayout: true,
        hasPanelMain: true,
        hasPanelHmi: false,
        hasWiringPdf: true,
        hasPlcProgram: true,
        hasHmiProgram: true,
        hasGambar: true,
        shortGambarUrl: null,
        shortWiringPdfUrl: null,
        shortPlcProgramUrl: "/uploads/plc/Main.gx3",
        shortHmiProgramUrl: null,
      },
    ]);

    const { getProjectDetail } = await import("../src/lib/data-queries");
    const result = await getProjectDetail("proj-1");

    expect(result).not.toBeNull();

    const projectSelect = mockProjectFindUnique.mock.calls[0][0].select;
    expect(projectSelect.gambarUrl).toBeUndefined();
    expect(projectSelect.wiringDiagramPdfUrl).toBeUndefined();
    expect(projectSelect.plcProgramFileUrl).toBeUndefined();
    expect(projectSelect.hmiProgramFileUrl).toBeUndefined();
    expect(projectSelect.flowSequenceJson).toBeUndefined();
    expect(projectSelect.panelLayoutJson).toBeUndefined();
    expect(projectSelect.plcAddressesJson).toBeUndefined();

    const prImportSelect = mockPrImportFindMany.mock.calls[0][0].select;
    expect(prImportSelect.headerJson).toBeUndefined();
    expect(prImportSelect.ringkasanJson).toBeUndefined();

    expect(mockComponentFindMany).toHaveBeenCalledTimes(1);
    expect(mockLaneFindMany).toHaveBeenCalledTimes(1);
    expect(mockQueryRaw).toHaveBeenCalledTimes(1);

    const expectedV = updatedAt.getTime();
    expect(result?.flowSequenceJson).toBeNull();
    expect(result?.panelLayoutJson).toBeNull();
    expect(result?.plcAddressesJson).toBeNull();
    expect(result?.gambarUrl).toBe(`/api/projects/proj-1/image?v=${expectedV}`);
    expect(result?.wiringDiagramPdfUrl).toBe(
      `/api/projects/proj-1/asset?type=wiring_pdf&v=${expectedV}`
    );
    expect(result?.plcProgramFileUrl).toBe("/uploads/plc/Main.gx3");
    expect(result?.hmiProgramFileUrl).toBe(
      `/api/projects/proj-1/asset?type=hmi_program&download=1&v=${expectedV}`
    );
    expect(result?.hasFlowchart).toBe(true);
    expect(result?.hasPanelLayout).toBe(true);
    expect(result?.hasPanelMain).toBe(true);
    expect(result?.hasPanelHmi).toBe(false);
    expect(result?.hasPlcAddresses).toBe(true);
    expect(result?.hasWiringPdf).toBe(true);
    expect(result?.hasPlcProgram).toBe(true);
    expect(result?.hasHmiProgram).toBe(true);
    expect(result?.hasGambar).toBe(true);
  });

  it("returns null when project row does not exist", async () => {
    mockProjectFindUnique.mockResolvedValue(null);
    mockComponentFindMany.mockResolvedValue([]);
    mockPrImportFindMany.mockResolvedValue([]);
    mockLaneFindMany.mockResolvedValue([]);
    mockQueryRaw.mockResolvedValue([]);

    const { getProjectDetail } = await import("../src/lib/data-queries");
    const result = await getProjectDetail("missing-id");

    expect(result).toBeNull();
  });
});
