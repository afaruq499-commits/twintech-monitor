import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireRole, requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { fromIsoDateStr } from "@/lib/date-utils";
import { projectSchema } from "@/lib/validation/schemas";
import {
  ADMIN_MANUAL_CHECKLIST_KEYS,
  parseFileChecklistJson,
} from "@/lib/project-checklist";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = projectSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid" },
        { status: 400 }
      );
    }
    const d = parsed.data;

    let finalFileChecklistJson = d.fileChecklistJson;
    if (d.fileChecklistJson !== undefined) {
      const isAdmin = auth.user.role === "ADMIN";
      if (!isAdmin) {
        // Non-admin (Member) tidak dapat mengubah status berkas khusus Admin
        const existing = await prisma.project.findUnique({
          where: { id },
          select: { fileChecklistJson: true },
        });
        const currentChecklist = parseFileChecklistJson(existing?.fileChecklistJson);
        const incomingChecklist = parseFileChecklistJson(d.fileChecklistJson);

        ADMIN_MANUAL_CHECKLIST_KEYS.forEach((adminKey) => {
          if (currentChecklist[adminKey]) {
            incomingChecklist[adminKey] = currentChecklist[adminKey];
          } else {
            delete incomingChecklist[adminKey];
          }
        });
        finalFileChecklistJson = JSON.stringify(incomingChecklist);
      }
    }

    const updated = await prisma.project.update({
      where: { id },
      data: {
        ...(d.kode !== undefined ? { kode: d.kode } : {}),
        ...(d.nama !== undefined ? { nama: d.nama } : {}),
        ...(d.client !== undefined ? { client: d.client } : {}),
        ...(d.komponenInti !== undefined
          ? { komponenInti: d.komponenInti || null }
          : {}),
        ...(d.deskripsi !== undefined ? { deskripsi: d.deskripsi || null } : {}),
        ...(d.tanggalMulai !== undefined
          ? { tanggalMulai: fromIsoDateStr(d.tanggalMulai) }
          : {}),
        ...(d.deadline !== undefined
          ? { deadline: fromIsoDateStr(d.deadline) }
          : {}),
        ...(d.prioritas !== undefined ? { prioritas: d.prioritas } : {}),
        ...(d.tipeProyek !== undefined ? { tipeProyek: d.tipeProyek } : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.prStatus !== undefined ? { prStatus: d.prStatus } : {}),
        ...(d.catatan !== undefined ? { catatan: d.catatan || null } : {}),
        ...(d.pic !== undefined ? { pic: d.pic || null } : {}),
        ...(d.bolehParalel !== undefined ? { bolehParalel: d.bolehParalel } : {}),
        ...(d.warna !== undefined ? { warna: d.warna } : {}),
        ...(d.plcAddressesJson !== undefined
          ? { plcAddressesJson: d.plcAddressesJson || null }
          : {}),
        ...(d.gambarUrl !== undefined
          ? { gambarUrl: d.gambarUrl || null }
          : {}),
        ...(d.flowSequenceJson !== undefined
          ? { flowSequenceJson: d.flowSequenceJson || null }
          : {}),
        ...(d.wiringDiagramPdfUrl !== undefined
          ? { wiringDiagramPdfUrl: d.wiringDiagramPdfUrl || null }
          : {}),
        ...(d.wiringDiagramPdfName !== undefined
          ? { wiringDiagramPdfName: d.wiringDiagramPdfName || null }
          : {}),
        ...(d.plcProgramFileUrl !== undefined
          ? { plcProgramFileUrl: d.plcProgramFileUrl || null }
          : {}),
        ...(d.plcProgramFileName !== undefined
          ? { plcProgramFileName: d.plcProgramFileName || null }
          : {}),
        ...(d.plcProgramFileSize !== undefined
          ? { plcProgramFileSize: d.plcProgramFileSize ?? null }
          : {}),
        ...(d.hmiProgramFileUrl !== undefined
          ? { hmiProgramFileUrl: d.hmiProgramFileUrl || null }
          : {}),
        ...(d.hmiProgramFileName !== undefined
          ? { hmiProgramFileName: d.hmiProgramFileName || null }
          : {}),
        ...(d.hmiProgramFileSize !== undefined
          ? { hmiProgramFileSize: d.hmiProgramFileSize ?? null }
          : {}),
        ...(d.panelLayoutJson !== undefined
          ? { panelLayoutJson: d.panelLayoutJson || null }
          : {}),
        ...(d.fileChecklistJson !== undefined
          ? { fileChecklistJson: finalFileChecklistJson || null }
          : {}),
      },
    });

    await recordAuditLog({
      user: auth.user,
      action: "UPDATE_PROJECT",
      entity: "project",
      entityId: id,
      request,
    });

    return NextResponse.json({ project: updated });
  } catch (err) {
    return apiErrorResponse("PATCH /api/projects/[id]", err, "Gagal memperbarui proyek.");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole("ADMIN");
    if (auth.response) return auth.response;

    const { id } = await context.params;
    // Hapus WorkItemComponent lebih dulu karena NoAction FK pada Component di SQL Server
    await prisma.$transaction([
      prisma.workItemComponent.deleteMany({
        where: { component: { projectId: id } },
      }),
      prisma.project.delete({ where: { id } }),
    ]);

    await recordAuditLog({
      user: auth.user,
      action: "DELETE_PROJECT",
      entity: "project",
      entityId: id,
      request,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse("DELETE /api/projects/[id]", err, "Gagal menghapus proyek.");
  }
}
