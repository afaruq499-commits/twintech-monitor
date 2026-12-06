import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/api-error";

interface BucketEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, BucketEntry>();

export interface RateLimitConfig {
  bucket: string;
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function cleanupExpired(now: number) {
  if (memoryBuckets.size < 2000) return;
  for (const [k, entry] of memoryBuckets.entries()) {
    if (entry.resetAt <= now) {
      memoryBuckets.delete(k);
    }
  }
}

/**
 * Rate limiter in-memory sliding window sederhana (tanpa layanan eksternal berbayar).
 * Fail-open: bila terjadi kegagalan internal, request tetap diizinkan agar operasional tidak terblokir.
 */
export function checkRateLimit(
  request: Request | null | undefined,
  config: RateLimitConfig,
  extraKey?: string
): RateLimitResult {
  try {
    const now = Date.now();
    cleanupExpired(now);

    const ip = getClientIp(request);
    const key = extraKey
      ? `${config.bucket}:${ip}:${extraKey.toLowerCase()}`
      : `${config.bucket}:${ip}`;

    const existing = memoryBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      memoryBuckets.set(key, {
        count: 1,
        resetAt: now + config.windowMs,
      });
      return {
        allowed: true,
        remaining: Math.max(0, config.maxRequests - 1),
        retryAfterSeconds: 0,
      };
    }

    existing.count += 1;
    if (existing.count > config.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      );
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, config.maxRequests - existing.count),
      retryAfterSeconds: 0,
    };
  } catch {
    // Fail-open sesuai kebijakan ketersediaan layanan
    return { allowed: true, remaining: 1, retryAfterSeconds: 0 };
  }
}

export function enforceRateLimit(
  request: Request,
  config: RateLimitConfig,
  extraKey?: string
): NextResponse | null {
  const res = checkRateLimit(request, config, extraKey);
  if (res.allowed) return null;

  return NextResponse.json(
    {
      error: `Terlalu banyak permintaan. Coba lagi dalam ${res.retryAfterSeconds} detik.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(res.retryAfterSeconds),
      },
    }
  );
}

export const RATE_LIMIT_PRESETS = {
  LOGIN: { bucket: "auth-login", maxRequests: 15, windowMs: 15 * 60 * 1000 },
  AUTH_MUTATION: { bucket: "auth-mut", maxRequests: 25, windowMs: 15 * 60 * 1000 },
  UPLOAD_IMPORT: { bucket: "upload-import", maxRequests: 40, windowMs: 5 * 60 * 1000 },
  EXPORT: { bucket: "export", maxRequests: 80, windowMs: 5 * 60 * 1000 },
} as const;
