import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { getCatalogComponents } from "@/lib/catalog-queries";
import { prisma } from "@/lib/db";
import { catalogComponentSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const items = await getCatalogComponents();
    return NextResponse.json({ items });
  } catch (err) {
    return apiErrorResponse("GET /api/catalog", err, "Gagal memuat katalog komponen.");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = catalogComponentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data komponen katalog tidak valid.",
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    let nextNo = d.noUrut;
    if (!nextNo || nextNo <= 0) {
      const agg = await prisma.catalogComponent.aggregate({
        _max: { noUrut: true },
      });
      nextNo = (agg._max.noUrut ?? 0) + 1;
    }

    const created = await prisma.catalogComponent.create({
      data: {
        noUrut: nextNo,
        kategori: d.kategori,
        nama: d.nama,
        merek: d.merek || "Bebas",
        tipeModel: d.tipeModel,
        spesifikasi: d.spesifikasi,
        estimasiHarga: d.estimasiHarga,
        defaultUnit: d.defaultUnit || "pcs",
        fungsi: d.fungsi,
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "CREATE_CATALOG_ITEM",
      entity: "catalog_component",
      entityId: created.id,
      request,
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return apiErrorResponse("POST /api/catalog", err, "Gagal menyimpan komponen ke katalog.");
  }
}
