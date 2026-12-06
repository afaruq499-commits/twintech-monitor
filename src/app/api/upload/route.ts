import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import {
  isPathInsideDir,
  MAX_UPLOAD_BYTES,
  sanitizeUploadCategory,
  validateGeneralUpload,
} from "@/lib/file-security";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".dwg": "application/acad",
  ".dxf": "image/vnd.dxf",
  ".zip": "application/zip",
  ".rar": "application/vnd.rar",
  ".7z": "application/x-7z-compressed",
  ".json": "application/json",
  ".kpr": "application/octet-stream",
  ".vfx": "application/octet-stream",
  ".gtx": "application/octet-stream",
  ".gtn": "application/octet-stream",
};

export async function POST(req: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const rateLimited = enforceRateLimit(
      req,
      RATE_LIMIT_PRESETS.UPLOAD_IMPORT,
      auth.user.id
    );
    if (rateLimited) return rateLimited;

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const category = sanitizeUploadCategory(formData.get("category") as string | null);

    if (!file) {
      return NextResponse.json(
        { error: "Tidak ada file yang diunggah" },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file terlalu besar (maksimal 150MB)" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const originalName = file.name || "upload";

    const validation = validateGeneralUpload(originalName, buffer);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const ext = validation.ext;
    const baseName = path
      .basename(originalName, ext)
      .replace(/[^a-zA-Z0-9_\-]/g, "_")
      .slice(0, 60);

    const uniqueName = `${Date.now()}_${baseName}${ext}`;
    const mime = MIME_TYPES[ext] || "application/octet-stream";

    const isServerlessEnv = Boolean(
      process.env.VERCEL ||
        process.env.AWS_LAMBDA_FUNCTION_NAME ||
        process.env.LAMBDA_TASK_ROOT
    );

    if (isServerlessEnv && buffer.length <= 25 * 1024 * 1024) {
      const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
      await recordAuditLog({
        user: auth.user,
        action: "UPLOAD_FILE",
        entity: "upload",
        request: req,
        metadata: { category, fileName: baseName + ext, size: file.size, mode: "data-url" },
      });
      return NextResponse.json({
        success: true,
        url: dataUrl,
        fileName: originalName,
        fileSize: file.size,
        mimeType: mime,
        isDataUrl: true,
      });
    }

    try {
      const rootUploadDir = path.join(process.cwd(), "public", "uploads");
      const uploadDir = path.join(rootUploadDir, category);
      const filePath = path.join(uploadDir, uniqueName);
      if (!isPathInsideDir(rootUploadDir, filePath)) {
        return NextResponse.json({ error: "Path unggahan tidak valid." }, { status: 400 });
      }

      await mkdir(uploadDir, { recursive: true });
      await writeFile(filePath, buffer);

      const publicUrl = `/uploads/${category}/${uniqueName}`;
      await recordAuditLog({
        user: auth.user,
        action: "UPLOAD_FILE",
        entity: "upload",
        request: req,
        metadata: { category, fileName: baseName + ext, size: file.size, mode: "disk" },
      });

      return NextResponse.json({
        success: true,
        url: publicUrl,
        fileName: originalName,
        fileSize: file.size,
        mimeType: mime,
      });
    } catch (fsError: unknown) {
      const errObj =
        typeof fsError === "object" && fsError !== null
          ? (fsError as { code?: unknown; message?: unknown })
          : {};
      const isReadOnlyFs =
        errObj.code === "EROFS" ||
        errObj.code === "EACCES" ||
        (typeof errObj.message === "string" && errObj.message.includes("read-only"));

      if (buffer.length <= 25 * 1024 * 1024) {
        const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
        return NextResponse.json({
          success: true,
          url: dataUrl,
          fileName: originalName,
          fileSize: file.size,
          mimeType: mime,
          isDataUrl: true,
        });
      }

      console.error("Gagal menulis berkas ke filesystem:", fsError);
      return NextResponse.json(
        {
          error: isReadOnlyFs
            ? "Filesystem server bersifat read-only. File melebihi batas 25MB serverless."
            : "Gagal menyimpan berkas ke media penyimpanan.",
        },
        { status: 500 }
      );
    }
  } catch (error) {
    return apiErrorResponse("POST /api/upload", error, "Terjadi kesalahan saat memproses file unggahan.");
  }
}
