import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma, sanitizeDbError, withDbRetry } from "@/lib/db";
import {
  mergeBuiltinWithDbItems,
} from "@/lib/program-library-catalog";
import {
  MAX_PROGRAM_BINARY_BYTES,
  programLibraryMetaInputSchema,
  serializeProgramMeta,
  serializeProgramPayload,
} from "@/lib/program-library-schema";
import {
  PROGRAM_LIBRARY_META_KIND,
  PROGRAM_LIBRARY_PAYLOAD_KIND,
  type ProgramLibraryMeta,
  type ProgramLibraryPayload,
} from "@/lib/program-library-types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: "Sesi berakhir, silakan login kembali." },
        { status: 401 }
      );
    }

    const dbRows = await withDbRetry(() =>
      prisma.flowchartDiagram.findMany({
        where: {
          deskripsi: {
            contains: `"schemaKind":"${PROGRAM_LIBRARY_META_KIND}"`,
          },
        },
        select: {
          id: true,
          nama: true,
          deskripsi: true,
          authorName: true,
          userId: true,
          nodeCount: true,
          edgeCount: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
      })
    );

    const items = mergeBuiltinWithDbItems(dbRows);
    return NextResponse.json({ success: true, items });
  } catch (error: unknown) {
    console.error("GET /api/program-library error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal memuat daftar Library Program PLC.",
        details: sanitizeDbError(error),
        isRetryable: true,
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: "Sesi berakhir, silakan login kembali." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const rawTitle = String(formData.get("title") || "").trim();
    const rawMeta = String(formData.get("meta") || "").trim();
    const uploadedFile = formData.get("file");

    if (!rawTitle || rawTitle.length > 280) {
      return NextResponse.json(
        { success: false, error: "Judul program/FB wajib diisi (maks 280 karakter)." },
        { status: 400 }
      );
    }

    let parsedMetaJson: unknown = null;
    try {
      parsedMetaJson = JSON.parse(rawMeta);
    } catch {
      return NextResponse.json(
        { success: false, error: "Metadata template program tidak valid." },
        { status: 400 }
      );
    }

    const metaResult = programLibraryMetaInputSchema.safeParse(parsedMetaJson);
    if (!metaResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: metaResult.error.issues[0]?.message || "Data template FB tidak valid.",
        },
        { status: 400 }
      );
    }

    let fileName: string | undefined;
    let fileSize = 0;
    let mimeType: string | undefined;
    let fileBase64: string | undefined;

    if (uploadedFile instanceof File && uploadedFile.size > 0) {
      if (uploadedFile.size > MAX_PROGRAM_BINARY_BYTES) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Ukuran file melebihi batas 4 MB untuk penyimpanan cloud langsung. Kompres/kecilkan file FB atau masukkan tautan eksternal (Google Drive / OneDrive).",
          },
          { status: 400 }
        );
      }
      const bytes = await uploadedFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      fileName = uploadedFile.name || "program_fb.bin";
      fileSize = buffer.length;
      mimeType = uploadedFile.type || "application/octet-stream";
      fileBase64 = buffer.toString("base64");
    }

    const cleanMeta: ProgramLibraryMeta = {
      schemaKind: PROGRAM_LIBRARY_META_KIND,
      ...metaResult.data,
      hasBinaryPayload: Boolean(fileBase64),
      fileName,
      fileSize: fileSize > 0 ? fileSize : undefined,
      mimeType,
    };

    const payload: ProgramLibraryPayload = {
      schemaKind: PROGRAM_LIBRARY_PAYLOAD_KIND,
      fileName,
      fileSize: fileSize > 0 ? fileSize : undefined,
      mimeType,
      fileBase64,
    };

    const serializedMeta = serializeProgramMeta(cleanMeta);
    const serializedPayload = serializeProgramPayload(payload);

    // Jika ini adalah override terhadap template bawaan (mis. attach file .gx3/.sul ke FB Misumi)
    const slug = cleanMeta.builtinSlug?.trim();
    if (slug) {
      const existingBuiltin = await withDbRetry(() =>
        prisma.flowchartDiagram.findFirst({
          where: {
            deskripsi: {
              contains: `"builtinSlug":"${slug}"`,
            },
          },
        })
      );

      if (existingBuiltin) {
        const updated = await withDbRetry(() =>
          prisma.flowchartDiagram.update({
            where: { id: existingBuiltin.id },
            data: {
              nama: rawTitle,
              deskripsi: serializedMeta,
              dataJson: serializedPayload,
              nodeCount: fileSize,
              authorName: sessionUser.nama || sessionUser.username,
            },
          })
        );
        return NextResponse.json(
          {
            success: true,
            item: {
              id: updated.id,
              title: updated.nama,
              meta: cleanMeta,
              authorName: updated.authorName,
              userId: updated.userId,
              downloadCount: updated.edgeCount,
              isBuiltin: true,
              hasDbRecord: true,
              createdAt: updated.createdAt.toISOString(),
              updatedAt: updated.updatedAt.toISOString(),
            },
          },
          { status: 200 }
        );
      }
    }

    const created = await withDbRetry(() =>
      prisma.flowchartDiagram.create({
        data: {
          nama: rawTitle,
          deskripsi: serializedMeta,
          dataJson: serializedPayload,
          userId: sessionUser.id,
          authorName: sessionUser.nama || sessionUser.username,
          nodeCount: fileSize,
          edgeCount: 0,
          projectId: null,
        },
      })
    );

    return NextResponse.json(
      {
        success: true,
        item: {
          id: created.id,
          title: created.nama,
          meta: cleanMeta,
          authorName: created.authorName,
          userId: created.userId,
          downloadCount: created.edgeCount,
          isBuiltin: Boolean(slug),
          hasDbRecord: true,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("POST /api/program-library error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal menyimpan template/file ke Library Program.",
        details: sanitizeDbError(error),
        isRetryable: true,
      },
      { status: 500 }
    );
  }
}
