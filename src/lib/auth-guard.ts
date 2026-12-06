import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser, type UserRole } from "@/lib/auth";

export type GuardResult =
  | { user: SessionUser; response: null }
  | { user: null; response: NextResponse };

/**
 * Memastikan request API berasal dari pengguna dengan sesi JWT valid di server.
 * Tidak hanya mengandalkan middleware (defense-in-depth).
 */
export async function requireUser(): Promise<GuardResult> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Sesi berakhir atau tidak terotorisasi. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }
  return { user, response: null };
}

/**
 * Memastikan pengguna terautentikasi dan memiliki salah satu role yang diizinkan.
 */
export async function requireRole(
  allowedRoles: UserRole | UserRole[]
): Promise<GuardResult> {
  const auth = await requireUser();
  if (auth.response) return auth;

  const allowed = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  if (!allowed.includes(auth.user.role)) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Akses ditolak. Anda tidak memiliki izin untuk aksi ini." },
        { status: 403 }
      ),
    };
  }

  return auth;
}

/**
 * Guard untuk Server Components (halaman dan layout non-publik).
 */
export async function requirePageUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requirePageAdmin(): Promise<SessionUser> {
  const user = await requirePageUser();
  if (user.role !== "ADMIN") {
    redirect("/");
  }
  return user;
}
