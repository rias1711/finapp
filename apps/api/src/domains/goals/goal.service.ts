import { eq, and, isNull } from "drizzle-orm";
import { db, schema } from "../../shared/db/index.js";
import { AppError } from "../../shared/errors/index.js";
import {
  futureValue,
  requiredMonthlyContribution,
} from "../../shared/utils/financial.formulas.js";
import type { CreateGoalInput, AddGoalContributionInput } from "@finapp/shared";
import dayjs from "dayjs";

export class GoalService {
  async getUserGoals(userId: string) {
    const goals = await db.query.goals.findMany({
      where: and(eq(schema.goals.userId, userId), isNull(schema.goals.deletedAt)),
      orderBy: (t, { asc }) => [asc(t.targetDate)],
    });

    return goals.map((g) => this._computeGoalFields(g));
  }

  async getGoalById(userId: string, goalId: string) {
    const goal = await db.query.goals.findFirst({
      where: and(
        eq(schema.goals.id, goalId),
        eq(schema.goals.userId, userId),
        isNull(schema.goals.deletedAt)
      ),
    });
    if (!goal) throw AppError.notFound("Goal", goalId);
    return this._computeGoalFields(goal);
  }

  async createGoal(userId: string, input: CreateGoalInput) {
    const [goal] = await db
      .insert(schema.goals)
      .values({ userId, ...input, status: "on_track" })
      .returning();

    if (!goal) throw AppError.internal("Failed to create goal");
    return this._computeGoalFields(goal);
  }

  async updateGoal(userId: string, goalId: string, input: Partial<CreateGoalInput>) {
    await this.getGoalById(userId, goalId);
    const [updated] = await db
      .update(schema.goals)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(schema.goals.id, goalId))
      .returning();
    if (!updated) throw AppError.internal("Failed to update goal");
    return this._computeGoalFields(updated);
  }

  async addContribution(userId: string, goalId: string, input: AddGoalContributionInput) {
    const goal = await this.getGoalById(userId, goalId);
    const { default: Decimal } = await import("decimal.js");

    const [contribution] = await db
      .insert(schema.goalContributions)
      .values({ goalId, userId, ...input })
      .returning();

    if (!contribution) throw AppError.internal("Failed to record contribution");

    // Update currentAmount on goal
    const newAmount = new Decimal(goal.currentAmount)
      .add(new Decimal(input.amount))
      .toFixed(4);

    const newStatus = new Decimal(newAmount).gte(new Decimal(goal.targetAmount))
      ? "achieved"
      : goal.status;

    await db
      .update(schema.goals)
      .set({ currentAmount: newAmount, status: newStatus, updatedAt: new Date() })
      .where(eq(schema.goals.id, goalId));

    return contribution;
  }

  async getContributions(userId: string, goalId: string) {
    await this.getGoalById(userId, goalId);
    return db.query.goalContributions.findMany({
      where: and(
        eq(schema.goalContributions.goalId, goalId),
        isNull(schema.goalContributions.deletedAt)
      ),
      orderBy: (t, { desc }) => [desc(t.contributionDate)],
    });
  }

  async compoundCalculator(params: {
    presentValue: string;
    annualReturnRate: string;
    monthlyContribution: string;
    months: number;
  }) {
    const fv = futureValue(params);
    return { futureValue: fv };
  }

  async softDelete(userId: string, goalId: string) {
    await this.getGoalById(userId, goalId);
    await db
      .update(schema.goals)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.goals.id, goalId));
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  private _computeGoalFields(goal: typeof schema.goals.$inferSelect) {
    const now = dayjs();
    const target = dayjs(goal.targetDate);
    const monthsRemaining = Math.max(0, target.diff(now, "month"));

    const required = requiredMonthlyContribution({
      targetAmount: goal.targetAmount,
      currentAmount: goal.currentAmount,
      annualReturnRate: goal.assumedAnnualReturn,
      months: monthsRemaining,
    });

    const projectedFV = futureValue({
      presentValue: goal.currentAmount,
      annualReturnRate: goal.assumedAnnualReturn,
      monthlyContribution: goal.monthlyContribution,
      months: monthsRemaining,
    });

    const { default: Decimal } = { default: null };
    // sync compute since we can't async in map easily
    const currentAmt = parseFloat(goal.currentAmount);
    const targetAmt = parseFloat(goal.targetAmount);
    const progressPercent =
      targetAmt > 0 ? Math.min(100, (currentAmt / targetAmt) * 100) : 0;

    return {
      ...goal,
      requiredMonthlyContribution: required,
      projectedFutureValue: projectedFV,
      progressPercent: Math.round(progressPercent * 100) / 100,
      monthsRemaining,
    };
  }
}

export const goalService = new GoalService();
