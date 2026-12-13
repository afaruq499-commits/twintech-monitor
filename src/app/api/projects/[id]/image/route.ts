import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const project = await prisma.project.findUnique({
      where: { id },
      select: { gambarUrl: true },
    });

    const gambarUrl = project?.gambarUrl?.trim();
    if (!gambarUrl) {
      return NextResponse.json(
        { error: "Gambar proyek tidak ditemukan." },
        { status: 404 }
      );
    }

    if (gambarUrl.startsWith("data:")) {
      const commaIdx = gambarUrl.indexOf(",");
      if (commaIdx === -1) {
        return NextResponse.json(
          { error: "Format gambar tidak valid." },
          { status: 400 }
        );
      }

      const header = gambarUrl.slice(5, commaIdx);
      const base64Payload = gambarUrl.slice(commaIdx + 1);
      const isBase64 = header.includes(";base64");
      const mimeType = header.split(";")[0] || "image/png";

      const buffer = isBase64
        ? Buffer.from(base64Payload, "base64")
        : Buffer.from(decodeURIComponent(base64Payload), "utf8");

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        },
      });
    }

    return NextResponse.redirect(new URL(gambarUrl, request.url));
  } catch (err) {
    console.error("GET /api/projects/[id]/image error:", err);
    return NextResponse.json(
      { error: "Gagal memuat gambar proyek." },
      { status: 500 }
    );
  }
}
