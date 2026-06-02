import { z } from "zod";
import "dotenv/config";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3001),
  HOST: z.string().default("0.0.0.0"),

  // Database
  DATABASE_URL: z.string().url(),

  // Auth
  LUCIA_SECRET: z.string().min(32),

  // CORS
  CORS_ORIGIN: z.string().default("http://localhost:3000"),

  // Rate limiting
  RATE_LIMIT_MAX: z.coerce.number().default(100),

  // Turnstile CAPTCHA
  TURNSTILE_SECRET_KEY: z.string().default("1x0000000000000000000000000000000AA"),

  // Market data (optional for MVP)
  MARKET_API_URL: z.string().url().optional(),
  MARKET_API_KEY: z.string().optional(),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
