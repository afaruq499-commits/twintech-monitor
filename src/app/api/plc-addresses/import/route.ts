import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { parsePlcAddressWorkbook } from "@/lib/export/plc-address-importer";
import { validateSpreadsheetBuffer } from "@/lib/file-security";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const rateLimited = enforceRateLimit(
      request,
      RATE_LIMIT_PRESETS.UPLOAD_IMPORT,
      auth.user.id
    );
    if (rateLimited) return rateLimited;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string" || typeof (file as File).arrayBuffer !== "function") {
      return NextResponse.json(
        { error: "Berkas tabel I/O (.xlsx / .xls / .csv) tidak ditemukan." },
        { status: 400 }
      );
    }

    const uploadedFile = file as File;
    const filename = uploadedFile.name || "tabel_io.xlsx";
    const arrayBuffer = await uploadedFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateSpreadsheetBuffer(
      { name: filename, type: uploadedFile.type, size: uploadedFile.size },
      buffer,
      { allowCsv: true }
    );
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const parsed = await parsePlcAddressWorkbook(buffer, filename);

    if (parsed.entries.length === 0) {
      return NextResponse.json(
        {
          error:
            "Tidak ditemukan baris alamat I/O yang valid dalam berkas. Pastikan terdapat kolom ALAMAT PLC, SIMBOL / TAG NAME, TIPE DATA, dsb.",
        },
        { status: 422 }
      );
    }

    await recordAuditLog({
      user: auth.user,
      action: "IMPORT_PLC_ADDRESSES",
      entity: "plc_address",
      request,
      metadata: { filename, count: parsed.entries.length },
    });

    return NextResponse.json({
      success: true,
      result: parsed,
    });
  } catch (error) {
    return apiErrorResponse("POST /api/plc-addresses/import", error, "Terjadi kesalahan saat memproses berkas Excel I/O.");
  }
}
