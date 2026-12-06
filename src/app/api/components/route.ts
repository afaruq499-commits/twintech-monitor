import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { fromIsoDateStr } from "@/lib/date-utils";
import { syncAutoPanelLayoutForProject } from "@/lib/panel-layout-sync";
import { componentCreateSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = componentCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data komponen tidak valid" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const count = await prisma.component.count({
      where: { projectId: d.projectId },
    });
    const total =
      d.hargaSatuan !== null && d.hargaSatuan !== undefined
        ? d.hargaSatuan * d.qty
        : null;

    const created = await prisma.component.create({
      data: {
        projectId: d.projectId,
        urutan: count + 1,
        kelompok: d.kelompok,
        noPr: d.noPr || null,
        partType: d.partType,
        partName: d.partName,
        supplier: d.supplier || null,
        qty: d.qty,
        unit: d.unit || "pcs",
        hargaSatuan: d.hargaSatuan ?? null,
        total,
        statusPembelian: d.statusPembelian,
        estimasiTiba: fromIsoDateStr(d.estimasiTiba),
        catatanPr: d.catatanPr || null,
        catatan: d.catatan || null,
      },
    });
    await syncAutoPanelLayoutForProject(prisma, d.projectId);
    await recordAuditLog({
      user: auth.user,
      action: "CREATE_COMPONENT",
      entity: "component",
      entityId: created.id,
      request,
      metadata: { projectId: d.projectId, partType: d.partType },
    });
    return NextResponse.json({ component: created }, { status: 201 });
  } catch (err) {
    return apiErrorResponse("POST /api/components", err, "Gagal menambah komponen.");
  }
}
