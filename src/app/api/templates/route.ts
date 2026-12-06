import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { workTemplateSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const templates = await prisma.workTemplate.findMany({
      include: {
        subScopes: {
          orderBy: { urutan: "asc" },
          include: {
            details: { orderBy: { urutan: "asc" } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ templates });
  } catch (err) {
    return apiErrorResponse("GET /api/templates", err, "Gagal memuat template pekerjaan.");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = workTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data template tidak valid" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const created = await prisma.workTemplate.create({
      data: {
        nama: d.nama,
        jenis: d.jenis,
        bolehParalel: d.bolehParalel,
        deskripsi: d.deskripsi || null,
        subScopes: {
          create: d.subScopes.map((ss, ssIdx) => ({
            urutan: ssIdx + 1,
            judul: ss.judul,
            details: {
              create: ss.details.map((teks, detIdx) => ({
                urutan: detIdx + 1,
                teks,
              })),
            },
          })),
        },
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "CREATE_TEMPLATE",
      entity: "work_template",
      entityId: created.id,
      request,
    });

    return NextResponse.json({ template: created }, { status: 201 });
  } catch (err) {
    return apiErrorResponse("POST /api/templates", err, "Gagal menyimpan template pekerjaan.");
  }
}
