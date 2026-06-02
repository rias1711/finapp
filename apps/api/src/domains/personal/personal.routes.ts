import type { FastifyInstance } from "fastify";
import {
  CreateTransactionSchema,
  UpdateTransactionSchema,
  ListTransactionsSchema,
  CreateBudgetSchema,
  CreateAccountSchema,
} from "@finapp/shared";
import { z } from "zod";
import { personalService } from "./personal.service.js";
import { requireAuth } from "../../shared/middleware/auth.middleware.js";

export async function personalRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // ── Accounts ──────────────────────────────────────────────────────────────

  app.get("/accounts", async (req, reply) => {
    const accounts = await personalService.getAccounts(req.user.id);
    reply.send({ success: true, data: accounts });
  });

  app.post("/accounts", async (req, reply) => {
    const input = CreateAccountSchema.parse(req.body);
    const account = await personalService.createAccount(req.user.id, input);
    reply.status(201).send({ success: true, data: account });
  });

  // ── Transactions ──────────────────────────────────────────────────────────

  app.get("/transactions", async (req, reply) => {
    const params = ListTransactionsSchema.parse(req.query);
    const result = await personalService.listTransactions(req.user.id, params);
    reply.send({ success: true, data: result });
  });

  app.post("/transactions", async (req, reply) => {
    const input = CreateTransactionSchema.parse(req.body);
    const tx = await personalService.createTransaction(req.user.id, input);
    reply.status(201).send({ success: true, data: tx });
  });

  app.patch("/transactions/:txId", async (req, reply) => {
    const { txId } = req.params as { txId: string };
    const input = UpdateTransactionSchema.parse(req.body);
    const tx = await personalService.updateTransaction(req.user.id, txId, input);
    reply.send({ success: true, data: tx });
  });

  app.delete("/transactions/:txId", async (req, reply) => {
    const { txId } = req.params as { txId: string };
    await personalService.softDeleteTransaction(req.user.id, txId);
    reply.send({ success: true, data: null });
  });

  // ── Budgets ───────────────────────────────────────────────────────────────

  app.get("/budgets", async (req, reply) => {
    const { year, month } = z
      .object({
        year: z.coerce.number().min(2020).max(2100),
        month: z.coerce.number().min(1).max(12),
      })
      .parse(req.query);
    const budgets = await personalService.getBudgets(req.user.id, year, month);
    reply.send({ success: true, data: budgets });
  });

  app.post("/budgets", async (req, reply) => {
    const input = CreateBudgetSchema.parse(req.body);
    const budget = await personalService.createBudget(req.user.id, input);
    reply.status(201).send({ success: true, data: budget });
  });

  // ── Stats ─────────────────────────────────────────────────────────────────

  app.get("/stats", async (req, reply) => {
    const { year, month } = z
      .object({
        year: z.coerce.number().min(2020).max(2100),
        month: z.coerce.number().min(1).max(12),
      })
      .parse(req.query);
    const stats = await personalService.getMonthlyStats(req.user.id, year, month);
    reply.send({ success: true, data: stats });
  });

  app.get("/stats/categories", async (req, reply) => {
    const { year, month } = z
      .object({
        year: z.coerce.number().min(2020).max(2100),
        month: z.coerce.number().min(1).max(12),
      })
      .parse(req.query);
    const breakdown = await personalService.getCategoryBreakdown(req.user.id, year, month);
    reply.send({ success: true, data: breakdown });
  });
}
