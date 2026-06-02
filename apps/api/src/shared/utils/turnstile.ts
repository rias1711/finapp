import { env } from "../../config/env.js";
import { AppError } from "../errors/index.js";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verifyTurnstile(token: string | undefined): Promise<void> {
  if (!token) {
    throw AppError.validation("CAPTCHA token is required");
  }

  const res = await fetch(VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      secret: env.TURNSTILE_SECRET_KEY,
      response: token,
    }),
  });

  const data = (await res.json()) as { success: boolean; "error-codes"?: string[] };

  if (!data.success) {
    throw AppError.validation("CAPTCHA verification failed");
  }
}
