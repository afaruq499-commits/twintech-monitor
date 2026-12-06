import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import {
  jobdeskPlanDataSchema,
  parseJobdeskPlanJson,
} from "@/lib/jobdesk-plan";
import {
  loadSyncedJobdeskBundle,
  syncJobdeskPlanBackToSchedule,
} from "@/lib/jobdesk-server";

const jobdeskPatchSchema = z.object({
  entryId: z.string().trim().min(1, "Parameter entryId wajib diisi.").max(120),
  pic: z.string().trim().max(120).optional().default(""),
  done: z.boolean(),
});

export async function GET(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const syncParam = new URL(request.url).searchParams.get("sync");
    const bundle = await loadSyncedJobdeskBundle({
      forceSyncFromSchedule: syncParam === "1",
    });
    return NextResponse.json(bundle);
  } catch (err) {
    return apiErrorResponse("GET /api/jobdesk-plan", err, "Gagal memuat data pembagian jobdesk.");
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const candidate = body?.plan ?? body;
    const parsed = jobdeskPlanDataSchema.safeParse(candidate);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Format pembagian jobdesk tidak valid.",
        },
        { status: 400 }
      );
    }

    const sessionUser = auth.user;
    const d = parsed.data;
    const serialized = JSON.stringify(d);

    const saved = await prisma.jobdeskPlan.upsert({
      where: { id: "default" },
      update: {
        judul: d.title,
        dataJson: serialized,
        updatedByName: sessionUser.nama ?? null,
      },
      create: {
        id: "default",
        judul: d.title,
        dataJson: serialized,
        updatedByName: sessionUser.nama ?? null,
      },
    });

    const syncedWorkItemsCount = await syncJobdeskPlanBackToSchedule(d).catch(
      (syncErr) => {
        console.error("syncJobdeskPlanBackToSchedule warning:", syncErr);
        return 0;
      }
    );

    await recordAuditLog({
      user: sessionUser,
      action: "SAVE_JOBDESK_PLAN",
      entity: "jobdesk_plan",
      entityId: "default",
      request,
      metadata: { syncedWorkItemsCount },
    });

    return NextResponse.json({
      plan: d,
      updatedAt: saved.updatedAt.toISOString(),
      updatedByName: saved.updatedByName ?? null,
      syncedWorkItemsCount,
    });
  } catch (err) {
    return apiErrorResponse("PUT /api/jobdesk-plan", err, "Gagal menyimpan pembagian jobdesk.");
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = jobdeskPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Parameter update jobdesk tidak valid.",
        },
        { status: 400 }
      );
    }

    const { entryId, pic, done } = parsed.data;

    const existing = await prisma.jobdeskPlan.findUnique({
      where: { id: "default" },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Data pembagian jobdesk belum ditemukan." },
        { status: 404 }
      );
    }

    const plan = parseJobdeskPlanJson(existing.dataJson, existing.judul);
    let found = false;

    const picKeys = pic && plan.cells[pic] ? [pic] : Object.keys(plan.cells);
    for (const pKey of picKeys) {
      const row = plan.cells[pKey];
      if (!row) continue;
      for (const [dayId, list] of Object.entries(row)) {
        row[dayId] = list.map((e) => {
          if (e.id === entryId) {
            found = true;
            return { ...e, done };
          }
          return e;
        });
      }
    }

    if (!found) {
      return NextResponse.json(
        { error: "Item tugas pembagian jobdesk tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.jobdeskPlan.update({
      where: { id: "default" },
      data: {
        dataJson: JSON.stringify(plan),
        updatedByName: auth.user.nama ?? existing.updatedByName,
      },
    });

    await syncJobdeskPlanBackToSchedule(plan).catch(() => {});

    await recordAuditLog({
      user: auth.user,
      action: "TOGGLE_JOBDESK_TASK",
      entity: "jobdesk_plan",
      entityId: entryId,
      request,
      metadata: { pic, done },
    });

    return NextResponse.json({ ok: true, entryId, done });
  } catch (err) {
    return apiErrorResponse("PATCH /api/jobdesk-plan", err, "Gagal memperbarui status tugas pembagian jobdesk.");
  }
}
