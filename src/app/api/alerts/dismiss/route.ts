import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

const alertDismissSchema = z.object({
  alertKey: z.string().trim().min(1, "alertKey wajib diisi.").max(300),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = alertDismissSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "alertKey wajib diisi." },
        { status: 400 }
      );
    }

    await prisma.alertDismissal.upsert({
      where: { alertKey: parsed.data.alertKey },
      update: {},
      create: { alertKey: parsed.data.alertKey },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse("POST /api/alerts/dismiss", err, "Gagal menandai alert selesai.");
  }
}
