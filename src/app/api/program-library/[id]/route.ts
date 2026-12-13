import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma, sanitizeDbError, withDbRetry } from "@/lib/db";
import { getBuiltinTemplateBySlug } from "@/lib/program-library-catalog";
import {
  deserializeProgramMeta,
  deserializeProgramPayload,
  isProgramLibraryMetaJson,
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

interface RouteParams {
  params: Promise<{ id: string }>;
}

function canMutateItem(
  ownerUserId: string | null,
  sessionUser: { id: string; role: string }
): boolean {
  if (sessionUser.role === "ADMIN") return true;
  if (!ownerUserId) return true;
  return ownerUserId === sessionUser.id;
}

export async function PUT(request: Request, { params }: RouteParams) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: "Sesi berakhir, silakan login kembali." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const formData = await request.formData();
    const rawTitle = String(formData.get("title") || "").trim();
    const rawMeta = String(formData.get("meta") || "").trim();
    const removeFile = String(formData.get("removeFile") || "") === "1";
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

    // Jika id berawalan "builtin:", upsert ke DB sebagai override resmi template bawaan
    const isVirtualBuiltin = id.startsWith("builtin:");
    const builtinSlug = isVirtualBuiltin
      ? id.slice("builtin:".length)
      : metaResult.data.builtinSlug;

    let existingRow = null;
    if (!isVirtualBuiltin) {
      existingRow = await withDbRetry(() =>
        prisma.flowchartDiagram.findUnique({ where: { id } })
      );
      if (!existingRow || !isProgramLibraryMetaJson(existingRow.deskripsi)) {
        return NextResponse.json(
          { success: false, error: "Item Library Program tidak ditemukan." },
          { status: 404 }
        );
      }
      if (!canMutateItem(existingRow.userId, sessionUser)) {
        return NextResponse.json(
          { success: false, error: "Anda tidak memiliki izin mengubah item ini." },
          { status: 403 }
        );
      }
    } else if (builtinSlug) {
      const builtinTpl = getBuiltinTemplateBySlug(builtinSlug);
      if (!builtinTpl) {
        return NextResponse.json(
          { success: false, error: "Template bawaan tidak ditemukan." },
          { status: 404 }
        );
      }
      existingRow = await withDbRetry(() =>
        prisma.flowchartDiagram.findFirst({
          where: {
            deskripsi: {
              contains: `"builtinSlug":"${builtinSlug}"`,
            },
          },
        })
      );
    }

    const existingMeta = existingRow ? deserializeProgramMeta(existingRow.deskripsi) : null;
    const existingPayload = existingRow ? deserializeProgramPayload(existingRow.dataJson) : null;

    let nextPayload: ProgramLibraryPayload = {
      schemaKind: PROGRAM_LIBRARY_PAYLOAD_KIND,
    };
    let nextFileName: string | undefined;
    let nextFileSize = 0;
    let nextMimeType: string | undefined;
    let hasBinaryPayload = false;

    if (uploadedFile instanceof File && uploadedFile.size > 0) {
      if (uploadedFile.size > MAX_PROGRAM_BINARY_BYTES) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Ukuran file melebihi batas 4 MB untuk penyimpanan cloud langsung. Gunakan tautan eksternal untuk file berukuran besar.",
          },
          { status: 400 }
        );
      }
      const bytes = await uploadedFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      nextFileName = uploadedFile.name || "program_fb.bin";
      nextFileSize = buffer.length;
      nextMimeType = uploadedFile.type || "application/octet-stream";
      hasBinaryPayload = true;
      nextPayload = {
        schemaKind: PROGRAM_LIBRARY_PAYLOAD_KIND,
        fileName: nextFileName,
        fileSize: nextFileSize,
        mimeType: nextMimeType,
        fileBase64: buffer.toString("base64"),
      };
    } else if (!removeFile && existingPayload?.fileBase64) {
      nextFileName = existingPayload.fileName ?? existingMeta?.fileName;
      nextFileSize = existingPayload.fileSize ?? existingMeta?.fileSize ?? 0;
      nextMimeType = existingPayload.mimeType ?? existingMeta?.mimeType;
      hasBinaryPayload = true;
      nextPayload = existingPayload;
    }

    const nextMeta: ProgramLibraryMeta = {
      schemaKind: PROGRAM_LIBRARY_META_KIND,
      ...metaResult.data,
      builtinSlug: builtinSlug || metaResult.data.builtinSlug,
      hasBinaryPayload,
      fileName: nextFileName,
      fileSize: nextFileSize > 0 ? nextFileSize : undefined,
      mimeType: nextMimeType,
    };

    const serializedMeta = serializeProgramMeta(nextMeta);
    const serializedPayload = serializeProgramPayload(nextPayload);

    if (existingRow) {
      const updated = await withDbRetry(() =>
        prisma.flowchartDiagram.update({
          where: { id: existingRow.id },
          data: {
            nama: rawTitle,
            deskripsi: serializedMeta,
            dataJson: serializedPayload,
            nodeCount: nextFileSize,
          },
        })
      );

      return NextResponse.json({
        success: true,
        item: {
          id: updated.id,
          title: updated.nama,
          meta: nextMeta,
          authorName: updated.authorName,
          userId: updated.userId,
          downloadCount: updated.edgeCount,
          isBuiltin: Boolean(nextMeta.builtinSlug),
          hasDbRecord: true,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
      });
    }

    const created = await withDbRetry(() =>
      prisma.flowchartDiagram.create({
        data: {
          nama: rawTitle,
          deskripsi: serializedMeta,
          dataJson: serializedPayload,
          userId: sessionUser.id,
          authorName: sessionUser.nama || sessionUser.username,
          nodeCount: nextFileSize,
          edgeCount: 0,
          projectId: null,
        },
      })
    );

    return NextResponse.json({
      success: true,
      item: {
        id: created.id,
        title: created.nama,
        meta: nextMeta,
        authorName: created.authorName,
        userId: created.userId,
        downloadCount: created.edgeCount,
        isBuiltin: Boolean(nextMeta.builtinSlug),
        hasDbRecord: true,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    });
  } catch (error: unknown) {
    console.error("PUT /api/program-library/[id] error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal memperbarui template/file program.",
        details: sanitizeDbError(error),
        isRetryable: true,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: "Sesi berakhir, silakan login kembali." },
        { status: 401 }
      );
    }

    const { id } = await params;
    if (id.startsWith("builtin:")) {
      return NextResponse.json(
        { success: false, error: "Template standar bawaan tidak dapat dihapus." },
        { status: 400 }
      );
    }

    const existing = await withDbRetry(() =>
      prisma.flowchartDiagram.findUnique({ where: { id } })
    );

    if (!existing || !isProgramLibraryMetaJson(existing.deskripsi)) {
      return NextResponse.json(
        { success: false, error: "Item Library Program tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!canMutateItem(existing.userId, sessionUser)) {
      return NextResponse.json(
        { success: false, error: "Anda tidak memiliki izin menghapus item ini." },
        { status: 403 }
      );
    }

    await withDbRetry(() => prisma.flowchartDiagram.delete({ where: { id } }));
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("DELETE /api/program-library/[id] error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal menghapus item Library Program.",
        details: sanitizeDbError(error),
        isRetryable: true,
      },
      { status: 500 }
    );
  }
}
