import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { settingSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const auth = await requireRole("ADMIN");
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = settingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Pengaturan tidak valid" },
        { status: 400 }
      );
    }
    const d = parsed.data;

    const updated = await prisma.setting.upsert({
      where: { id: "default" },
      update: {
        kapasitasPerHari: d.kapasitasPerHari,
        jenisDikecualikan: JSON.stringify(d.jenisDikecualikan),
        namaPerusahaan: d.namaPerusahaan,
        alamatPerusahaan: d.alamatPerusahaan,
        telpPerusahaan: d.telpPerusahaan,
        faxPerusahaan: d.faxPerusahaan,
        ...(d.logoBase64 !== undefined ? { logoBase64: d.logoBase64 } : {}),
      },
      create: {
        id: "default",
        kapasitasPerHari: d.kapasitasPerHari,
        jenisDikecualikan: JSON.stringify(d.jenisDikecualikan),
        namaPerusahaan: d.namaPerusahaan,
        alamatPerusahaan: d.alamatPerusahaan,
        telpPerusahaan: d.telpPerusahaan,
        faxPerusahaan: d.faxPerusahaan,
        logoBase64: d.logoBase64 ?? null,
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "UPDATE_SETTINGS",
      entity: "setting",
      entityId: "default",
      request,
    });

    return NextResponse.json({ setting: updated });
  } catch (err) {
    return apiErrorResponse("POST /api/settings", err, "Gagal menyimpan pengaturan.");
  }
}
