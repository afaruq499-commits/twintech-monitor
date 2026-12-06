import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { catalogComponentSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = catalogComponentSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data pembaruan katalog tidak valid.",
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.catalogComponent.update({
      where: { id },
      data: {
        ...(d.noUrut !== undefined ? { noUrut: d.noUrut } : {}),
        ...(d.kategori !== undefined ? { kategori: d.kategori } : {}),
        ...(d.nama !== undefined ? { nama: d.nama } : {}),
        ...(d.merek !== undefined ? { merek: d.merek } : {}),
        ...(d.tipeModel !== undefined ? { tipeModel: d.tipeModel } : {}),
        ...(d.spesifikasi !== undefined ? { spesifikasi: d.spesifikasi } : {}),
        ...(d.estimasiHarga !== undefined ? { estimasiHarga: d.estimasiHarga } : {}),
        ...(d.defaultUnit !== undefined ? { defaultUnit: d.defaultUnit } : {}),
        ...(d.fungsi !== undefined ? { fungsi: d.fungsi } : {}),
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "UPDATE_CATALOG_ITEM",
      entity: "catalog_component",
      entityId: id,
      request,
    });

    return NextResponse.json({ item: updated });
  } catch (err) {
    return apiErrorResponse("PATCH /api/catalog/[id]", err, "Gagal memperbarui komponen katalog.");
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await params;
    await prisma.catalogComponent.delete({ where: { id } });

    await recordAuditLog({
      user: auth.user,
      action: "DELETE_CATALOG_ITEM",
      entity: "catalog_component",
      entityId: id,
      request,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse("DELETE /api/catalog/[id]", err, "Gagal menghapus komponen dari katalog.");
  }
}
