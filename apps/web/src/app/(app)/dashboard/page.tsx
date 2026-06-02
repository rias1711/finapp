"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { formatCompactVND, formatPercent, moneyClass } from "@/lib/utils/money";
import {
  TrendingUp, TrendingDown, CreditCard, Target,
  BarChart3, Store, AlertTriangle, CheckCircle, Info,
} from "lucide-react";

function StatCard({
  label,
  value,
  sub,
  colorClass = "",
  icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  colorClass?: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 flex gap-4 items-start">
      <div className="mt-0.5 p-2 rounded-lg bg-primary/10">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className={`text-2xl font-bold tracking-tight mt-0.5 ${colorClass}`}>{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
      </div>
    </div>
  );
}

const alertIcons = {
  danger: <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />,
  info: <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />,
};

export default function DashboardPage() {
  const now = new Date();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "summary", now.getFullYear(), now.getMonth() + 1],
    queryFn: () => apiClient.dashboard.getSummary(now.getFullYear(), now.getMonth() + 1),
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-muted rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 bg-muted rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const d = data;
  if (!d) return null;

  const monthLabel = `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Tổng quan tài chính</h1>
        <p className="text-muted-foreground text-sm mt-1">{monthLabel}</p>
      </div>

      {/* Alerts */}
      {d.alerts.length > 0 && (
        <div className="space-y-2">
          {d.alerts.map((alert, i) => (
            <div
              key={i}
              className={`flex gap-2 items-start rounded-lg border px-4 py-3 text-sm ${
                alert.severity === "danger"
                  ? "border-destructive/30 bg-destructive/5 text-destructive"
                  : alert.severity === "warning"
                  ? "border-warning/30 bg-warning/5 text-warning-foreground"
                  : "border-primary/30 bg-primary/5"
              }`}
            >
              {alertIcons[alert.severity]}
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Personal finance */}
      <section>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Tài chính cá nhân
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Tổng thu nhập"
            value={formatCompactVND(d.personal.totalIncome)}
            icon={TrendingUp}
            colorClass="money-positive"
          />
          <StatCard
            label="Tổng chi tiêu"
            value={formatCompactVND(d.personal.totalExpense)}
            icon={TrendingDown}
            colorClass="money-negative"
          />
          <StatCard
            label="Dòng tiền ròng"
            value={formatCompactVND(d.personal.netCashFlow)}
            icon={BarChart3}
            colorClass={moneyClass(d.personal.netCashFlow)}
          />
          <StatCard
            label="Tỷ lệ tiết kiệm"
            value={formatPercent(d.personal.savingsRate)}
            icon={Target}
            sub="Tiết kiệm / Thu nhập"
          />
        </div>
      </section>

      {/* Loans */}
      <section>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Khoản vay
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <StatCard
            label="Tổng dư nợ còn lại"
            value={formatCompactVND(d.loans.totalOutstanding)}
            icon={CreditCard}
            colorClass="money-negative"
          />
          <StatCard
            label="Phải trả tháng này"
            value={formatCompactVND(d.loans.thisMonthPayable)}
            icon={CreditCard}
            sub={`Tỷ lệ nợ/thu nhập: ${formatPercent(d.loans.debtToIncomeRatio)}`}
          />
          <StatCard
            label="Quá hạn"
            value={`${d.loans.overdueCount} khoản`}
            icon={AlertTriangle}
            colorClass={d.loans.overdueCount > 0 ? "text-destructive" : "money-positive"}
          />
        </div>
      </section>

      {/* Goals */}
      <section>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Mục tiêu tiết kiệm
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Đang theo đuổi"
            value={`${d.goals.activeCount} mục tiêu`}
            icon={Target}
          />
          <StatCard
            label="Chậm tiến độ"
            value={`${d.goals.behindCount} mục tiêu`}
            icon={AlertTriangle}
            colorClass={d.goals.behindCount > 0 ? "text-warning" : "money-positive"}
          />
          <StatCard
            label="Đã tích lũy"
            value={formatCompactVND(d.goals.totalCurrentAmount)}
            icon={CheckCircle}
            colorClass="money-positive"
          />
          <StatCard
            label="Mục tiêu tổng"
            value={formatCompactVND(d.goals.totalTargetAmount)}
            icon={Target}
          />
        </div>
      </section>

      {/* Investment */}
      <section>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Danh mục đầu tư
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <StatCard
            label="Tổng giá trị thị trường"
            value={
              d.investment.totalMarketValue === "0.0000"
                ? "Chưa có dữ liệu giá"
                : formatCompactVND(d.investment.totalMarketValue)
            }
            icon={TrendingUp}
          />
          <StatCard
            label="Lãi/lỗ tạm tính"
            value={
              d.investment.totalUnrealizedPnL === "0.0000"
                ? "—"
                : formatCompactVND(d.investment.totalUnrealizedPnL)
            }
            icon={BarChart3}
            colorClass={moneyClass(d.investment.totalUnrealizedPnL)}
          />
          <StatCard
            label="% Lãi/lỗ"
            value={formatPercent(d.investment.totalUnrealizedPnLPercent)}
            icon={TrendingUp}
            colorClass={moneyClass(d.investment.totalUnrealizedPnLPercent)}
          />
        </div>
      </section>

      {/* Business */}
      {d.business && (
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Hộ kinh doanh
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Doanh thu"
              value={formatCompactVND(d.business.monthlyRevenue)}
              icon={Store}
              colorClass="money-positive"
            />
            <StatCard
              label="Lợi nhuận gộp"
              value={formatCompactVND(d.business.monthlyGrossProfit)}
              icon={TrendingUp}
              colorClass={moneyClass(d.business.monthlyGrossProfit)}
            />
            <StatCard
              label="Lợi nhuận ròng"
              value={formatCompactVND(d.business.monthlyNetProfit)}
              icon={BarChart3}
              colorClass={moneyClass(d.business.monthlyNetProfit)}
            />
            <StatCard
              label="Dòng tiền KD"
              value={formatCompactVND(d.business.netCashFlow)}
              icon={TrendingUp}
              colorClass={moneyClass(d.business.netCashFlow)}
            />
          </div>
        </section>
      )}
    </div>
  );
}
