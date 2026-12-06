import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { SCHEDULE_CELL_STATUSES } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { fromIsoDateStr } from "@/lib/date-utils";
import { pushScheduleWorkItemsToJobdeskPlan } from "@/lib/jobdesk-server";

const taskStatusSchema = z.object({
  cellId: z.string().trim().max(80).optional().nullable(),
  workItemId: z.string().trim().max(80).optional().nullable(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  subScopeId: z.string().trim().max(80).optional().nullable(),
  status: z.enum(SCHEDULE_CELL_STATUSES),
  catatan: z.string().trim().max(1000).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = taskStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status atau parameter pekerjaan tidak valid." },
        { status: 400 }
      );
    }

    const { cellId, workItemId, tanggal, subScopeId, status, catatan } = parsed.data;

    if (cellId) {
      const updated = await prisma.scheduleCell.update({
        where: { id: cellId },
        data: {
          status,
          ...(catatan !== undefined ? { catatan: catatan || null } : {}),
          delayDikonfirmasi: status === "DONE" || status === "DELAY",
        },
      });

      await pushScheduleWorkItemsToJobdeskPlan([updated.workItemId]).catch(() => {});
      await recordAuditLog({
        user: auth.user,
        action: "UPDATE_TASK_STATUS",
        entity: "schedule_cell",
        entityId: cellId,
        request,
        metadata: { status },
      });
      return NextResponse.json({ ok: true, cell: updated });
    }

    if (!workItemId || !tanggal) {
      return NextResponse.json(
        { error: "Parameter workItemId dan tanggal diperlukan." },
        { status: 400 }
      );
    }

    const targetDate = fromIsoDateStr(tanggal);
    if (!targetDate) {
      return NextResponse.json(
        { error: "Format tanggal tidak valid." },
        { status: 400 }
      );
    }

    const matchingCells = await prisma.scheduleCell.findMany({
      where: {
        workItemId,
        tanggal: targetDate,
        ...(subScopeId ? { subScopeId } : {}),
      },
    });

    if (matchingCells.length === 0) {
      const created = await prisma.scheduleCell.create({
        data: {
          workItemId,
          subScopeId: subScopeId || null,
          tanggal: targetDate,
          status,
          catatan: catatan || null,
          delayDikonfirmasi: status === "DONE" || status === "DELAY",
        },
      });
      await pushScheduleWorkItemsToJobdeskPlan([workItemId]).catch(() => {});
      await recordAuditLog({
        user: auth.user,
        action: "UPDATE_TASK_STATUS",
        entity: "schedule_cell",
        entityId: created.id,
        request,
        metadata: { workItemId, status },
      });
      return NextResponse.json({ ok: true, cell: created });
    }

    await prisma.scheduleCell.updateMany({
      where: {
        workItemId,
        tanggal: targetDate,
        ...(subScopeId ? { subScopeId } : {}),
      },
      data: {
        status,
        ...(catatan !== undefined ? { catatan: catatan || null } : {}),
        delayDikonfirmasi: status === "DONE" || status === "DELAY",
      },
    });

    await pushScheduleWorkItemsToJobdeskPlan([workItemId]).catch(() => {});
    await recordAuditLog({
      user: auth.user,
      action: "UPDATE_TASK_STATUS",
      entity: "schedule_cell",
      entityId: workItemId,
      request,
      metadata: { tanggal, status, count: matchingCells.length },
    });

    return NextResponse.json({ ok: true, updatedCount: matchingCells.length });
  } catch (err) {
    return apiErrorResponse("POST /api/schedule/task-status", err, "Gagal memperbarui status pekerjaan.");
  }
}
