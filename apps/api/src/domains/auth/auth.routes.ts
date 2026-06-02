import type { FastifyInstance } from "fastify";
import { RegisterSchema, LoginSchema } from "@finapp/shared";
import { authService } from "./auth.service.js";
import { requireAuth } from "../../shared/middleware/auth.middleware.js";
import { verifyTurnstile } from "../../shared/utils/turnstile.js";

export async function authRoutes(app: FastifyInstance) {
  // POST /api/auth/register
  app.post("/register", async (req, reply) => {
    const { captchaToken, ...body } = req.body as Record<string, unknown>;
    await verifyTurnstile(captchaToken as string | undefined);
    const input = RegisterSchema.parse(body);
    const { user, sessionCookie } = await authService.register(input);

    reply
      .setCookie(sessionCookie.name, sessionCookie.value, sessionCookie.attributes)
      .status(201)
      .send({ success: true, data: { user } });
  });

  // POST /api/auth/login
  app.post("/login", async (req, reply) => {
    const { captchaToken, ...body } = req.body as Record<string, unknown>;
    await verifyTurnstile(captchaToken as string | undefined);
    const input = LoginSchema.parse(body);
    const { user, sessionCookie } = await authService.login(input);

    reply
      .setCookie(sessionCookie.name, sessionCookie.value, sessionCookie.attributes)
      .send({ success: true, data: { user } });
  });

  // POST /api/auth/logout
  app.post("/logout", { preHandler: [requireAuth] }, async (req, reply) => {
    const blankCookie = await authService.logout(req.session.id);
    reply
      .setCookie(blankCookie.name, blankCookie.value, blankCookie.attributes)
      .send({ success: true, data: null });
  });

  // GET /api/auth/me
  app.get("/me", { preHandler: [requireAuth] }, async (req, reply) => {
    reply.send({
      success: true,
      data: {
        user: req.user,
      },
    });
  });
}
