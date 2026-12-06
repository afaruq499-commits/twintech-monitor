import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { parseScheduleWorkbookBuffer } from "@/lib/export/schedule-importer";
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
    const rawFiles = formData.getAll("files").concat(formData.getAll("file"));
    const files = rawFiles.filter(
      (f): f is File => typeof f !== "string" && typeof f.arrayBuffer === "function"
    );

    if (files.length === 0) {
      return NextResponse.json(
        { error: "File Excel (.xlsx/.xls) jadwal tidak ditemukan." },
        { status: 400 }
      );
    }

    if (files.length > 10) {
      return NextResponse.json(
        { error: "Maksimal 10 file Excel per unggahan." },
        { status: 400 }
      );
    }

    const allLanes = [];
    let combinedLogoBase64: string | null = null;
    let combinedCompanyName: string | null = null;
    let combinedCompanyAddress: string | null = null;
    const filenames: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const filename =
        (file as File).name || (files.length > 1 ? `schedule_${i + 1}.xlsx` : "schedule.xlsx");

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const validation = validateSpreadsheetBuffer(
        { name: filename, type: file.type, size: file.size },
        buffer,
        { allowCsv: false }
      );
      if (!validation.ok) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }

      filenames.push(filename);
      const parsed = await parseScheduleWorkbookBuffer(buffer, filename);

      if (!combinedLogoBase64 && parsed.logoBase64) {
        combinedLogoBase64 = parsed.logoBase64;
      }
      if (!combinedCompanyName && parsed.companyName) {
        combinedCompanyName = parsed.companyName;
      }
      if (!combinedCompanyAddress && parsed.companyAddress) {
        combinedCompanyAddress = parsed.companyAddress;
      }

      for (const lane of parsed.lanes) {
        allLanes.push({
          ...lane,
          sheetIndex: allLanes.length + 1,
        });
      }
    }

    if (allLanes.length === 0) {
      return NextResponse.json(
        {
          error:
            "Tidak ditemukan sheet/tabel jadwal yang valid di dalam file Excel yang diunggah. Pastikan format tabel memiliki baris NO, DESCRIPTION, SCOPE of WORK, dan kolom DAY.",
        },
        { status: 400 }
      );
    }

    const combinedResult = {
      filename: filenames.join(" + ") || "schedule.xlsx",
      lanes: allLanes,
      companyName: combinedCompanyName,
      companyAddress: combinedCompanyAddress,
      logoBase64: combinedLogoBase64,
    };

    await recordAuditLog({
      user: auth.user,
      action: "PREVIEW_IMPORT_SCHEDULE",
      entity: "schedule",
      request,
      metadata: { files: filenames.length, lanes: allLanes.length },
    });

    return NextResponse.json({ ok: true, result: combinedResult }, { status: 200 });
  } catch (err) {
    return apiErrorResponse(
      "POST /api/schedule/preview-import",
      err,
      "Gagal membaca file Excel schedule. Pastikan file tidak rusak dan formatnya sesuai."
    );
  }
}
