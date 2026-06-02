import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { env } from "./config/env.js";
import { errorHandler } from "./shared/errors/index.js";

import { authRoutes } from "./domains/auth/auth.routes.js";
import { personalRoutes } from "./domains/personal/personal.routes.js";
import { loanRoutes } from "./domains/loans/loan.routes.js";
import { goalRoutes } from "./domains/goals/goal.routes.js";
import { investRoutes } from "./domains/invest/invest.routes.js";
import { businessRoutes } from "./domains/business/business.routes.js";
import { dashboardRoutes } from "./domains/dashboard/dashboard.routes.js";

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === "production" ? "warn" : "info",
      transport:
        env.NODE_ENV !== "production"
          ? { target: "pino-pretty", options: { colorize: true } }
          : undefined,
    },
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });
  await app.register(cookie, { secret: env.LUCIA_SECRET });
  await app.register(rateLimit, { max: env.RATE_LIMIT_MAX, timeWindow: "1 minute" });

  app.setErrorHandler(errorHandler);

  app.get("/health", async () => ({
    status: "ok",
    timestamp: new Date().toISOString(),
  }));

  await app.register(authRoutes,     { prefix: "/api/auth" });
  await app.register(personalRoutes, { prefix: "/api/personal" });
  await app.register(loanRoutes,     { prefix: "/api/loans" });
  await app.register(goalRoutes,     { prefix: "/api/goals" });
  await app.register(investRoutes,   { prefix: "/api/invest" });
  await app.register(businessRoutes, { prefix: "/api/business" });
  await app.register(dashboardRoutes,{ prefix: "/api/dashboard" });

  return app;
}

const app = await buildApp();

try {
  await app.listen({ port: env.PORT, host: env.HOST });
  console.log(`🚀 API running at http://${env.HOST}:${env.PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
