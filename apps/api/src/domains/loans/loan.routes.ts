import type { FastifyInstance } from "fastify";
import {
  CreateLoanSchema,
  UpdateLoanSchema,
  LoanSimulationSchema,
  LoanCompareSchema,
  RecordLoanPaymentSchema,
} from "@finapp/shared";
import { loanService } from "./loan.service.js";
import { requireAuth } from "../../shared/middleware/auth.middleware.js";

export async function loanRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // GET /api/loans
  app.get("/", async (req, reply) => {
    const loans = await loanService.getUserLoans(req.user.id);
    reply.send({ success: true, data: loans });
  });

  // GET /api/loans/summary
  app.get("/summary", async (req, reply) => {
    const summary = await loanService.getLoansSummary(req.user.id);
    reply.send({ success: true, data: summary });
  });

  // GET /api/loans/compare (POST for body)
  app.post("/compare", async (req, reply) => {
    const input = LoanCompareSchema.parse(req.body);
    const result = await loanService.compareLoanScenarios(input);
    reply.send({ success: true, data: result });
  });

  // POST /api/loans
  app.post("/", async (req, reply) => {
    const input = CreateLoanSchema.parse(req.body);
    const loan = await loanService.createLoan(req.user.id, input);
    reply.status(201).send({ success: true, data: loan });
  });

  // GET /api/loans/:loanId
  app.get("/:loanId", async (req, reply) => {
    const { loanId } = req.params as { loanId: string };
    const loan = await loanService.getLoanById(req.user.id, loanId);
    reply.send({ success: true, data: loan });
  });

  // GET /api/loans/:loanId/schedule
  app.get("/:loanId/schedule", async (req, reply) => {
    const { loanId } = req.params as { loanId: string };
    const schedule = await loanService.getLoanSchedule(req.user.id, loanId);
    reply.send({ success: true, data: schedule });
  });

  // POST /api/loans/:loanId/simulate
  app.post("/:loanId/simulate", async (req, reply) => {
    const { loanId } = req.params as { loanId: string };
    const body = LoanSimulationSchema.parse({ ...(req.body as object), loanId });
    const result = await loanService.simulate(req.user.id, body);
    reply.send({ success: true, data: result });
  });

  // POST /api/loans/:loanId/payments
  app.post("/:loanId/payments", async (req, reply) => {
    const { loanId } = req.params as { loanId: string };
    const input = RecordLoanPaymentSchema.parse(req.body);
    const result = await loanService.recordPayment(req.user.id, loanId, input);
    reply.send({ success: true, data: result });
  });

  // DELETE /api/loans/:loanId
  app.delete("/:loanId", async (req, reply) => {
    const { loanId } = req.params as { loanId: string };
    await loanService.softDelete(req.user.id, loanId);
    reply.send({ success: true, data: null });
  });
}
