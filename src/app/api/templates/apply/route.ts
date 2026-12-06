import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

const applyTemplateSchema = z.object({
  laneId: z.string().trim().min(1, "Pilih lane tujuan.").max(80),
  templateId: z.string().trim().min(1, "Pilih template pekerjaan.").max(80),
  judul: z.string().trim().max(400).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = applyTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Pilih lane dan template pekerjaan." },
        { status: 400 }
      );
    }

    const { laneId, templateId } = parsed.data;
    const customJudul = parsed.data.judul ? parsed.data.judul.trim() : null;

    const tpl = await prisma.workTemplate.findUnique({
      where: { id: templateId },
      include: {
        subScopes: {
          orderBy: { urutan: "asc" },
          include: {
            details: { orderBy: { urutan: "asc" } },
          },
        },
      },
    });

    if (!tpl) {
      return NextResponse.json(
        { error: "Template pekerjaan tidak ditemukan." },
        { status: 404 }
      );
    }

    const count = await prisma.workItem.count({ where: { laneId } });
    const created = await prisma.workItem.create({
      data: {
        laneId,
        urutan: count + 1,
        judul: customJudul ?? tpl.nama,
        jenis: tpl.jenis,
        bolehParalel: tpl.bolehParalel,
        subScopes: {
          create: tpl.subScopes.map((ss) => ({
            urutan: ss.urutan,
            judul: ss.judul,
            details: {
              create: ss.details.map((d) => ({
                urutan: d.urutan,
                teks: d.teks,
              })),
            },
          })),
        },
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "APPLY_TEMPLATE",
      entity: "work_item",
      entityId: created.id,
      request,
      metadata: { laneId, templateId },
    });

    return NextResponse.json({ workItem: created }, { status: 201 });
  } catch (err) {
    return apiErrorResponse("POST /api/templates/apply", err, "Gagal menerapkan template ke lane.");
  }
}
