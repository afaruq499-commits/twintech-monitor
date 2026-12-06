import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { requireUser } from "@/lib/auth-guard";
import { recordAuditLog } from "@/lib/audit-log";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  getAllUsersAsync,
  getUserByIdAsync,
  updateSelfCredentialsAsync,
  updateTeamUserByAdminAsync,
} from "@/lib/users-store";

export const dynamic = "force-dynamic";

const updateSelfSchema = z.object({
  action: z.literal("UPDATE_SELF").default("UPDATE_SELF"),
  currentPassword: z.string().max(200).optional(),
  newUsername: z.string().trim().min(2).max(80).optional(),
  newNama: z.string().trim().min(1).max(150).optional(),
  newPassword: z.string().max(200).optional(),
});

const updateTeamUserSchema = z.object({
  action: z.literal("UPDATE_TEAM_USER"),
  targetUserId: z.string().trim().min(1, "ID pengguna target diperlukan.").max(80),
  newUsername: z.string().trim().min(2).max(80).optional(),
  newNama: z.string().trim().min(1).max(150).optional(),
  newJabatan: z.string().trim().min(1).max(200).optional(),
  newPassword: z.string().max(200).optional(),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;
    const session = auth.user;

    const currentUser = await getUserByIdAsync(session.id);
    const isAdmin = session.role === "ADMIN";

    let teamUsers: Array<{
      id: string;
      username: string;
      nama: string;
      role: string;
      jabatan: string;
      avatarText: string;
      warna: string;
    }> = [];

    if (isAdmin) {
      teamUsers = (await getAllUsersAsync()).map((u) => ({
        id: u.id,
        username: u.username,
        nama: u.nama,
        role: u.role,
        jabatan: u.jabatan,
        avatarText: u.avatarText,
        warna: u.warna,
      }));
    }

    return NextResponse.json({
      currentUser: currentUser
        ? {
            id: currentUser.id,
            username: currentUser.username,
            nama: currentUser.nama,
            role: currentUser.role,
            jabatan: currentUser.jabatan,
            avatarText: currentUser.avatarText,
            warna: currentUser.warna,
          }
        : session,
      teamUsers,
      isAdmin,
    });
  } catch (err) {
    console.error("GET /api/auth/users error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil data akun pengguna." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;
    const session = auth.user;

    const rateLimited = enforceRateLimit(
      request,
      RATE_LIMIT_PRESETS.AUTH_MUTATION,
      session.id
    );
    if (rateLimited) return rateLimited;

    const body = await request.json().catch(() => null);
    const action = body?.action || "UPDATE_SELF";

    // 1. Aksi ubah profil sendiri (Username, Nama, Password)
    if (action === "UPDATE_SELF") {
      const parsed = updateSelfSchema.safeParse({ ...body, action: "UPDATE_SELF" });
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Input perubahan profil tidak valid." },
          { status: 400 }
        );
      }

      const d = parsed.data;
      const result = await updateSelfCredentialsAsync({
        userId: session.id,
        currentPassword: d.currentPassword,
        newUsername: d.newUsername,
        newNama: d.newNama,
        newPassword: d.newPassword,
      });

      if (!result.success || !result.user) {
        return NextResponse.json(
          { error: result.error || "Gagal memperbarui kredensial Anda." },
          { status: 400 }
        );
      }

      const token = await createSessionToken(result.user);
      const res = NextResponse.json({
        ok: true,
        message: "Kredensial akun Anda berhasil diperbarui.",
        user: result.user,
      });

      res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());

      await recordAuditLog({
        user: session,
        action: "UPDATE_SELF_CREDENTIALS",
        entity: "app_user",
        entityId: session.id,
        request,
        metadata: {
          changedUsername: Boolean(d.newUsername && d.newUsername !== session.username),
          changedPassword: Boolean(d.newPassword?.trim()),
        },
      });

      return res;
    }

    // 2. Aksi kelola akun anggota tim oleh Admin
    if (action === "UPDATE_TEAM_USER") {
      if (session.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Hanya Admin yang dapat mengelola kredensial akun tim." },
          { status: 403 }
        );
      }

      const parsed = updateTeamUserSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Input pengelolaan akun tim tidak valid." },
          { status: 400 }
        );
      }

      const d = parsed.data;
      const result = await updateTeamUserByAdminAsync({
        targetUserId: d.targetUserId,
        newUsername: d.newUsername,
        newNama: d.newNama,
        newJabatan: d.newJabatan,
        newPassword: d.newPassword,
      });

      if (!result.success || !result.user) {
        return NextResponse.json(
          { error: result.error || "Gagal memperbarui akun anggota tim." },
          { status: 400 }
        );
      }

      await recordAuditLog({
        user: session,
        action: "ADMIN_UPDATE_USER",
        entity: "app_user",
        entityId: d.targetUserId,
        request,
        metadata: {
          targetUsername: result.user.username,
          resetPassword: Boolean(d.newPassword?.trim()),
        },
      });

      return NextResponse.json({
        ok: true,
        message: `Akun "${result.user.nama}" (${result.user.username}) berhasil diperbarui.`,
        user: result.user,
      });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/auth/users error:", err);
    return NextResponse.json(
      { error: "Gagal memproses perubahan akun." },
      { status: 500 }
    );
  }
}
