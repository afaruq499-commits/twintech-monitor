import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma, sanitizeDbError, withDbRetry } from "@/lib/db";
import { getBuiltinTemplateBySlug } from "@/lib/program-library-catalog";
import {
  deserializeProgramMeta,
  deserializeProgramPayload,
  generateGxWorksLabelCsv,
  generatePlcOpenXml,
  generateStructuredTextFile,
  isProgramLibraryMetaJson,
  sanitizeDownloadBaseName,
  sanitizeIdentifier,
} from "@/lib/program-library-schema";
import type { ProgramLibraryMeta } from "@/lib/program-library-types";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function buildDownloadHeaders(fileName: string, contentType: string): HeadersInit {
  const safeAscii = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const encoded = encodeURIComponent(fileName);
  return {
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${safeAscii}"; filename*=UTF-8''${encoded}`,
    "Cache-Control": "no-store",
  };
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: "Sesi berakhir, silakan login kembali." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") || "st").toLowerCase();

    let title = "";
    let meta: ProgramLibraryMeta | null = null;
    let binaryBuffer: Buffer | null = null;
    let binaryFileName: string | undefined;
    let binaryMime = "application/octet-stream";
    let dbRowId: string | null = null;

    if (id.startsWith("builtin:")) {
      const slug = id.slice("builtin:".length);
      // Cek apakah ada override di DB terlebih dahulu
      const overrideRow = await withDbRetry(() =>
        prisma.flowchartDiagram.findFirst({
          where: {
            deskripsi: { contains: `"builtinSlug":"${slug}"` },
          },
        })
      );
      if (overrideRow) {
        dbRowId = overrideRow.id;
        title = overrideRow.nama;
        meta = deserializeProgramMeta(overrideRow.deskripsi);
        const payload = deserializeProgramPayload(overrideRow.dataJson);
        if (payload?.fileBase64) {
          binaryBuffer = Buffer.from(payload.fileBase64, "base64");
          binaryFileName = payload.fileName || meta?.fileName;
          binaryMime = payload.mimeType || "application/octet-stream";
        }
      } else {
        const builtin = getBuiltinTemplateBySlug(slug);
        if (builtin) {
          title = builtin.title;
          meta = builtin.meta;
        }
      }
    } else {
      const row = await withDbRetry(() =>
        prisma.flowchartDiagram.findUnique({ where: { id } })
      );
      if (row && isProgramLibraryMetaJson(row.deskripsi)) {
        dbRowId = row.id;
        title = row.nama;
        meta = deserializeProgramMeta(row.deskripsi);
        const payload = deserializeProgramPayload(row.dataJson);
        if (payload?.fileBase64) {
          binaryBuffer = Buffer.from(payload.fileBase64, "base64");
          binaryFileName = payload.fileName || meta?.fileName;
          binaryMime = payload.mimeType || "application/octet-stream";
        }
      }
    }

    if (!meta) {
      return NextResponse.json(
        { success: false, error: "Template atau file FB tidak ditemukan." },
        { status: 404 }
      );
    }

    // Best-effort increment hitungan download untuk item tersimpan di DB
    if (dbRowId) {
      try {
        await prisma.flowchartDiagram.update({
          where: { id: dbRowId },
          data: { edgeCount: { increment: 1 } },
        });
      } catch {
        // Jangan gagalkan download apabila statistik gagal update
      }
    }

    if (format === "binary") {
      if (!binaryBuffer) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Item ini belum memiliki lampiran file biner PLC. Silakan unduh versi .ST, Label .CSV, atau PLCopen .XML.",
          },
          { status: 404 }
        );
      }
      const downloadName = sanitizeDownloadBaseName(
        binaryFileName || `${meta.fbName}.bin`,
        "Program_FB.bin"
      );
      return new NextResponse(new Uint8Array(binaryBuffer), {
        status: 200,
        headers: buildDownloadHeaders(downloadName, binaryMime),
      });
    }

    const baseFbName = sanitizeIdentifier(meta.fbName, "FB_Template");

    if (format === "csv") {
      const csv = generateGxWorksLabelCsv(title, meta);
      return new NextResponse(csv, {
        status: 200,
        headers: buildDownloadHeaders(`${baseFbName}_Labels.csv`, "text/csv; charset=utf-8"),
      });
    }

    if (format === "xml") {
      const xml = generatePlcOpenXml(title, meta);
      return new NextResponse(xml, {
        status: 200,
        headers: buildDownloadHeaders(
          `${baseFbName}_PLCopen.xml`,
          "application/xml; charset=utf-8"
        ),
      });
    }

    // Default: .st (IEC 61131-3 Structured Text Function Block)
    const stText = generateStructuredTextFile(title, meta);
    return new NextResponse(stText, {
      status: 200,
      headers: buildDownloadHeaders(`${baseFbName}.st`, "text/plain; charset=utf-8"),
    });
  } catch (error: unknown) {
    console.error("GET /api/program-library/[id]/download error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal menyiapkan unduhan file FB.",
        details: sanitizeDbError(error),
      },
      { status: 500 }
    );
  }
}
