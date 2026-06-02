import { eq, and, isNull, sql } from "drizzle-orm";
import { db, schema } from "../../shared/db/index.js";
import { AppError } from "../../shared/errors/index.js";
import { unrealizedPnL, unrealizedPnLPercent } from "../../shared/utils/financial.formulas.js";
import type { AddWatchlistInput, PortfolioTransactionInput } from "@finapp/shared";

export class InvestService {
  // ── Watchlist ─────────────────────────────────────────────────────────────

  async getWatchlist(userId: string) {
    return db.query.watchlistItems.findMany({
      where: and(
        eq(schema.watchlistItems.userId, userId),
        isNull(schema.watchlistItems.deletedAt)
      ),
      orderBy: (t, { asc }) => [asc(t.ticker)],
    });
  }

  async addToWatchlist(userId: string, input: AddWatchlistInput) {
    const existing = await db.query.watchlistItems.findFirst({
      where: and(
        eq(schema.watchlistItems.userId, userId),
        eq(schema.watchlistItems.ticker, input.ticker.toUpperCase()),
        isNull(schema.watchlistItems.deletedAt)
      ),
    });

    if (existing) throw AppError.conflict(`${input.ticker} is already in your watchlist`);

    const [item] = await db
      .insert(schema.watchlistItems)
      .values({ userId, ...input, ticker: input.ticker.toUpperCase() })
      .returning();

    if (!item) throw AppError.internal("Failed to add to watchlist");
    return item;
  }

  async removeFromWatchlist(userId: string, itemId: string) {
    const item = await db.query.watchlistItems.findFirst({
      where: and(
        eq(schema.watchlistItems.id, itemId),
        eq(schema.watchlistItems.userId, userId),
        isNull(schema.watchlistItems.deletedAt)
      ),
    });
    if (!item) throw AppError.notFound("Watchlist item", itemId);

    await db
      .update(schema.watchlistItems)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.watchlistItems.id, itemId));
  }

  // ── Portfolio Transactions ─────────────────────────────────────────────────

  async getPortfolioTransactions(userId: string) {
    return db.query.portfolioTransactions.findMany({
      where: and(
        eq(schema.portfolioTransactions.userId, userId),
        isNull(schema.portfolioTransactions.deletedAt)
      ),
      orderBy: (t, { desc }) => [desc(t.transactionDate)],
    });
  }

  async createPortfolioTransaction(userId: string, input: PortfolioTransactionInput) {
    const [tx] = await db
      .insert(schema.portfolioTransactions)
      .values({ userId, ...input, ticker: input.ticker.toUpperCase() })
      .returning();

    if (!tx) throw AppError.internal("Failed to create portfolio transaction");
    return tx;
  }

  // ── Holdings (computed from transactions) ─────────────────────────────────

  async getHoldings(userId: string) {
    // Aggregate buy/sell to get current position per ticker
    const rows = await db
      .select({
        ticker: schema.portfolioTransactions.ticker,
        totalBuyQty: sql<string>`
          coalesce(sum(case when side = 'buy' then quantity else 0 end), 0)::text
        `,
        totalSellQty: sql<string>`
          coalesce(sum(case when side = 'sell' then quantity else 0 end), 0)::text
        `,
        totalBuyCost: sql<string>`
          coalesce(sum(case when side = 'buy' then quantity * price + fee else 0 end), 0)::text
        `,
      })
      .from(schema.portfolioTransactions)
      .where(
        and(
          eq(schema.portfolioTransactions.userId, userId),
          isNull(schema.portfolioTransactions.deletedAt)
        )
      )
      .groupBy(schema.portfolioTransactions.ticker);

    const { default: Decimal } = await import("decimal.js");

    return rows
      .map((r) => {
        const qty = new Decimal(r.totalBuyQty).sub(new Decimal(r.totalSellQty));
        if (qty.lte(0)) return null;

        const avgCost = qty.gt(0)
          ? new Decimal(r.totalBuyCost).div(new Decimal(r.totalBuyQty))
          : new Decimal(0);

        return {
          userId,
          ticker: r.ticker,
          exchange: "HOSE",
          quantity: qty.toFixed(4),
          averageCost: avgCost.toFixed(4),
          // currentPrice and market value require market data integration
          currentPrice: null,
          marketValue: null,
          unrealizedPnL: null,
          unrealizedPnLPercent: null,
        };
      })
      .filter(Boolean);
  }

  /**
   * Enrich holdings with live prices (called when market data available).
   * In MVP: prices are null until market data provider is configured.
   */
  async getPortfolioValuation(userId: string) {
    const holdings = await this.getHoldings(userId);
    const { default: Decimal } = await import("decimal.js");

    let totalMarketValue = new Decimal(0);
    let totalCostBasis = new Decimal(0);

    const enriched = holdings.map((h) => {
      if (!h) return null;
      if (h.currentPrice) {
        const pnl = unrealizedPnL(h.quantity, h.averageCost, h.currentPrice);
        const pnlPct = unrealizedPnLPercent(h.quantity, h.averageCost, h.currentPrice);
        const mv = new Decimal(h.quantity).mul(new Decimal(h.currentPrice));
        totalMarketValue = totalMarketValue.add(mv);
        totalCostBasis = totalCostBasis.add(
          new Decimal(h.quantity).mul(new Decimal(h.averageCost))
        );
        return { ...h, marketValue: mv.toFixed(4), unrealizedPnL: pnl, unrealizedPnLPercent: pnlPct };
      }
      return h;
    });

    const totalPnL = totalMarketValue.sub(totalCostBasis);

    return {
      holdings: enriched,
      summary: {
        totalMarketValue: totalMarketValue.toFixed(4),
        totalCostBasis: totalCostBasis.toFixed(4),
        totalUnrealizedPnL: totalPnL.toFixed(4),
        totalUnrealizedPnLPercent: totalCostBasis.gt(0)
          ? totalPnL.div(totalCostBasis).mul(100).toFixed(4)
          : "0.0000",
      },
    };
  }
}

export const investService = new InvestService();
