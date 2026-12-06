import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { fromIsoDateStr } from "@/lib/date-utils";
import { workItemSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = workItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pekerjaan tidak valid" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const count = await prisma.workItem.count({
      where: { laneId: d.laneId },
    });

    const created = await prisma.workItem.create({
      data: {
        laneId: d.laneId,
        urutan: count + 1,
        judul: d.judul,
        jenis: d.jenis,
        bolehParalel: d.bolehParalel,
        pic: d.pic || null,
        deadline: fromIsoDateStr(d.deadline),
        subScopes: {
          create: d.subScopes.map((ss, ssIdx) => ({
            urutan: ssIdx + 1,
            judul: ss.judul,
            details: {
              create: ss.details.map((teks, detIdx) => ({
                urutan: detIdx + 1,
                teks,
              })),
            },
          })),
        },
        ...(d.componentIds.length > 0
          ? {
              components: {
                create: d.componentIds.map((componentId) => ({ componentId })),
              },
            }
          : {}),
      },
    });
    await recordAuditLog({
      user: auth.user,
      action: "CREATE_WORK_ITEM",
      entity: "work_item",
      entityId: created.id,
      request,
      metadata: { laneId: d.laneId, judul: d.judul },
    });
    return NextResponse.json({ workItem: created }, { status: 201 });
  } catch (err) {
    return apiErrorResponse("POST /api/work-items", err, "Gagal menambah pekerjaan.");
  }
}
