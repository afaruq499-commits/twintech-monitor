import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma, withDbRetry } from "@/lib/db";
import {
  countDocumentStats,
  deserializeWiringDocument,
  isWiringDocumentJson,
  renameWiringDiagramInputSchema,
  serializeWiringDocument,
  updateWiringDiagramInputSchema,
} from "@/lib/wiring-schema";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function canMutateDiagram(
  ownerUserId: string | null,
  sessionUser: { id: string; role: string }
): boolean {
  if (sessionUser.role === "ADMIN") return true;
  if (!ownerUserId) return true;
  return ownerUserId === sessionUser.id;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;

    const row = await withDbRetry(() =>
      prisma.flowchartDiagram.findUnique({ where: { id } })
    );

    if (!row || !isWiringDocumentJson(row.dataJson)) {
      return NextResponse.json(
        { success: false, error: "Diagram wiring tidak ditemukan." },
        { status: 404 }
      );
    }

    const project = row.projectId
      ? await withDbRetry(() =>
          prisma.project.findUnique({
            where: { id: row.projectId! },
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
        )
      : null;

    const doc = deserializeWiringDocument(row.dataJson);

    return NextResponse.json({
      success: true,
      diagram: {
        id: row.id,
        nama: row.nama,
        deskripsi: row.deskripsi,
        authorName: row.authorName,
        userId: row.userId,
        projectId: row.projectId,
        project,
        nodeCount: row.nodeCount,
        edgeCount: row.edgeCount,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        data: doc,
      },
    });
  } catch (error: unknown) {
    return apiErrorResponse("GET /api/wiring/diagrams/[id]", error, "Gagal memuat diagram wiring.");
  }
}

export async function PUT(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;
    const json = await request.json().catch(() => null);
    const parsed = updateWiringDiagramInputSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Data diagram wiring tidak valid.",
        },
        { status: 400 }
      );
    }

    const existing = await withDbRetry(() =>
      prisma.flowchartDiagram.findUnique({ where: { id } })
    );

    if (!existing || !isWiringDocumentJson(existing.dataJson)) {
      return NextResponse.json(
        { success: false, error: "Diagram wiring tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!canMutateDiagram(existing.userId, auth.user)) {
      return NextResponse.json(
        { success: false, error: "Anda tidak memiliki izin mengubah diagram ini." },
        { status: 403 }
      );
    }

    const { nama, deskripsi, projectId, data } = parsed.data;
    const doc = data ?? deserializeWiringDocument(existing.dataJson);
    const stats = countDocumentStats(doc);
    const newDataJson = serializeWiringDocument(doc);

    const updated = await withDbRetry(() =>
      prisma.flowchartDiagram.update({
        where: { id },
        data: {
          ...(nama ? { nama } : {}),
          ...(deskripsi !== undefined ? { deskripsi } : {}),
          ...(projectId !== undefined ? { projectId: projectId || null } : {}),
          dataJson: newDataJson,
          nodeCount: stats.nodeCount,
          edgeCount: stats.wireCount,
        },
      })
    );

    return NextResponse.json({
      success: true,
      diagram: {
        id: updated.id,
        nama: updated.nama,
        projectId: updated.projectId,
        sheetCount: stats.sheetCount,
        nodeCount: updated.nodeCount,
        edgeCount: updated.edgeCount,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (error: unknown) {
    return apiErrorResponse("PUT /api/wiring/diagrams/[id]", error, "Gagal menyimpan diagram wiring.");
  }
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;
    const json = await request.json().catch(() => null);
    const parsed = renameWiringDiagramInputSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Input rename tidak valid." },
        { status: 400 }
      );
    }

    const existing = await withDbRetry(() =>
      prisma.flowchartDiagram.findUnique({ where: { id } })
    );

    if (!existing || !isWiringDocumentJson(existing.dataJson)) {
      return NextResponse.json(
        { success: false, error: "Diagram wiring tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!canMutateDiagram(existing.userId, auth.user)) {
      return NextResponse.json(
        { success: false, error: "Anda tidak memiliki izin mengubah diagram ini." },
        { status: 403 }
      );
    }

    const updated = await withDbRetry(() =>
      prisma.flowchartDiagram.update({
        where: { id },
        data: {
          nama: parsed.data.nama,
          ...(parsed.data.projectId !== undefined
            ? { projectId: parsed.data.projectId || null }
            : {}),
        },
      })
    );

    await recordAuditLog({
      user: auth.user,
      action: "RENAME_WIRING_DIAGRAM",
      entity: "wiring_diagram",
      entityId: updated.id,
      request,
    });

    return NextResponse.json({
      success: true,
      diagram: {
        id: updated.id,
        nama: updated.nama,
        projectId: updated.projectId,
      },
    });
  } catch (error: unknown) {
    return apiErrorResponse("POST /api/wiring/diagrams/[id]", error, "Gagal mengubah nama diagram.");
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;
    const existing = await withDbRetry(() =>
      prisma.flowchartDiagram.findUnique({ where: { id } })
    );

    if (!existing || !isWiringDocumentJson(existing.dataJson)) {
      return NextResponse.json(
        { success: false, error: "Diagram wiring tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!canMutateDiagram(existing.userId, auth.user)) {
      return NextResponse.json(
        { success: false, error: "Anda tidak memiliki izin menghapus diagram ini." },
        { status: 403 }
      );
    }

    await withDbRetry(() => prisma.flowchartDiagram.delete({ where: { id } }));

    await recordAuditLog({
      user: auth.user,
      action: "DELETE_WIRING_DIAGRAM",
      entity: "wiring_diagram",
      entityId: id,
      request,
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return apiErrorResponse("DELETE /api/wiring/diagrams/[id]", error, "Gagal menghapus diagram.");
  }
}
