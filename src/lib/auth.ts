import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { SessionUser, UserRole } from "./users";

export type { SessionUser, UserRole };
export const SESSION_COOKIE_NAME = "pm_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 hari

const globalForAuth = globalThis as unknown as {
  __pmEphemeralSecret?: Uint8Array;
};

function getEphemeralDevSecret(): Uint8Array {
  if (!globalForAuth.__pmEphemeralSecret) {
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);
    globalForAuth.__pmEphemeralSecret = bytes;
  }
  return globalForAuth.__pmEphemeralSecret;
}

function getSecretKey(): Uint8Array {
  const configured = (
    process.env.SESSION_SECRET ||
    process.env.JWT_SECRET ||
    ""
  ).trim();

  if (configured.length >= 32) {
    return new TextEncoder().encode(configured);
  }

  const isProdRuntime =
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build";

  if (isProdRuntime) {
    throw new Error(
      "SESSION_SECRET wajib dikonfigurasi minimal 32 karakter pada environment produksi."
    );
  }

  return getEphemeralDevSecret();
}

export function getSessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function createSessionToken(
  user: SessionUser
): Promise<string> {
  return new SignJWT({
    sub: user.id,
    username: user.username,
    nama: user.nama,
    role: user.role,
    jabatan: user.jabatan,
    avatarText: user.avatarText,
    warna: user.warna,
    authenticated: true,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<boolean> {
  const parsed = await parseSessionToken(token);
  return parsed !== null;
}

export async function parseSessionToken(
  token: string | undefined | null
): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (payload.authenticated !== true) return null;
    if (
      typeof payload.sub !== "string" ||
      !payload.sub.trim() ||
      typeof payload.username !== "string" ||
      !payload.username.trim()
    ) {
      return null;
    }

    const role: UserRole =
      payload.role === "ADMIN"
        ? "ADMIN"
        : payload.role === "MEMBER"
          ? "MEMBER"
          : "MEMBER";

    return {
      id: payload.sub,
      username: payload.username,
      nama: (typeof payload.nama === "string" && payload.nama) || payload.username,
      role,
      jabatan:
        (typeof payload.jabatan === "string" && payload.jabatan) ||
        "Tim Engineering",
      avatarText:
        (typeof payload.avatarText === "string" && payload.avatarText) ||
        payload.username.slice(0, 2).toUpperCase(),
      warna:
        (typeof payload.warna === "string" && payload.warna) || "#F05232",
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return parseSessionToken(token);
  } catch {
    return null;
  }
}

export async function isAuthenticated(): Promise<boolean> {
  const user = await getSessionUser();
  return user !== null;
}
