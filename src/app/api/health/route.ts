import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { checkDatabaseHealth } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const [dbHealth, session] = await Promise.all([
    checkDatabaseHealth(),
    getSessionUser().catch(() => null),
  ]);

  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      {
        status: dbHealth.healthy ? "ok" : "degraded",
        timestamp: new Date().toISOString(),
      },
      { status: dbHealth.healthy ? 200 : 503 }
    );
  }

  return NextResponse.json(
    {
      status: dbHealth.healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        connected: dbHealth.healthy,
        provider: dbHealth.provider,
        latencyMs: dbHealth.latencyMs,
      },
    },
    { status: dbHealth.healthy ? 200 : 503 }
  );
}
