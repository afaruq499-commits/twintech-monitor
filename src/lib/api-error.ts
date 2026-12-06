import { NextResponse } from "next/server";
import { sanitizeDbError } from "@/lib/db";

export function isProdMode(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Mengembalikan pesan error yang aman untuk dikirim ke client.
 * Pada environment produksi, detail exception/Prisma tidak pernah diekspos ke client.
 */
export function safeErrorMessage(error: unknown, fallbackMessage: string): string {
  if (isProdMode()) {
    return fallbackMessage;
  }
  if (error instanceof Error && error.message) {
    return `${fallbackMessage} (${sanitizeDbError(error)})`;
  }
  return fallbackMessage;
}

export function apiErrorResponse(
  routeTag: string,
  error: unknown,
  fallbackMessage: string,
  status = 500
): NextResponse {
  console.error(`${routeTag} error:`, sanitizeDbError(error));
  return NextResponse.json(
    { error: fallbackMessage },
    { status }
  );
}

/**
 * Ekstrak alamat IP client dari header reverse proxy standar (Vercel / Cloudflare).
 */
export function getClientIp(request?: Request | null): string {
  if (!request) return "unknown";
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}
