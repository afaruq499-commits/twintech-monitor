import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

const delayConfirmSchema = z.object({
  cellId: z.string().trim().min(1, "ID sel jadwal tidak ditemukan.").max(80),
  action: z.enum(["CONFIRM_DELAY", "DISMISS"]).default("CONFIRM_DELAY"),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = delayConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data konfirmasi delay tidak valid." },
        { status: 400 }
      );
    }

    const { cellId, action } = parsed.data;

    if (action === "CONFIRM_DELAY") {
      await prisma.scheduleCell.update({
        where: { id: cellId },
        data: { status: "DELAY", delayDikonfirmasi: true },
      });
    } else {
      await prisma.scheduleCell.update({
        where: { id: cellId },
        data: { delayDikonfirmasi: true },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse("POST /api/schedule/delay-confirm", err, "Gagal memproses konfirmasi DELAY.");
  }
}
