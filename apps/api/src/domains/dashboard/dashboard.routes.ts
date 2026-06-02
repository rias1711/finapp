import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { dashboardService } from "./dashboard.service.js";
import { requireAuth } from "../../shared/middleware/auth.middleware.js";

export async function dashboardRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  app.get("/summary", async (req, reply) => {
    const now = new Date();
    const { year, month } = z
      .object({
        year: z.coerce.number().min(2020).max(2100).default(now.getFullYear()),
        month: z.coerce.number().min(1).max(12).default(now.getMonth() + 1),
      })
      .parse(req.query);

    const summary = await dashboardService.getSummary(req.user.id, year, month);
    reply.send({ success: true, data: summary });
  });
}
