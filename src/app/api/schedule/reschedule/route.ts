import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { fromIsoDateStr, addDaysIso, todayIsoLocal } from "@/lib/date-utils";
import { getAllScheduledEntries, getAppSettings } from "@/lib/data-queries";
import { checkScheduleConflict } from "@/lib/schedule";
import { pushScheduleWorkItemsToJobdeskPlan } from "@/lib/jobdesk-server";
import { SCHEDULE_CELL_STATUSES, type ScheduleCellStatus, type WorkType } from "@/lib/constants";

export const dynamic = "force-dynamic";

const rescheduleSchema = z.object({
  workItemId: z.string().trim().min(1).max(80),
  subScopeId: z.string().trim().max(80).optional().nullable(),
  newStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationDays: z.coerce.number().int().min(1).max(60).default(1),
  status: z.enum(SCHEDULE_CELL_STATUSES).default("TARGET"),
  warnaCustom: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  mode: z.enum(["MANUAL", "AUTO_FREE_SLOT", "BY_PRIORITY"]).default("MANUAL"),
  allowParallelOverride: z.boolean().default(false),
});

const PRIORITY_SCORES: Record<string, number> = {
  TINGGI: 3,
  SEDANG: 2,
  RENDAH: 1,
};

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = rescheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Parameter reschedule tidak valid." },
        { status: 400 }
      );
    }

    const {
      workItemId,
      subScopeId,
      newStartDate,
      durationDays,
      status,
      warnaCustom,
      mode,
      allowParallelOverride,
    } = parsed.data;

    const duration = Math.max(1, Math.min(60, Number(durationDays) || 1));

    const workItem = await prisma.workItem.findUnique({
      where: { id: workItemId },
      include: {
        lane: {
          include: {
            project: true,
          },
        },
        subScopes: true,
        scheduleCells: true,
      },
    });

    if (!workItem) {
      return NextResponse.json(
        { error: "Pekerjaan tidak ditemukan." },
        { status: 404 }
      );
    }

    const [settings, allEntries] = await Promise.all([
      getAppSettings(),
      getAllScheduledEntries(),
    ]);

    const candidate = {
      workItemId: workItem.id,
      judul: workItem.judul,
      jenis: workItem.jenis as WorkType,
      bolehParalel: workItem.bolehParalel,
      projectBolehParalel: workItem.lane.project.bolehParalel,
      projectId: workItem.lane.projectId,
      projectNama: workItem.lane.project.nama,
      laneId: workItem.laneId,
      laneNama: workItem.lane.nama,
    };

    const currentProjectPriority = workItem.lane.project.prioritas || "SEDANG";
    const currentScore = PRIORITY_SCORES[currentProjectPriority] ?? 2;

    let targetDates: string[] = [];
    const startIso = newStartDate || todayIsoLocal();

    if (mode === "AUTO_FREE_SLOT") {
      // Cari rentang tanggal berurutan yang bebas bentrok kapasitas
      let searchDate = startIso;
      let attempts = 0;
      while (attempts < 60) {
        attempts++;
        const testRange = Array.from({ length: duration }, (_, i) =>
          addDaysIso(searchDate, i)
        );
        const hasConflict = testRange.some((dIso) => {
          const res = checkScheduleConflict({
            targetDateIso: dIso,
            candidate,
            allEntries,
            settings,
          });
          return res.blocked;
        });

        if (!hasConflict) {
          targetDates = testRange;
          break;
        }
        searchDate = addDaysIso(searchDate, 1);
      }

      if (targetDates.length === 0) {
        targetDates = Array.from({ length: duration }, (_, i) =>
          addDaysIso(startIso, i)
        );
      }
    } else if (mode === "BY_PRIORITY") {
      // Mode Penyesuaian Berdasarkan Prioritas:
      // Proyek prioritas tinggi (TINGGI) berhak diprioritaskan.
      // Proyek prioritas lebih rendah (SEDANG / RENDAH) akan mencari slot kosong setelahnya agar tidak bentrok.
      let searchDate = startIso;
      let attempts = 0;
      while (attempts < 60) {
        attempts++;
        const testRange = Array.from({ length: duration }, (_, i) =>
          addDaysIso(searchDate, i)
        );

        let blockedByHigher = false;
        for (const dIso of testRange) {
          const res = checkScheduleConflict({
            targetDateIso: dIso,
            candidate,
            allEntries,
            settings,
          });

          if (res.blocked) {
            // Jika proyek kandidat adalah TINGGI, kita izinkan berjalan paralel / mengambil slot
            if (currentScore >= 3) {
              // Prioritas tinggi menang
            } else {
              // Prioritas sedang/rendah harus mengalah dan mencari hari kosong
              blockedByHigher = true;
              break;
            }
          }
        }

        if (!blockedByHigher) {
          targetDates = testRange;
          break;
        }
        searchDate = addDaysIso(searchDate, 1);
      }

      if (targetDates.length === 0) {
        targetDates = Array.from({ length: duration }, (_, i) =>
          addDaysIso(startIso, i)
        );
      }
    } else {
      // MANUAL
      targetDates = Array.from({ length: duration }, (_, i) =>
        addDaysIso(startIso, i)
      );

      if (!allowParallelOverride) {
        for (const dIso of targetDates) {
          const conflict = checkScheduleConflict({
            targetDateIso: dIso,
            candidate,
            allEntries,
            settings,
          });
          if (conflict.blocked) {
            return NextResponse.json(
              {
                blocked: true,
                error: conflict.message,
                conflictDate: dIso,
                suggestions: conflict.suggestions,
              },
              { status: 409 }
            );
          }
        }
      }
    }

    // Eksekusi pemindahan tanggal di database
    await prisma.$transaction(async (tx) => {
      // 1. Hapus sel jadwal lama untuk workItem / subScope yang dipilih
      if (subScopeId) {
        await tx.scheduleCell.deleteMany({
          where: {
            workItemId,
            subScopeId,
          },
        });
      } else {
        await tx.scheduleCell.deleteMany({
          where: {
            workItemId,
          },
        });
      }

      // 2. Buat sel jadwal baru pada rentang tanggal hasil penyesuaian
      for (const dIso of targetDates) {
        await tx.scheduleCell.create({
          data: {
            workItemId,
            subScopeId: subScopeId || null,
            tanggal: fromIsoDateStr(dIso)!,
            status: status as ScheduleCellStatus,
            warnaCustom: warnaCustom || null,
          },
        });
      }
    });

    await pushScheduleWorkItemsToJobdeskPlan([workItemId]).catch(() => {});

    await recordAuditLog({
      user: auth.user,
      action: "RESCHEDULE_WORK_ITEM",
      entity: "work_item",
      entityId: workItemId,
      request,
      metadata: { start: targetDates[0], days: targetDates.length, mode },
    });

    return NextResponse.json({
      ok: true,
      scheduledDates: targetDates,
      message: `Jadwal berhasil disesuaikan ke ${targetDates[0]} s/d ${targetDates[targetDates.length - 1]} (${targetDates.length} hari).`,
    });
  } catch (err: unknown) {
    return apiErrorResponse("POST /api/schedule/reschedule", err, "Gagal menyesuaikan tanggal jadwal.");
  }
}
