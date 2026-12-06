import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;
    return NextResponse.json({ authenticated: true, user: auth.user });
  } catch {
    return NextResponse.json(
      { error: "Gagal mengambil sesi pengguna." },
      { status: 500 }
    );
  }
}
