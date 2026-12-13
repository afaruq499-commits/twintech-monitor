import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  buildContentDisposition,
  decodeDataUri,
  inferMimeTypeFromFileName,
  isSafeRedirectUrl,
  isValidProjectAssetType,
} from "@/lib/project-asset-utils";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "Sesi berakhir, silakan login kembali." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const download =
      searchParams.get("download") === "1" ||
      searchParams.get("download") === "true";

    if (!isValidProjectAssetType(type)) {
      return NextResponse.json(
        { error: "Tipe aset proyek tidak valid." },
        { status: 400 }
      );
    }

    if (type === "flowchart") {
      const project = await prisma.project.findUnique({
        where: { id },
        select: { flowSequenceJson: true },
      });
      if (!project) {
        return NextResponse.json(
          { error: "Proyek tidak ditemukan." },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { type, data: project.flowSequenceJson ?? null },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    if (type === "panel_layout") {
      const project = await prisma.project.findUnique({
        where: { id },
        select: { panelLayoutJson: true },
      });
      if (!project) {
        return NextResponse.json(
          { error: "Proyek tidak ditemukan." },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { type, data: project.panelLayoutJson ?? null },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    if (type === "plc_addresses") {
      const project = await prisma.project.findUnique({
        where: { id },
        select: { plcAddressesJson: true },
      });
      if (!project) {
        return NextResponse.json(
          { error: "Proyek tidak ditemukan." },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { type, data: project.plcAddressesJson ?? null },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    let rawUrl: string | null = null;
    let fileName = "download";

    if (type === "wiring_pdf") {
      const project = await prisma.project.findUnique({
        where: { id },
        select: {
          wiringDiagramPdfUrl: true,
          wiringDiagramPdfName: true,
        },
      });
      rawUrl = project?.wiringDiagramPdfUrl?.trim() ?? null;
      fileName = project?.wiringDiagramPdfName?.trim() || "diagram-wiring.pdf";
    } else if (type === "plc_program") {
      const project = await prisma.project.findUnique({
        where: { id },
        select: {
          plcProgramFileUrl: true,
          plcProgramFileName: true,
        },
      });
      rawUrl = project?.plcProgramFileUrl?.trim() ?? null;
      fileName = project?.plcProgramFileName?.trim() || "program-plc.bin";
    } else if (type === "hmi_program") {
      const project = await prisma.project.findUnique({
        where: { id },
        select: {
          hmiProgramFileUrl: true,
          hmiProgramFileName: true,
        },
      });
      rawUrl = project?.hmiProgramFileUrl?.trim() ?? null;
      fileName = project?.hmiProgramFileName?.trim() || "program-hmi.bin";
    }

    if (!rawUrl) {
      return NextResponse.json(
        { error: "Berkas proyek tidak ditemukan." },
        { status: 404 }
      );
    }

    if (rawUrl.startsWith("data:")) {
      const decoded = decodeDataUri(rawUrl);
      if (!decoded) {
        return NextResponse.json(
          { error: "Format berkas tidak valid." },
          { status: 400 }
        );
      }

      const contentType =
        !decoded.mimeType || decoded.mimeType === "application/octet-stream"
          ? inferMimeTypeFromFileName(fileName, decoded.mimeType)
          : decoded.mimeType;

      const isInlinePreviewable =
        type === "wiring_pdf" &&
        (contentType === "application/pdf" || contentType.startsWith("image/"));
      const mode: "inline" | "attachment" =
        download || !isInlinePreviewable ? "attachment" : "inline";

      return new NextResponse(new Uint8Array(decoded.buffer), {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": buildContentDisposition(fileName, mode),
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }

    if (isSafeRedirectUrl(rawUrl)) {
      return NextResponse.redirect(new URL(rawUrl, request.url));
    }

    return NextResponse.json(
      { error: "URL berkas proyek tidak valid." },
      { status: 400 }
    );
  } catch (err) {
    console.error("GET /api/projects/[id]/asset error:", err);
    return NextResponse.json(
      { error: "Gagal memuat aset proyek." },
      { status: 500 }
    );
  }
}
