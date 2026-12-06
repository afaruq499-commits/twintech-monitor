import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { fromIsoDateStr } from "@/lib/date-utils";
import { syncAutoPanelLayoutForProject } from "@/lib/panel-layout-sync";
import { bulkComponentUpdateSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = bulkComponentUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data bulk update tidak valid" },
        { status: 400 }
      );
    }
    const d = parsed.data;

    const updated = await prisma.component.updateMany({
      where: { id: { in: d.componentIds } },
      data: {
        ...(d.statusPembelian !== undefined
          ? { statusPembelian: d.statusPembelian }
          : {}),
        ...(d.statusImport !== undefined
          ? { statusImport: d.statusImport }
          : {}),
        ...(d.estimasiTiba !== undefined
          ? { estimasiTiba: fromIsoDateStr(d.estimasiTiba) }
          : {}),
        ...(d.kelompok !== undefined ? { kelompok: d.kelompok } : {}),
      },
    });

    if (d.statusImport !== undefined || d.kelompok !== undefined) {
      const sample = await prisma.component.findFirst({
        where: { id: { in: d.componentIds } },
        select: { projectId: true },
      });
      if (sample?.projectId) {
        await syncAutoPanelLayoutForProject(prisma, sample.projectId);
      }
    }

    await recordAuditLog({
      user: auth.user,
      action: "BULK_UPDATE_COMPONENTS",
      entity: "component",
      request,
      metadata: { count: updated.count },
    });

    return NextResponse.json({ count: updated.count });
  } catch (err) {
    return apiErrorResponse("POST /api/components/bulk", err, "Gagal menjalankan bulk update komponen.");
  }
}
