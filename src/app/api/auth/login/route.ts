import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit-log";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import { toSessionUser } from "@/lib/users";
import { authenticateUserAsync } from "@/lib/users-store";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi.").max(80),
  password: z.string().min(1, "Password wajib diisi.").max(200),
  role: z.enum(["ADMIN", "MEMBER"]).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Username dan password wajib diisi.",
        },
        { status: 400 }
      );
    }

    const { username, password, role } = parsed.data;

    const rateLimited = enforceRateLimit(
      request,
      RATE_LIMIT_PRESETS.LOGIN,
      username
    );
    if (rateLimited) {
      await recordAuditLog({
        actorUsername: username,
        actorRole: role ?? null,
        action: "LOGIN_RATE_LIMITED",
        entity: "auth",
        request,
      });
      return rateLimited;
    }

    const user = await authenticateUserAsync(username, password, role);

    if (!user) {
      await recordAuditLog({
        actorUsername: username,
        actorRole: role ?? null,
        action: "LOGIN_FAILED",
        entity: "auth",
        request,
      });
      return NextResponse.json(
        { error: "Username atau password yang Anda masukkan tidak valid." },
        { status: 401 }
      );
    }

    const sessionUser = toSessionUser(user);
    const token = await createSessionToken(sessionUser);
    const res = NextResponse.json({ ok: true, user: sessionUser });

    res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());

    await recordAuditLog({
      user: sessionUser,
      action: "LOGIN_SUCCESS",
      entity: "auth",
      entityId: sessionUser.id,
      request,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses permintaan login." },
      { status: 400 }
    );
  }
}
