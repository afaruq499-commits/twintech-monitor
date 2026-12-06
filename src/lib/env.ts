import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PHASE: z.string().optional(),
  DATABASE_URL: z.string().min(1).optional(),
  DIRECT_URL: z.string().min(1).optional(),
  SESSION_SECRET: z.string().optional(),
  JWT_SECRET: z.string().optional(),
  APP_PASSWORD: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function isProductionRuntime(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  );
}

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]?.message ?? "Konfigurasi environment tidak valid.";
    throw new Error(`[Env Validation] ${issue}`);
  }

  const env = parsed.data;
  const sessionSecret = (env.SESSION_SECRET || env.JWT_SECRET || "").trim();

  if (isProductionRuntime()) {
    if (!sessionSecret || sessionSecret.length < 32) {
      throw new Error(
        "[Env Validation] SESSION_SECRET wajib diset minimal 32 karakter pada environment produksi."
      );
    }
    if (!env.DATABASE_URL && !process.env.DB_HOST) {
      throw new Error(
        "[Env Validation] DATABASE_URL wajib diset pada environment produksi."
      );
    }
  }

  if (process.env.NODE_ENV !== "test") {
    cachedEnv = env;
  }
  return env;
}

export function getConfiguredAppPassword(): string | null {
  const env = getServerEnv();
  const pw = env.APP_PASSWORD?.trim();
  if (!pw || pw.length < 8) return null;
  return pw;
}
