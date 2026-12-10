import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma, withDbRetry } from "@/lib/db";
import {
  updateDiagramInputSchema,
  renameDiagramInputSchema,
  serializeDiagramData,
  deserializeDiagramData,
} from "@/lib/flowchart-schema";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function canMutateDiagram(
  ownerUserId: string | null,
  sessionUser: { id: string; role: string }
): boolean {
  if (sessionUser.role === "ADMIN") return true;
  if (!ownerUserId) return true; // diagram tim legacy tanpa pemilik spesifik
  return ownerUserId === sessionUser.id;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;

    const diagram = await withDbRetry(async () => {
      return prisma.flowchartDiagram.findUnique({
        where: { id },
      });
    });

    if (!diagram || diagram.dataJson.includes('"schemaKind":"twintech-wiring-v1"')) {
      return NextResponse.json(
        { success: false, error: "Diagram tidak ditemukan." },
        { status: 404 }
      );
    }

    const parsedData = deserializeDiagramData(diagram.dataJson);

    return NextResponse.json({
      success: true,
      diagram: {
        id: diagram.id,
        nama: diagram.nama,
        deskripsi: diagram.deskripsi,
        authorName: diagram.authorName,
        userId: diagram.userId,
        projectId: diagram.projectId,
        nodeCount: diagram.nodeCount,
        edgeCount: diagram.edgeCount,
        createdAt: diagram.createdAt,
        updatedAt: diagram.updatedAt,
        data: parsedData,
      },
    });
  } catch (error: unknown) {
    return apiErrorResponse("GET /api/flowchart/diagrams/[id]", error, "Gagal mengambil data diagram.");
  }
}

export async function PUT(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;
    const json = await request.json().catch(() => null);

    const parsed = updateDiagramInputSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Payload simpan diagram tidak valid.",
        },
        { status: 400 }
      );
    }

    const { nama, deskripsi, nodes, edges, viewport } = parsed.data;

    const existing = await withDbRetry(async () => {
      return prisma.flowchartDiagram.findUnique({
        where: { id },
      });
    });

    if (!existing || existing.dataJson.includes('"schemaKind":"twintech-wiring-v1"')) {
      return NextResponse.json(
        { success: false, error: "Diagram tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!canMutateDiagram(existing.userId, auth.user)) {
      return NextResponse.json(
        { success: false, error: "Anda tidak memiliki izin mengubah diagram milik pengguna lain." },
        { status: 403 }
      );
    }

    const currentData = deserializeDiagramData(existing.dataJson);
    const mergedData = {
      nodes: nodes !== undefined ? nodes : currentData.nodes,
      edges: edges !== undefined ? edges : currentData.edges,
      viewport: viewport !== undefined ? viewport : currentData.viewport,
    };

    const newDataJson = serializeDiagramData(mergedData);

    const updated = await withDbRetry(async () => {
      return prisma.flowchartDiagram.update({
        where: { id },
        data: {
          ...(nama ? { nama } : {}),
          ...(deskripsi !== undefined ? { deskripsi } : {}),
          dataJson: newDataJson,
          nodeCount: mergedData.nodes.length,
          edgeCount: mergedData.edges.length,
        },
      });
    });

    return NextResponse.json({
      success: true,
      diagram: {
        id: updated.id,
        nama: updated.nama,
        deskripsi: updated.deskripsi,
        nodeCount: updated.nodeCount,
        edgeCount: updated.edgeCount,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (error: unknown) {
    return apiErrorResponse("PUT /api/flowchart/diagrams/[id]", error, "Gagal menyimpan diagram.");
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;

    const existing = await prisma.flowchartDiagram.findUnique({
      where: { id },
      select: { id: true, userId: true, dataJson: true },
    });
    if (!existing || existing.dataJson.includes('"schemaKind":"twintech-wiring-v1"')) {
      return NextResponse.json(
        { success: false, error: "Diagram tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!canMutateDiagram(existing.userId, auth.user)) {
      return NextResponse.json(
        { success: false, error: "Anda tidak memiliki izin menghapus diagram milik pengguna lain." },
        { status: 403 }
      );
    }

    await withDbRetry(async () => {
      return prisma.flowchartDiagram.delete({
        where: { id },
      });
    });

    await recordAuditLog({
      user: auth.user,
      action: "DELETE_FLOWCHART_DIAGRAM",
      entity: "flowchart_diagram",
      entityId: id,
      request,
    });

    return NextResponse.json({
      success: true,
      message: "Diagram berhasil dihapus.",
    });
  } catch (error: unknown) {
    return apiErrorResponse("DELETE /api/flowchart/diagrams/[id]", error, "Gagal menghapus diagram.");
  }
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    if (body?.action === "rename") {
      const parsedRename = renameDiagramInputSchema.safeParse(body);
      if (!parsedRename.success) {
        return NextResponse.json(
          { success: false, error: parsedRename.error.issues[0]?.message },
          { status: 400 }
        );
      }

      const existing = await prisma.flowchartDiagram.findUnique({
        where: { id },
        select: { id: true, userId: true, dataJson: true },
      });
      if (!existing) {
        return NextResponse.json(
          { success: false, error: "Diagram tidak ditemukan." },
          { status: 404 }
        );
      }
      if (!canMutateDiagram(existing.userId, auth.user)) {
        return NextResponse.json(
          { success: false, error: "Anda tidak memiliki izin mengubah nama diagram milik pengguna lain." },
          { status: 403 }
        );
      }

      const renamed = await withDbRetry(async () => {
        return prisma.flowchartDiagram.update({
          where: { id },
          data: { nama: parsedRename.data.nama },
        });
      });

      return NextResponse.json({ success: true, diagram: renamed });
    }

    const source = await withDbRetry(async () => {
      return prisma.flowchartDiagram.findUnique({
        where: { id },
      });
    });

    if (!source) {
      return NextResponse.json(
        { success: false, error: "Diagram sumber tidak ditemukan." },
        { status: 404 }
      );
    }

    const session = auth.user;
    const clonedName =
      typeof body?.nama === "string" && body.nama.trim()
        ? body.nama.trim().slice(0, 300)
        : `${source.nama} (Salinan)`;

    const duplicated = await withDbRetry(async () => {
      return prisma.flowchartDiagram.create({
        data: {
          nama: clonedName,
          deskripsi: source.deskripsi,
          dataJson: source.dataJson,
          userId: session.id,
          authorName: session.nama || session.username,
          nodeCount: source.nodeCount,
          edgeCount: source.edgeCount,
          projectId: source.projectId,
        },
      });
    });

    return NextResponse.json(
      {
        success: true,
        diagram: duplicated,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return apiErrorResponse("POST /api/flowchart/diagrams/[id]", error, "Gagal memproses aksi diagram.");
  }
}
