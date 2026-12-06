import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole("ADMIN");
    if (auth.response) return auth.response;

    const { id } = await context.params;
    await prisma.workTemplate.delete({ where: { id } });

    await recordAuditLog({
      user: auth.user,
      action: "DELETE_TEMPLATE",
      entity: "work_template",
      entityId: id,
      request,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse("DELETE /api/templates/[id]", err, "Gagal menghapus template.");
  }
}
