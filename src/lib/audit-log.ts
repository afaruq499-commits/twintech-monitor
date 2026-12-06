import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";
import { getClientIp } from "@/lib/api-error";

export interface AuditLogInput {
  user?: SessionUser | null;
  actorUsername?: string | null;
  actorRole?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  request?: Request | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown> | null;
}

const SENSITIVE_META_KEYS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "passwordhash",
  "passwordhashes",
  "secret",
  "token",
  "apikey",
  "authorization",
]);

function scrubMetadata(
  meta: Record<string, unknown> | null | undefined
): string | null {
  if (!meta) return null;
  const safe: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(meta)) {
    if (SENSITIVE_META_KEYS.has(key.toLowerCase())) continue;
    safe[key] = val;
  }
  const json = JSON.stringify(safe);
  return json.length > 2000 ? `${json.slice(0, 1990)}...` : json;
}

/**
 * Mencatat audit trail aplikasi ke tabel `audit_logs`.
 * Fail-open: kegagalan menulis audit log (termasuk bila tabel belum dimigrasi)
 * TIDAK pernah membatalkan request utama.
 */
export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const actorId = input.user?.id ?? null;
    const actorUsername =
      input.user?.username ?? input.actorUsername ?? null;
    const actorRole = input.user?.role ?? input.actorRole ?? null;
    const ipAddress =
      input.ipAddress ?? getClientIp(input.request) ?? null;

    await prisma.auditLog.create({
      data: {
        actorId,
        actorUsername,
        actorRole,
        action: input.action.slice(0, 100),
        entity: input.entity.slice(0, 100),
        entityId: input.entityId ? String(input.entityId).slice(0, 120) : null,
        ipAddress: ipAddress ? String(ipAddress).slice(0, 64) : null,
        metadataJson: scrubMetadata(input.metadata),
      },
    });
  } catch {
    // Fail-open agar request bisnis utama tidak terganggu
  }
}
