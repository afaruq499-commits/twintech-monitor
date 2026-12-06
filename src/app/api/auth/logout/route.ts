import { NextResponse } from "next/server";
import {
  getSessionCookieOptions,
  getSessionUser,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit-log";

export async function POST(request: Request) {
  const user = await getSessionUser().catch(() => null);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", getSessionCookieOptions(0));

  if (user) {
    await recordAuditLog({
      user,
      action: "LOGOUT",
      entity: "auth",
      entityId: user.id,
      request,
    });
  }

  return res;
}
