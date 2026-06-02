import type { FastifyInstance } from "fastify";
import { AddWatchlistSchema, PortfolioTransactionSchema } from "@finapp/shared";
import { investService } from "./invest.service.js";
import { requireAuth } from "../../shared/middleware/auth.middleware.js";

export async function investRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // ── Watchlist ──────────────────────────────────────────────────────────────

  app.get("/watchlist", async (req, reply) => {
    const list = await investService.getWatchlist(req.user.id);
    reply.send({ success: true, data: list });
  });

  app.post("/watchlist", async (req, reply) => {
    const input = AddWatchlistSchema.parse(req.body);
    const item = await investService.addToWatchlist(req.user.id, input);
    reply.status(201).send({ success: true, data: item });
  });

  app.delete("/watchlist/:itemId", async (req, reply) => {
    const { itemId } = req.params as { itemId: string };
    await investService.removeFromWatchlist(req.user.id, itemId);
    reply.send({ success: true, data: null });
  });

  // ── Portfolio ──────────────────────────────────────────────────────────────

  app.get("/portfolio/transactions", async (req, reply) => {
    const txs = await investService.getPortfolioTransactions(req.user.id);
    reply.send({ success: true, data: txs });
  });

  app.post("/portfolio/transactions", async (req, reply) => {
    const input = PortfolioTransactionSchema.parse(req.body);
    const tx = await investService.createPortfolioTransaction(req.user.id, input);
    reply.status(201).send({ success: true, data: tx });
  });

  app.get("/portfolio/holdings", async (req, reply) => {
    const holdings = await investService.getHoldings(req.user.id);
    reply.send({ success: true, data: holdings });
  });

  app.get("/portfolio/valuation", async (req, reply) => {
    const valuation = await investService.getPortfolioValuation(req.user.id);
    reply.send({ success: true, data: valuation });
  });

  // ── Symbol lookup (stub — wire to market data provider) ───────────────────

  app.get("/symbols/:ticker", async (req, reply) => {
    const { ticker } = req.params as { ticker: string };
    // TODO: integrate with SSI/VNDirect/Fireant API
    reply.send({
      success: true,
      data: {
        ticker: ticker.toUpperCase(),
        note: "Market data integration pending. Configure MARKET_API_URL in .env",
      },
    });
  });
}
