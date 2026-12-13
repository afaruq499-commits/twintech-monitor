import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeChecklistProgress,
  deriveChecklistDetection,
  parseFileChecklistJson,
} from "../src/lib/project-checklist";
import {
  buildContentDisposition,
  decodeDataUri,
  inferMimeTypeFromFileName,
  isSafeRedirectUrl,
  isValidProjectAssetType,
} from "../src/lib/project-asset-utils";

const mockGetSessionUser = vi.fn();
const mockProjectFindUnique = vi.fn();

vi.mock("@/lib/auth", () => ({
  getSessionUser: () => mockGetSessionUser(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    project: {
      findUnique: (...args: unknown[]) => mockProjectFindUnique(...args),
    },
  },
}));

describe("Checklist detection lightweight boolean overrides", () => {
  it("produces identical checklist progress whether fed full blobs or lightweight DB boolean overrides", () => {
    const manual = parseFileChecklistJson(
      JSON.stringify({
        komponen_pr: { checked: true },
        schedule_pengerjaan: { checked: false },
      })
    );

    const fullDetection = deriveChecklistDetection({
      prStatus: "APPROVED",
      componentsCount: 25,
      lanesCount: 2,
      scheduleCellsCount: 14,
      plcAddressesJson: JSON.stringify([{ address: "X000", symbol: "PB_START" }]),
      panelLayoutJson: JSON.stringify({ main: { items: [{ id: "1" }] } }),
      flowSequenceJson: JSON.stringify({ nodes: [{ id: "n1" }], edges: [] }),
      wiringDiagramPdfUrl: "data:application/pdf;base64,JVBERi0xLjQK...",
      wiringDiagramPdfName: "MTM_DWG.pdf",
      plcProgramFileUrl: "data:application/zip;base64,UEsDBBQAAAAIA...",
      plcProgramFileName: "Main.gx3",
      hmiProgramFileUrl: "data:application/octet-stream;base64,AAAA...",
      hmiProgramFileName: "GOT.gtx",
    });

    const overrideDetection = deriveChecklistDetection({
      prStatus: "APPROVED",
      componentsCount: 25,
      lanesCount: 2,
      scheduleCellsCount: 14,
      wiringDiagramPdfName: "MTM_DWG.pdf",
      plcProgramFileName: "Main.gx3",
      hmiProgramFileName: "GOT.gtx",
      hasPlcAddressesOverride: true,
      hasPanelMainOverride: true,
      hasPanelHmiOverride: false,
      hasFlowchartOverride: true,
      hasWiringPdfOverride: true,
      hasPlcProgramOverride: true,
      hasHmiProgramOverride: true,
    });

    expect(overrideDetection.hasPlcAddresses).toBe(fullDetection.hasPlcAddresses);
    expect(overrideDetection.hasPanelMain).toBe(fullDetection.hasPanelMain);
    expect(overrideDetection.hasPanelHmi).toBe(fullDetection.hasPanelHmi);
    expect(overrideDetection.hasFlowchart).toBe(fullDetection.hasFlowchart);
    expect(overrideDetection.hasWiringPdf).toBe(fullDetection.hasWiringPdf);
    expect(overrideDetection.hasPlcProgram).toBe(fullDetection.hasPlcProgram);
    expect(overrideDetection.hasHmiProgram).toBe(fullDetection.hasHmiProgram);

    const fullProgress = computeChecklistProgress(manual, fullDetection);
    const overrideProgress = computeChecklistProgress(manual, overrideDetection);

    expect(overrideProgress).toEqual(fullProgress);
  });

  it("correctly evaluates false boolean overrides including panel overrides", () => {
    const detection = deriveChecklistDetection({
      prStatus: "DRAFT",
      componentsCount: 0,
      lanesCount: 0,
      scheduleCellsCount: 0,
      panelLayoutJson: JSON.stringify({
        main: { items: [{ id: "1" }] },
        hmi: { items: [{ id: "2" }] },
      }),
      hasPlcAddressesOverride: false,
      hasPanelMainOverride: false,
      hasPanelHmiOverride: false,
      hasFlowchartOverride: false,
      hasWiringPdfOverride: false,
      hasPlcProgramOverride: false,
      hasHmiProgramOverride: false,
    });

    expect(detection.hasPlcAddresses).toBe(false);
    expect(detection.hasPanelMain).toBe(false);
    expect(detection.hasPanelHmi).toBe(false);
    expect(detection.hasFlowchart).toBe(false);
    expect(detection.hasWiringPdf).toBe(false);
    expect(detection.hasPlcProgram).toBe(false);
    expect(detection.hasHmiProgram).toBe(false);

    const progress = computeChecklistProgress({}, detection);
    expect(progress.completedCount).toBe(0);
    expect(progress.progressPct).toBe(0);
  });
});

describe("Project asset helpers", () => {
  it("validates allowed project asset types", () => {
    expect(isValidProjectAssetType("flowchart")).toBe(true);
    expect(isValidProjectAssetType("panel_layout")).toBe(true);
    expect(isValidProjectAssetType("plc_addresses")).toBe(true);
    expect(isValidProjectAssetType("wiring_pdf")).toBe(true);
    expect(isValidProjectAssetType("plc_program")).toBe(true);
    expect(isValidProjectAssetType("hmi_program")).toBe(true);
    expect(isValidProjectAssetType("unknown")).toBe(false);
    expect(isValidProjectAssetType(null)).toBe(false);
  });

  it("decodes base64 and utf8 data URIs safely", () => {
    const base64Pdf = Buffer.from("%PDF-1.4\n", "utf8").toString("base64");
    const decodedPdf = decodeDataUri(`data:application/pdf;base64,${base64Pdf}`);
    expect(decodedPdf).not.toBeNull();
    expect(decodedPdf?.mimeType).toBe("application/pdf");
    expect(decodedPdf?.buffer.toString("utf8")).toBe("%PDF-1.4\n");

    const decodedText = decodeDataUri("data:text/plain,hello%20world");
    expect(decodedText?.mimeType).toBe("text/plain");
    expect(decodedText?.buffer.toString("utf8")).toBe("hello world");

    expect(decodeDataUri("https://example.com/file.pdf")).toBeNull();
    expect(decodeDataUri("data:application/pdf;base64")).toBeNull();
  });

  it("infers MIME type from filename extensions", () => {
    expect(inferMimeTypeFromFileName("wiring.PDF")).toBe("application/pdf");
    expect(inferMimeTypeFromFileName("layout.png")).toBe("image/png");
    expect(inferMimeTypeFromFileName("backup.zip")).toBe("application/zip");
    expect(inferMimeTypeFromFileName("cad.dwg")).toBe("application/acad");
    expect(inferMimeTypeFromFileName("plc.gx3")).toBe("application/octet-stream");
  });

  it("builds safe Content-Disposition headers and validates redirect URLs", () => {
    const disp = buildContentDisposition('bad\r\n"name/file.pdf', "inline");
    expect(disp).toContain('inline; filename="bad name_file.pdf"');
    expect(disp).toContain("filename*=UTF-8''");

    expect(isSafeRedirectUrl("/uploads/wiring/doc.pdf")).toBe(true);
    expect(isSafeRedirectUrl("https://cdn.example.com/file.pdf")).toBe(true);
    expect(isSafeRedirectUrl("//evil.example.com/file.pdf")).toBe(false);
    expect(isSafeRedirectUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("GET /api/projects/[id]/asset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetSessionUser.mockResolvedValue(null);
    const { GET } = await import("../src/app/api/projects/[id]/asset/route");
    const res = await GET(
      new Request("http://localhost:3000/api/projects/p1/asset?type=flowchart"),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 for invalid asset type", async () => {
    mockGetSessionUser.mockResolvedValue({ userId: "u1", role: "ADMIN" });
    const { GET } = await import("../src/app/api/projects/[id]/asset/route");
    const res = await GET(
      new Request("http://localhost:3000/api/projects/p1/asset?type=invalid"),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(res.status).toBe(400);
  });

  it("returns single-column JSON payload with no-store cache for flowchart", async () => {
    mockGetSessionUser.mockResolvedValue({ userId: "u1", role: "ADMIN" });
    mockProjectFindUnique.mockResolvedValue({
      flowSequenceJson: JSON.stringify({ nodes: [{ id: "1" }] }),
    });
    const { GET } = await import("../src/app/api/projects/[id]/asset/route");
    const res = await GET(
      new Request("http://localhost:3000/api/projects/p1/asset?type=flowchart"),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mockProjectFindUnique).toHaveBeenCalledWith({
      where: { id: "p1" },
      select: { flowSequenceJson: true },
    });
    const body = await res.json();
    expect(body).toEqual({
      type: "flowchart",
      data: JSON.stringify({ nodes: [{ id: "1" }] }),
    });
  });

  it("streams decoded binary PDF inline by default and attachment when download=1", async () => {
    mockGetSessionUser.mockResolvedValue({ userId: "u1", role: "MEMBER" });
    const base64Pdf = Buffer.from("%PDF-1.4\nSample", "utf8").toString("base64");
    mockProjectFindUnique.mockResolvedValue({
      wiringDiagramPdfUrl: `data:application/pdf;base64,${base64Pdf}`,
      wiringDiagramPdfName: "MTM_Wiring.pdf",
    });

    const { GET } = await import("../src/app/api/projects/[id]/asset/route");
    const inlineRes = await GET(
      new Request("http://localhost:3000/api/projects/p1/asset?type=wiring_pdf"),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(inlineRes.status).toBe(200);
    expect(inlineRes.headers.get("Content-Type")).toBe("application/pdf");
    expect(inlineRes.headers.get("Content-Disposition")).toMatch(/^inline;/);
    expect(inlineRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(inlineRes.headers.get("Cache-Control")).toBe("private, max-age=3600");
    expect(Buffer.from(await inlineRes.arrayBuffer()).toString("utf8")).toBe(
      "%PDF-1.4\nSample"
    );

    const downloadRes = await GET(
      new Request(
        "http://localhost:3000/api/projects/p1/asset?type=wiring_pdf&download=1"
      ),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers.get("Content-Disposition")).toMatch(/^attachment;/);
  });

  it("forces attachment disposition for plc_program binary and redirects safe upload paths", async () => {
    mockGetSessionUser.mockResolvedValue({ userId: "u1", role: "ADMIN" });
    const payloadB64 = Buffer.from("PLC_BIN", "utf8").toString("base64");
    mockProjectFindUnique.mockResolvedValueOnce({
      plcProgramFileUrl: `data:application/octet-stream;base64,${payloadB64}`,
      plcProgramFileName: "Main.gx3",
    });

    const { GET } = await import("../src/app/api/projects/[id]/asset/route");
    const binRes = await GET(
      new Request("http://localhost:3000/api/projects/p1/asset?type=plc_program"),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(binRes.status).toBe(200);
    expect(binRes.headers.get("Content-Disposition")).toMatch(
      /^attachment; filename="Main\.gx3"/
    );

    mockProjectFindUnique.mockResolvedValueOnce({
      hmiProgramFileUrl: "/uploads/hmi/got_screen.gtx",
      hmiProgramFileName: "got_screen.gtx",
    });
    const redirectRes = await GET(
      new Request("http://localhost:3000/api/projects/p1/asset?type=hmi_program"),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(redirectRes.status).toBe(307);
    expect(redirectRes.headers.get("Location")).toBe(
      "http://localhost:3000/uploads/hmi/got_screen.gtx"
    );
  });

  it("returns 404 when asset is missing", async () => {
    mockGetSessionUser.mockResolvedValue({ userId: "u1", role: "ADMIN" });
    mockProjectFindUnique.mockResolvedValue({
      plcProgramFileUrl: null,
      plcProgramFileName: null,
    });
    const { GET } = await import("../src/app/api/projects/[id]/asset/route");
    const res = await GET(
      new Request("http://localhost:3000/api/projects/p1/asset?type=plc_program"),
      { params: Promise.resolve({ id: "p1" }) }
    );
    expect(res.status).toBe(404);
  });
});
