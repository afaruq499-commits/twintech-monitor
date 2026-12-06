import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

const priorityReorderSchema = z.object({
  reset: z.boolean().optional(),
  orderedIds: z.array(z.string().trim().min(1).max(80)).max(500).optional(),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = priorityReorderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data urutan prioritas tidak valid." },
        { status: 400 }
      );
    }

    if (parsed.data.reset === true) {
      await prisma.project.updateMany({
        data: { urutanManual: null },
      });
      await recordAuditLog({
        user: auth.user,
        action: "RESET_PRIORITY_ORDER",
        entity: "project",
        request,
      });
      return NextResponse.json({ ok: true, reset: true });
    }

    const orderedIds = parsed.data.orderedIds ?? [];
    if (orderedIds.length === 0) {
      return NextResponse.json(
        { error: "Daftar urutan proyek kosong." },
        { status: 400 }
      );
    }

    await prisma.$transaction(
      orderedIds.map((id, idx) =>
        prisma.project.update({
          where: { id },
          data: { urutanManual: idx + 1 },
        })
      )
    );

    await recordAuditLog({
      user: auth.user,
      action: "REORDER_PRIORITY",
      entity: "project",
      request,
      metadata: { count: orderedIds.length },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse("POST /api/priority/reorder", err, "Gagal menyimpan urutan prioritas manual.");
  }
}
