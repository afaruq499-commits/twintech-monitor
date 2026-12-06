import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

const workItemReorderSchema = z.object({
  laneId: z.string().trim().max(80).optional(),
  orderedIds: z.array(z.string().trim().min(1).max(80)).max(300).optional(),
  workItemId: z.string().trim().max(80).optional(),
  newUrutan: z.number().int().min(1).max(500).optional(),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = workItemReorderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data pengurutan pekerjaan tidak valid." },
        { status: 400 }
      );
    }

    const { laneId, orderedIds, workItemId, newUrutan } = parsed.data;
    let finalOrderedIds: string[] = [];

    if (Array.isArray(orderedIds) && orderedIds.length > 0) {
      finalOrderedIds = orderedIds;
    } else if (laneId && workItemId && typeof newUrutan === "number") {
      const items = await prisma.workItem.findMany({
        where: { laneId },
        orderBy: { urutan: "asc" },
        select: { id: true },
      });
      const ids = items.map((x) => x.id);
      const currentIndex = ids.indexOf(workItemId);
      if (currentIndex !== -1) {
        ids.splice(currentIndex, 1);
        const targetPos = Math.max(0, Math.min(newUrutan - 1, ids.length));
        ids.splice(targetPos, 0, workItemId);
        finalOrderedIds = ids;
      }
    }

    if (finalOrderedIds.length === 0) {
      return NextResponse.json(
        { error: "Data pengurutan pekerjaan tidak valid." },
        { status: 400 }
      );
    }

    await prisma.$transaction(
      finalOrderedIds.map((id, idx) =>
        prisma.workItem.update({
          where: { id },
          data: { urutan: idx + 1 },
        })
      )
    );

    return NextResponse.json({ ok: true, orderedIds: finalOrderedIds });
  } catch (err) {
    return apiErrorResponse("POST /api/work-items/reorder", err, "Gagal menyimpan urutan pekerjaan.");
  }
}
