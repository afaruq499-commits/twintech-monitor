import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { fromIsoDateStr } from "@/lib/date-utils";
import { getProjectsOverview } from "@/lib/data-queries";
import { projectSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const projects = await getProjectsOverview();
    return NextResponse.json({ projects });
  } catch (err) {
    return apiErrorResponse("GET /api/projects", err, "Gagal memuat daftar proyek.");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data proyek tidak valid" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const created = await prisma.project.create({
      data: {
        kode: d.kode,
        nama: d.nama,
        client: d.client,
        komponenInti: d.komponenInti || null,
        deskripsi: d.deskripsi || null,
        tanggalMulai: fromIsoDateStr(d.tanggalMulai),
        deadline: fromIsoDateStr(d.deadline),
        prioritas: d.prioritas,
        tipeProyek: d.tipeProyek,
        status: d.status,
        prStatus: d.prStatus,
        catatan: d.catatan || null,
        pic: d.pic || null,
        bolehParalel: d.bolehParalel,
        warna: d.warna,
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "CREATE_PROJECT",
      entity: "project",
      entityId: created.id,
      request,
      metadata: { nama: created.nama, client: created.client },
    });

    return NextResponse.json({ project: created }, { status: 201 });
  } catch (err) {
    return apiErrorResponse("POST /api/projects", err, "Gagal menyimpan proyek baru.");
  }
}
