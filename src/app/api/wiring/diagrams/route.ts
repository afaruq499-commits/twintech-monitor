import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma, sanitizeDbError, withDbRetry } from "@/lib/db";
import {
  generatePlcAddressesFromComponents,
  type PlcAddressEntry,
} from "@/lib/plc-address-allocator";
import {
  countDocumentStats,
  createDefaultTitleBlock,
  createWiringDiagramInputSchema,
  deserializeWiringDocument,
  serializeWiringDocument,
  WIRING_SCHEMA_KIND,
} from "@/lib/wiring-schema";
import {
  buildSheetsFromPlcAddresses,
  WIRING_STARTER_TEMPLATES,
} from "@/lib/wiring-templates";
import type { WiringDocumentData } from "@/lib/wiring-types";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ success: false, error: "Sesi berakhir, silakan login kembali." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId")?.trim() || undefined;
    const includeSheets = searchParams.get("includeSheets") === "1";

    const [rows, projects] = await withDbRetry(async () =>
      Promise.all([
        prisma.flowchartDiagram.findMany({
          where: {
            dataJson: { contains: WIRING_SCHEMA_KIND },
            ...(projectId ? { projectId } : {}),
          },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.project.findMany({
          select: { id: true, kode: true, nama: true, client: true, pic: true },
          orderBy: { updatedAt: "desc" },
        }),
      ])
    );

    const projMap = new Map(projects.map((p) => [p.id, p]));

    const diagrams = rows.map((row) => {
      const parsed = deserializeWiringDocument(row.dataJson);
      const proj = row.projectId ? projMap.get(row.projectId) ?? null : null;
      return {
        id: row.id,
        nama: row.nama,
        deskripsi: row.deskripsi,
        authorName: row.authorName,
        userId: row.userId,
        projectId: row.projectId,
        project: proj,
        sheetCount: parsed.sheets.length,
        nodeCount: row.nodeCount,
        edgeCount: row.edgeCount,
        dwgNo: parsed.titleBlock.dwgNo,
        client: parsed.titleBlock.client,
        sheetsSummary: parsed.sheets.map((s) => ({
          id: s.id,
          sheetNo: s.sheetNo,
          title: s.title,
          nodeCount: s.nodes.length,
          wireCount: s.wires.length,
        })),
        ...(includeSheets ? { data: parsed } : {}),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    });

    return NextResponse.json({ success: true, diagrams, projects });
  } catch (error: unknown) {
    console.error("GET /api/wiring/diagrams error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat daftar diagram wiring.", details: sanitizeDbError(error), isRetryable: true },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ success: false, error: "Sesi berakhir, silakan login kembali." }, { status: 401 });
    }
    const auth = { user: sessionUser };

    const json = await request.json().catch(() => null);
    const parsed = createWiringDiagramInputSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Input pembuatan diagram wiring tidak valid.",
        },
        { status: 400 }
      );
    }

    const { nama, deskripsi, projectId, templateId, cloneFromDiagramId, autoFromProjectIo, data } =
      parsed.data;

    let linkedProject: {
      id: string;
      kode: string | null;
      nama: string;
      client: string;
      pic: string | null;
      plcAddressesJson: string | null;
      components: Array<{
        id: string;
        partType: string;
        partName: string;
        kelompok: string;
        qty: number;
        catatanPr: string | null;
      }>;
    } | null = null;

    if (projectId) {
      linkedProject = await withDbRetry(() =>
        prisma.project.findUnique({
          where: { id: projectId },
          select: {
            id: true,
            kode: true,
            nama: true,
            client: true,
            pic: true,
            plcAddressesJson: true,
            components: {
              select: {
                id: true,
                partType: true,
                partName: true,
                kelompok: true,
                qty: true,
                catatanPr: true,
              },
            },
          },
        })
      );
    }

    const tbOverride = linkedProject
      ? {
          client: linkedProject.client,
          machineName: linkedProject.nama,
          dwgNo: linkedProject.kode || "26-TWP-001",
          drawnBy: (auth.user.nama || auth.user.username).slice(0, 12).toUpperCase(),
        }
      : {
          drawnBy: (auth.user.nama || auth.user.username).slice(0, 12).toUpperCase(),
        };

    let doc: WiringDocumentData;

    if (data) {
      doc = data;
    } else if (cloneFromDiagramId) {
      const sourceRow = await withDbRetry(() =>
        prisma.flowchartDiagram.findUnique({ where: { id: cloneFromDiagramId } })
      );
      if (!sourceRow) {
        return NextResponse.json(
          { success: false, error: "Diagram sumber yang akan diduplikasi tidak ditemukan." },
          { status: 404 }
        );
      }
      const cloned = deserializeWiringDocument(sourceRow.dataJson);
      doc = {
        ...cloned,
        titleBlock: {
          ...cloned.titleBlock,
          ...tbOverride,
        },
      };
    } else if (autoFromProjectIo && linkedProject) {
      let entries: PlcAddressEntry[] = [];
      if (linkedProject.plcAddressesJson) {
        try {
          const parsedIo = JSON.parse(linkedProject.plcAddressesJson);
          if (Array.isArray(parsedIo)) entries = parsedIo;
        } catch {
          entries = [];
        }
      }
      if (entries.length === 0) {
        entries = generatePlcAddressesFromComponents(linkedProject.components, {
          system: "MITSUBISHI_FX5U_OCTAL",
          cpuModel: "FX5U-32MR",
          includeStandardPanelSignals: true,
        }).entries;
      }
      const ioSheets = buildSheetsFromPlcAddresses(entries);
      const baseMtm = WIRING_STARTER_TEMPLATES[0].build(tbOverride);
      const powerSheet = { ...baseMtm.sheets[0], sheetNo: "1" };
      const allSheets = [
        powerSheet,
        ...ioSheets.map((s, idx) => ({ ...s, sheetNo: String(idx + 2) })),
      ];
      doc = {
        schemaKind: WIRING_SCHEMA_KIND,
        version: 1,
        activeSheetId: allSheets[0].id,
        titleBlock: createDefaultTitleBlock(tbOverride),
        sheets: allSheets,
      };
    } else {
      const tpl =
        WIRING_STARTER_TEMPLATES.find((t) => t.id === templateId) ||
        WIRING_STARTER_TEMPLATES[0];
      doc = tpl.build(tbOverride);
    }

    const stats = countDocumentStats(doc);
    const dataJson = serializeWiringDocument(doc);

    const created = await withDbRetry(() =>
      prisma.flowchartDiagram.create({
        data: {
          nama,
          deskripsi: deskripsi ?? null,
          dataJson,
          userId: auth.user.id,
          authorName: auth.user.nama || auth.user.username,
          nodeCount: stats.nodeCount,
          edgeCount: stats.wireCount,
          projectId: linkedProject?.id ?? null,
        },
      })
    );

    return NextResponse.json(
      {
        success: true,
        diagram: {
          id: created.id,
          nama: created.nama,
          deskripsi: created.deskripsi,
          projectId: created.projectId,
          sheetCount: stats.sheetCount,
          nodeCount: created.nodeCount,
          edgeCount: created.edgeCount,
          data: doc,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("POST /api/wiring/diagrams error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal membuat diagram wiring.", details: sanitizeDbError(error), isRetryable: true },
      { status: 500 }
    );
  }
}
