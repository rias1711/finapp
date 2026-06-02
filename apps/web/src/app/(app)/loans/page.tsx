"use client";

import Link from "next/link";
import { useLoans, useLoansSummary, useDeleteLoan } from "@/lib/hooks/use-loans";
import { formatCompactVND, formatPercent, formatDateVN } from "@/lib/utils/money";
import { Plus, Eye, Trash2, GitCompare, AlertCircle, CheckCircle, Clock } from "lucide-react";
import type { Loan } from "@finapp/shared";

const statusConfig = {
  active: { label: "Đang trả", icon: Clock, color: "text-blue-600 bg-blue-50" },
  due_soon: { label: "Sắp đến hạn", icon: AlertCircle, color: "text-warning bg-warning/10" },
  overdue: { label: "Quá hạn", icon: AlertCircle, color: "text-destructive bg-destructive/10" },
  closed: { label: "Tất toán", icon: CheckCircle, color: "text-success bg-success/10" },
};

const methodLabel = {
  flat_rate: "Dư nợ ban đầu",
  reducing_balance: "Dư nợ giảm dần",
};

function LoanCard({ loan }: { loan: Loan }) {
  const deleteLoan = useDeleteLoan();
  const status = statusConfig[loan.status];
  const StatusIcon = status.icon;

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{loan.name}</h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            {methodLabel[loan.interestMethod]} · {formatPercent(loan.annualInterestRate)}/năm
          </p>
        </div>
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${status.color}`}>
          <StatusIcon className="h-3 w-3" />
          {status.label}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Vốn gốc</p>
          <p className="text-sm font-semibold mt-0.5">{formatCompactVND(loan.principal)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Dư nợ còn lại</p>
          <p className="text-sm font-semibold text-destructive mt-0.5">
            {formatCompactVND(loan.outstandingBalance)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Tổng lãi phải trả</p>
          <p className="text-sm font-semibold text-destructive mt-0.5">
            {formatCompactVND(loan.totalInterest)}
          </p>
        </div>
      </div>

      <div className="text-xs text-muted-foreground">
        Bắt đầu: {formatDateVN(loan.startDate)} · {loan.termMonths} tháng
      </div>

      <div className="flex gap-2 pt-1">
        <Link
          href={`/loans/${loan.id}`}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-colors"
        >
          <Eye className="h-4 w-4" />
          Chi tiết
        </Link>
        <Link
          href={`/loans/${loan.id}?tab=simulate`}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-colors"
        >
          Mô phỏng
        </Link>
        <button
          onClick={() => {
            if (confirm("Xoá khoản vay này?")) deleteLoan.mutate(loan.id);
          }}
          className="p-2 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:border-destructive/50 transition-colors"
          disabled={deleteLoan.isPending}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function LoansPage() {
  const { data: loans, isLoading } = useLoans();
  const { data: summary } = useLoansSummary();

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Khoản vay</h1>
          {summary && (
            <p className="text-sm text-muted-foreground mt-1">
              {summary.activeLoanCount} khoản đang trả ·
              Tổng dư nợ {formatCompactVND(summary.totalOutstanding)}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Link
            href="/loans/compare"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-colors"
          >
            <GitCompare className="h-4 w-4" />
            So sánh
          </Link>
          <Link
            href="/loans/new"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Thêm khoản vay
          </Link>
        </div>
      </div>

      {/* Overdue alert */}
      {summary && summary.overdueCount > 0 && (
        <div className="flex gap-2 items-center rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Có {summary.overdueCount} khoản vay quá hạn — cần xử lý ngay
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-52 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      ) : loans?.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg font-medium">Chưa có khoản vay nào</p>
          <p className="text-sm mt-1">Thêm khoản vay để theo dõi lịch trả nợ và tổng lãi phải trả</p>
          <Link
            href="/loans/new"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm"
          >
            <Plus className="h-4 w-4" />
            Thêm khoản vay đầu tiên
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {loans?.map((loan) => <LoanCard key={loan.id} loan={loan} />)}
        </div>
      )}
    </div>
  );
}
