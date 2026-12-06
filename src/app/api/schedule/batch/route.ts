import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { SCHEDULE_CELL_STATUSES } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { fromIsoDateStr } from "@/lib/date-utils";
import { pushScheduleWorkItemsToJobdeskPlan } from "@/lib/jobdesk-server";
import {
  resolveScheduleBatchChanges,
  type ScheduleBatchChangeItem,
} from "@/lib/schedule-batch";

export type { ScheduleBatchChangeItem };

const batchChangeItemSchema = z.object({
  workItemId: z.string().trim().min(1).max(80),
  subScopeId: z.string().trim().max(80).nullable().optional(),
  taskDetailId: z.string().trim().max(80).nullable().optional(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
  action: z.enum(["UPSERT", "DELETE"]),
  status: z.enum(SCHEDULE_CELL_STATUSES).optional(),
  warnaCustom: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  catatan: z.string().trim().max(1000).nullable().optional(),
});

const scheduleBatchSchema = z.object({
  changes: z
    .array(batchChangeItemSchema)
    .min(1, "Daftar perubahan sel tidak boleh kosong.")
    .max(2000),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = scheduleBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Daftar perubahan sel batch tidak valid.",
        },
        { status: 400 }
      );
    }

    const changes: ScheduleBatchChangeItem[] = parsed.data.changes;

    const workItemIds = Array.from(
      new Set(changes.map((c) => c.workItemId).filter(Boolean))
    );

    const targetDateMap = new Map<string, Date>();
    for (const item of changes) {
      const dIso = item.tanggal ? item.tanggal.slice(0, 10) : null;
      if (dIso && !targetDateMap.has(dIso)) {
        const d = fromIsoDateStr(dIso);
        if (d) targetDateMap.set(dIso, d);
      }
    }
    const targetDates = Array.from(targetDateMap.values());

    if (workItemIds.length === 0 || targetDates.length === 0) {
      return NextResponse.json(
        { error: "Data workItemId atau tanggal pada perubahan batch tidak valid." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const existingCells = await tx.scheduleCell.findMany({
          where: {
            workItemId: { in: workItemIds },
            tanggal: { in: targetDates },
          },
        });

        const { idsToDelete, cellsToCreate, unchangedCount } =
          resolveScheduleBatchChanges(existingCells, changes);

        if (idsToDelete.length > 0) {
          await tx.scheduleCell.deleteMany({
            where: { id: { in: idsToDelete } },
          });
        }

        if (cellsToCreate.length > 0) {
          await tx.scheduleCell.createMany({
            data: cellsToCreate,
          });
        }

        return {
          deletedCount: idsToDelete.length,
          createdCount: cellsToCreate.length,
          unchangedCount,
        };
      },
      {
        maxWait: 15000,
        timeout: 60000,
      }
    );

    await pushScheduleWorkItemsToJobdeskPlan(workItemIds).catch(() => {});

    await recordAuditLog({
      user: auth.user,
      action: "BATCH_UPDATE_SCHEDULE",
      entity: "schedule_cell",
      request,
      metadata: {
        changesCount: changes.length,
        deletedCount: result.deletedCount,
        createdCount: result.createdCount,
      },
    });

    return NextResponse.json({
      ok: true,
      updatedCount: changes.length,
      ...result,
    });
  } catch (err) {
    return apiErrorResponse(
      "POST /api/schedule/batch",
      err,
      "Gagal menyimpan perubahan batch jadwal."
    );
  }
}
