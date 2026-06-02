"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useLoan, useLoanSchedule, useSimulateLoan } from "@/lib/hooks/use-loans";
import { formatVND, formatCompactVND, formatPercent, formatDateVN, moneyClass } from "@/lib/utils/money";
import Decimal from "decimal.js";
import type { LoanScheduleItem, LoanSimulationResult } from "@finapp/shared";

type Tab = "schedule" | "simulate";

function ScheduleTable({ items }: { items: LoanScheduleItem[] }) {
  const [showAll, setShowAll] = useState(false);
  const displayed = showAll ? items : items.slice(0, 12);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">Kỳ</th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">Ngày đến hạn</th>
              <th className="px-4 py-3 text-right font-medium text-muted-foreground">Gốc</th>
              <th className="px-4 py-3 text-right font-medium text-muted-foreground">Lãi</th>
              <th className="px-4 py-3 text-right font-medium text-muted-foreground">Tổng phải trả</th>
              <th className="px-4 py-3 text-right font-medium text-muted-foreground">Dư nợ còn lại</th>
              <th className="px-4 py-3 text-center font-medium text-muted-foreground">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {displayed.map((item) => (
              <tr key={item.period} className={item.isPaid ? "opacity-50" : "hover:bg-muted/30"}>
                <td className="px-4 py-3 font-medium">{item.period}</td>
                <td className="px-4 py-3 text-muted-foreground">{formatDateVN(item.dueDate)}</td>
                <td className="px-4 py-3 text-right">{formatVND(item.principalPayment)}</td>
                <td className="px-4 py-3 text-right text-destructive">{formatVND(item.interestPayment)}</td>
                <td className="px-4 py-3 text-right font-semibold">{formatVND(item.totalPayment)}</td>
                <td className="px-4 py-3 text-right text-muted-foreground">{formatVND(item.remainingBalance)}</td>
                <td className="px-4 py-3 text-center">
                  {item.isPaid ? (
                    <span className="text-xs text-success font-medium">Đã trả</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Chờ</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {items.length > 12 && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="text-sm text-primary hover:underline"
        >
          {showAll ? "Thu gọn" : `Xem tất cả ${items.length} kỳ`}
        </button>
      )}
    </div>
  );
}

function SimulationPanel({ loanId }: { loanId: string }) {
  const simulate = useSimulateLoan(loanId);
  const [mode, setMode] = useState<"periodic" | "onetime">("periodic");
  const [amount, setAmount] = useState("");
  const [atPeriod, setAtPeriod] = useState("1");
  const [result, setResult] = useState<LoanSimulationResult | null>(null);

  const run = async () => {
    const res = await simulate.mutateAsync(
      mode === "periodic"
        ? { extraPaymentPerPeriod: amount }
        : { oneTimePayment: { amount, atPeriod: parseInt(atPeriod) } }
    );
    setResult(res);
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold">Mô phỏng trả thêm trước hạn</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Xem bạn tiết kiệm được bao nhiêu lãi nếu trả thêm mỗi kỳ hoặc trả một lần.
        </p>
      </div>

      <div className="flex gap-2">
        {(["periodic", "onetime"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              mode === m
                ? "bg-primary text-primary-foreground"
                : "border border-border hover:bg-accent"
            }`}
          >
            {m === "periodic" ? "Trả thêm mỗi kỳ" : "Trả một lần"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">
            {mode === "periodic" ? "Số tiền trả thêm/kỳ (VND)" : "Số tiền trả thêm (VND)"}
          </label>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="5000000"
            inputMode="numeric"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        {mode === "onetime" && (
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Tại kỳ số</label>
            <input
              value={atPeriod}
              onChange={(e) => setAtPeriod(e.target.value)}
              inputMode="numeric"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        )}
      </div>

      <button
        onClick={run}
        disabled={!amount || simulate.isPending}
        className="px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
      >
        {simulate.isPending ? "Đang tính..." : "Tính toán"}
      </button>

      {result && (
        <div className="rounded-xl border border-success/30 bg-success/5 p-5 space-y-4">
          <h4 className="font-semibold text-success">Kết quả mô phỏng</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Lãi tiết kiệm được</p>
              <p className="text-xl font-bold text-success mt-0.5">
                {formatCompactVND(result.interestSaved)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Rút ngắn được</p>
              <p className="text-xl font-bold mt-0.5">
                {result.periodsReduced} kỳ
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Lãi gốc</p>
              <p className="text-sm font-medium mt-0.5">
                {formatCompactVND(result.originalTotalInterest)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Lãi sau mô phỏng</p>
              <p className="text-sm font-medium text-success mt-0.5">
                {formatCompactVND(result.newTotalInterest)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoanDetailPage() {
  const { loanId } = useParams<{ loanId: string }>();
  const { data: loan, isLoading: loanLoading } = useLoan(loanId);
  const { data: schedule, isLoading: scheduleLoading } = useLoanSchedule(loanId);
  const [tab, setTab] = useState<Tab>("schedule");

  if (loanLoading) {
    return <div className="h-64 bg-muted rounded-xl animate-pulse" />;
  }

  if (!loan) return <div className="text-center py-20 text-muted-foreground">Không tìm thấy khoản vay</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">{loan.name}</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {loan.interestMethod === "flat_rate" ? "Dư nợ ban đầu" : "Dư nợ giảm dần"} ·
          {formatPercent(loan.annualInterestRate)}/năm · {loan.termMonths} tháng
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Vốn gốc vay", value: formatCompactVND(loan.principal), color: "" },
          { label: "Dư nợ còn lại", value: formatCompactVND(loan.outstandingBalance), color: "text-destructive" },
          { label: "Tổng lãi phải trả", value: formatCompactVND(loan.totalInterest), color: "text-destructive" },
          { label: "Tổng phải trả", value: formatCompactVND(loan.totalPayable), color: "" },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className={`text-lg font-bold mt-1 ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Interest insight */}
      <div className="rounded-xl border border-warning/30 bg-warning/5 px-5 py-4 text-sm">
        <span className="font-medium">Lưu ý: </span>
        Với khoản vay này, bạn trả thêm{" "}
        <span className="font-bold text-destructive">{formatCompactVND(loan.totalInterest)}</span>{" "}
        tiền lãi trên{" "}
        <span className="font-bold">{formatCompactVND(loan.principal)}</span> vốn gốc —
        tức{" "}
        <span className="font-bold">
          {formatPercent(
            new Decimal(loan.totalInterest)
              .div(new Decimal(loan.principal))
              .mul(100)
              .toFixed(2)
          )}
        </span>{" "}
        so với vốn ban đầu.
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {(["schedule", "simulate"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "schedule" ? "Lịch trả nợ" : "Mô phỏng trả trước hạn"}
          </button>
        ))}
      </div>

      {tab === "schedule" && (
        scheduleLoading ? (
          <div className="h-64 bg-muted rounded-xl animate-pulse" />
        ) : (
          <ScheduleTable items={schedule ?? []} />
        )
      )}

      {tab === "simulate" && <SimulationPanel loanId={loanId} />}
    </div>
  );
}
