import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { requireUser } from "@/lib/auth-guard";
import { getCatalogComponents } from "@/lib/catalog-queries";
import { getHistoricalMlSamples } from "@/lib/data-queries";
import { recommendComponentsWithMl } from "@/lib/ml-recommender";

const mlRecommendSchema = z.object({
  description: z
    .string()
    .trim()
    .min(
      1,
      "Masukkan deskripsi singkat komponen inti proyek terlebih dahulu (mis. 3 valve, 1 robot Yaskawa tipe a, dan 2 motor servo seri b)."
    )
    .max(4000),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = mlRecommendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Masukkan deskripsi singkat komponen inti proyek terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    const [catalog, historicalSamples] = await Promise.all([
      getCatalogComponents(),
      getHistoricalMlSamples(),
    ]);

    const result = recommendComponentsWithMl(
      parsed.data.description,
      catalog,
      historicalSamples
    );

    return NextResponse.json({ result });
  } catch (err) {
    return apiErrorResponse("POST /api/ml/recommend", err, "Gagal menjalankan analisis Machine Learning komponen.");
  }
}
