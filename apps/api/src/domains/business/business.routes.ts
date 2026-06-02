import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CreateProductSchema,
  CreateSaleSchema,
  CreateBusinessExpenseSchema,
  BusinessReportQuerySchema,
} from "@finapp/shared";
import { businessService } from "./business.service.js";
import { requireAuth } from "../../shared/middleware/auth.middleware.js";

export async function businessRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // ── Products ──────────────────────────────────────────────────────────────

  app.get("/products", async (req, reply) => {
    const products = await businessService.getProducts(req.user.id);
    reply.send({ success: true, data: products });
  });

  app.post("/products", async (req, reply) => {
    const input = CreateProductSchema.parse(req.body);
    const product = await businessService.createProduct(req.user.id, input);
    reply.status(201).send({ success: true, data: product });
  });

  app.patch("/products/:productId", async (req, reply) => {
    const { productId } = req.params as { productId: string };
    const input = CreateProductSchema.partial().parse(req.body);
    const product = await businessService.updateProduct(req.user.id, productId, input);
    reply.send({ success: true, data: product });
  });

  app.delete("/products/:productId", async (req, reply) => {
    const { productId } = req.params as { productId: string };
    await businessService.deleteProduct(req.user.id, productId);
    reply.send({ success: true, data: null });
  });

  // ── Sales ─────────────────────────────────────────────────────────────────

  const dateRangeQuery = z.object({
    from: z.string().optional(),
    to: z.string().optional(),
  });

  app.get("/sales", async (req, reply) => {
    const { from, to } = dateRangeQuery.parse(req.query);
    const sales = await businessService.getSales(req.user.id, from, to);
    reply.send({ success: true, data: sales });
  });

  app.post("/sales", async (req, reply) => {
    const input = CreateSaleSchema.parse(req.body);
    const sale = await businessService.createSale(req.user.id, input);
    reply.status(201).send({ success: true, data: sale });
  });

  // ── Expenses ──────────────────────────────────────────────────────────────

  app.get("/expenses", async (req, reply) => {
    const { from, to } = dateRangeQuery.parse(req.query);
    const expenses = await businessService.getExpenses(req.user.id, from, to);
    reply.send({ success: true, data: expenses });
  });

  app.post("/expenses", async (req, reply) => {
    const input = CreateBusinessExpenseSchema.parse(req.body);
    const expense = await businessService.createExpense(req.user.id, input);
    reply.status(201).send({ success: true, data: expense });
  });

  // ── Reports ───────────────────────────────────────────────────────────────

  app.get("/reports/pnl", async (req, reply) => {
    const query = BusinessReportQuerySchema.parse(req.query);
    const report = await businessService.getPnLReport(req.user.id, query);
    reply.send({ success: true, data: report });
  });

  app.get("/reports/payback", async (req, reply) => {
    const analysis = await businessService.getPaybackAnalysis(req.user.id);
    reply.send({ success: true, data: analysis });
  });
}
