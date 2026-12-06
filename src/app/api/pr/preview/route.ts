import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import { validateSpreadsheetBuffer } from "@/lib/file-security";
import { detectDuplicates, parsePrWorkbook } from "@/lib/pr-parser";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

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

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel PR (.xlsx) belum dipilih." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const validation = validateSpreadsheetBuffer(
      { name: file.name || "pr.xlsx", type: file.type, size: file.size },
      buffer,
      { allowCsv: false }
    );
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const parsed = await parsePrWorkbook(arrayBuffer, file.name);
    const duplicates = detectDuplicates(parsed.rows);

    await recordAuditLog({
      user: auth.user,
      action: "PREVIEW_IMPORT_PR",
      entity: "pr_import",
      request,
      metadata: { filename: file.name, rows: parsed.counts.total },
    });

    return NextResponse.json({
      filename: file.name,
      parsed,
      duplicates,
    });
  } catch (err) {
    return apiErrorResponse("POST /api/pr/preview", err, "Gagal membaca file Excel PR.", 400);
  }
}
