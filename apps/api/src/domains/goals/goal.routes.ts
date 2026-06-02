import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CreateGoalSchema,
  AddGoalContributionSchema,
} from "@finapp/shared";
import { goalService } from "./goal.service.js";
import { requireAuth } from "../../shared/middleware/auth.middleware.js";

export async function goalRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /api/goals
  app.get("/", async (req, reply) => {
    const goals = await goalService.getUserGoals(req.user.id);
    reply.send({ success: true, data: goals });
  });

  // POST /api/goals/compound-calculator
  app.post("/compound-calculator", async (req, reply) => {
    const input = z
      .object({
        presentValue: z.string(),
        annualReturnRate: z.string(),
        monthlyContribution: z.string(),
        months: z.number().int().min(1),
      })
      .parse(req.body);
    const result = await goalService.compoundCalculator(input);
    reply.send({ success: true, data: result });
  });

  // POST /api/goals
  app.post("/", async (req, reply) => {
    const input = CreateGoalSchema.parse(req.body);
    const goal = await goalService.createGoal(req.user.id, input);
    reply.status(201).send({ success: true, data: goal });
  });

  // GET /api/goals/:goalId
  app.get("/:goalId", async (req, reply) => {
    const { goalId } = req.params as { goalId: string };
    const goal = await goalService.getGoalById(req.user.id, goalId);
    reply.send({ success: true, data: goal });
  });

  // PATCH /api/goals/:goalId
  app.patch("/:goalId", async (req, reply) => {
    const { goalId } = req.params as { goalId: string };
    const input = CreateGoalSchema.partial().parse(req.body);
    const goal = await goalService.updateGoal(req.user.id, goalId, input);
    reply.send({ success: true, data: goal });
  });

  // DELETE /api/goals/:goalId
  app.delete("/:goalId", async (req, reply) => {
    const { goalId } = req.params as { goalId: string };
    await goalService.softDelete(req.user.id, goalId);
    reply.send({ success: true, data: null });
  });

  // GET /api/goals/:goalId/contributions
  app.get("/:goalId/contributions", async (req, reply) => {
    const { goalId } = req.params as { goalId: string };
    const contributions = await goalService.getContributions(req.user.id, goalId);
    reply.send({ success: true, data: contributions });
  });

  // POST /api/goals/:goalId/contributions
  app.post("/:goalId/contributions", async (req, reply) => {
    const { goalId } = req.params as { goalId: string };
    const input = AddGoalContributionSchema.parse(req.body);
    const contribution = await goalService.addContribution(req.user.id, goalId, input);
    reply.status(201).send({ success: true, data: contribution });
  });
}
