import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { fromIsoDateStr } from "@/lib/date-utils";
import { laneSchema } from "@/lib/validation/schemas";
import { pushLaneWorkItemsToJobdeskPlan } from "@/lib/jobdesk-server";

const lanePatchSchema = laneSchema.partial().extend({
  oldDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  newDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = lanePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data lane tidak valid" },
        { status: 400 }
      );
    }
    const d = parsed.data;

    if (d.oldDate && d.newDate && d.oldDate !== d.newDate) {
      const oldDt = fromIsoDateStr(d.oldDate);
      const newDt = fromIsoDateStr(d.newDate);
      if (oldDt && newDt) {
        await prisma.scheduleCell.updateMany({
          where: {
            workItem: { laneId: id },
            tanggal: oldDt,
          },
          data: {
            tanggal: newDt,
          },
        });
      }
    }

    const updated = await prisma.lane.update({
      where: { id },
      data: {
        ...(d.nama !== undefined ? { nama: d.nama } : {}),
        ...(d.subjudul !== undefined ? { subjudul: d.subjudul } : {}),
        ...(d.tanggalMulai !== undefined
          ? { tanggalMulai: fromIsoDateStr(d.tanggalMulai)! }
          : {}),
        ...(d.jumlahHari !== undefined ? { jumlahHari: d.jumlahHari } : {}),
        ...(d.deadline !== undefined
          ? { deadline: fromIsoDateStr(d.deadline) }
          : {}),
        ...(d.pic !== undefined ? { pic: d.pic || null } : {}),
        ...(d.customDatesJson !== undefined
          ? { customDatesJson: d.customDatesJson }
          : {}),
      },
    });
    await pushLaneWorkItemsToJobdeskPlan(id).catch(() => {});

    await recordAuditLog({
      user: auth.user,
      action: "UPDATE_LANE",
      entity: "lane",
      entityId: id,
      request,
    });

    return NextResponse.json({ lane: updated });
  } catch (err) {
    return apiErrorResponse("PATCH /api/lanes/[id]", err, "Gagal memperbarui lane.");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await context.params;
    await prisma.lane.delete({ where: { id } });

    await recordAuditLog({
      user: auth.user,
      action: "DELETE_LANE",
      entity: "lane",
      entityId: id,
      request,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse("DELETE /api/lanes/[id]", err, "Gagal menghapus lane.");
  }
}
