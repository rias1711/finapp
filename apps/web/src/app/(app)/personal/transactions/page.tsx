"use client";

import { useState } from "react";
import dayjs from "dayjs";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Plus,
  Search,
  Filter,
  Download,
  CalendarDays,
  MoreHorizontal,
  ArrowUpRight,
  ArrowDownRight,
  Bell,
  User,
  Trash2,
  AlertCircle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

import { cn } from "@/lib/utils";
import { formatVND, formatCompactVND, formatDateVN } from "@/lib/utils/money";
import { useAuthStore } from "@/lib/stores/auth.store";
import {
  useTransactions,
  usePersonalStats,
  useBudgets,
  useCashflowHistory,
  useAccounts,
  useDeleteTransaction,
} from "@/lib/hooks/use-personal";
import { AddTransactionDialog } from "@/components/features/personal/add-transaction-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
  salary: "Lương",
  bonus: "Thưởng",
  investment_return: "Lợi nhuận đầu tư",
  other_income: "Thu nhập khác",
  food: "Ăn uống",
  housing: "Nhà ở",
  transport: "Di chuyển",
  shopping: "Mua sắm",
  entertainment: "Giải trí",
  debt_payment: "Trả nợ",
  saving: "Tiết kiệm",
  healthcare: "Y tế",
  education: "Giáo dục",
  other_expense: "Chi khác",
};

// ─── Sub-components ───────────────────────────────────────────────────────────

interface StatCardProps {
  icon: React.ElementType;
  title: string;
  value: string;
  change: string;
  trend: "up" | "down";
  loading?: boolean;
}

function StatCard({ icon: Icon, title, value, change, trend, loading }: StatCardProps) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-slate-500">{title}</p>
            {loading ? (
              <div className="mt-2 h-8 w-32 animate-pulse rounded-lg bg-slate-200" />
            ) : (
              <h3 className="mt-2 text-2xl font-semibold text-slate-900">{value}</h3>
            )}
          </div>
          <div className="rounded-2xl bg-slate-100 p-3">
            <Icon className="h-5 w-5 text-slate-700" />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-1 text-sm">
          {trend === "up" ? (
            <ArrowUpRight className="h-4 w-4 text-emerald-600" />
          ) : (
            <ArrowDownRight className="h-4 w-4 text-rose-600" />
          )}
          <span className={trend === "up" ? "text-emerald-600" : "text-rose-600"}>
            {change}
          </span>
          <span className="text-slate-400">so với tháng trước</span>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PersonalTransactionsPage() {
  const [viewMode, setViewMode] = useState<"personal" | "business">("personal");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<"income" | "expense">("expense");

  const now = dayjs();
  const year = now.year();
  const month = now.month() + 1;

  const { user } = useAuthStore();

  const { data: statsData, isLoading: statsLoading } = usePersonalStats(year, month);
  const { data: budgetsData } = useBudgets(year, month);
  const { data: transactionsData, isLoading: txLoading } = useTransactions({
    domain: "personal",
    limit: 20,
  });
  const { data: accountsData } = useAccounts();
  const cashflow = useCashflowHistory();
  const { mutate: deleteTransaction } = useDeleteTransaction();

  // Stats calculations
  const income = parseFloat(statsData?.totalIncome ?? "0");
  const expense = parseFloat(statsData?.totalExpense ?? "0");
  const balance = income - expense;
  const savingRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;

  const transactions = transactionsData?.data ?? [];
  const budgets = budgetsData ?? [];
  const accounts = accountsData ?? [];

  // Account map for table display
  const accountMap = Object.fromEntries(accounts.map((a) => [a.id, a.name]));

  // Open dialog with pre-set type
  const openDialog = (type: "income" | "expense") => {
    setDialogType(type);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6 min-h-full bg-slate-50 -m-6 p-6">
      {/* ── Header ── */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Xin chào, {user?.name?.split(" ").pop() ?? "bạn"} 👋
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 mt-0.5">
            Quản lý thu chi cá nhân
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Tháng {month}/{year}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* Toggle mode */}
          <div className="flex rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
            <button
              onClick={() => setViewMode("personal")}
              className={cn(
                "rounded-xl px-4 py-2 text-sm font-medium transition-colors",
                viewMode === "personal"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:text-slate-700"
              )}
            >
              Cá nhân
            </button>
            <button
              onClick={() => setViewMode("business")}
              className={cn(
                "rounded-xl px-4 py-2 text-sm font-medium transition-colors",
                viewMode === "business"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:text-slate-700"
              )}
            >
              Hộ kinh doanh
            </button>
          </div>

          <Button variant="outline" size="md">
            <Bell className="mr-2 h-4 w-4" />
            Nhắc nhở
          </Button>

          <Button onClick={() => openDialog("expense")}>
            <Plus className="mr-2 h-4 w-4" />
            Thêm giao dịch
          </Button>
        </div>
      </header>

      {/* ── Business mode banner ── */}
      {viewMode === "business" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-800">Chế độ Hộ kinh doanh</p>
            <p className="text-sm text-amber-700 mt-0.5">
              Sẽ bổ sung: doanh thu bán hàng, chi phí vận hành, công nợ, hóa đơn,
              báo cáo lãi/lỗ và nghĩa vụ thuế.
            </p>
          </div>
        </div>
      )}

      {/* ── Stats Cards ── */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={Wallet}
          title="Số dư khả dụng"
          value={formatVND(balance)}
          change={balance >= 0 ? "+12.4%" : "-12.4%"}
          trend={balance >= 0 ? "up" : "down"}
          loading={statsLoading}
        />
        <StatCard
          icon={TrendingUp}
          title="Tổng thu tháng này"
          value={formatVND(income)}
          change="+8.1%"
          trend="up"
          loading={statsLoading}
        />
        <StatCard
          icon={TrendingDown}
          title="Tổng chi tháng này"
          value={formatVND(expense)}
          change="-3.2%"
          trend="down"
          loading={statsLoading}
        />
        <StatCard
          icon={PiggyBank}
          title="Tỷ lệ tiết kiệm"
          value={`${savingRate}%`}
          change="+5.0%"
          trend="up"
          loading={statsLoading}
        />
      </section>

      {/* ── Cashflow + Budget ── */}
      <section className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        {/* Cashflow chart */}
        <Card>
          <CardContent className="p-5">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Dòng tiền 6 tháng</h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  So sánh tổng thu và tổng chi theo tháng (triệu đồng)
                </p>
              </div>
              <Button variant="outline" size="sm">
                <CalendarDays className="mr-2 h-4 w-4" />
                {year}
              </Button>
            </div>

            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={cashflow} barGap={4} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94a3b8", fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94a3b8", fontSize: 12 }}
                  tickFormatter={(v) => `${v}tr`}
                  width={40}
                />
                <Tooltip
                  formatter={(value: number) => [
                    `${value.toFixed(1)} triệu ₫`,
                    undefined,
                  ]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    fontSize: "13px",
                  }}
                  cursor={{ fill: "#f8fafc" }}
                />
                <Bar dataKey="income" name="Thu nhập" fill="#0f172a" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="Chi tiêu" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>

            <div className="mt-3 flex gap-6 text-sm text-slate-500">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-slate-900 inline-block" />
                Thu nhập
              </span>
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-slate-300 inline-block" />
                Chi tiêu
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Budget panel */}
        <Card>
          <CardContent className="p-5">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Ngân sách</h3>
                <p className="text-sm text-slate-500 mt-0.5">Theo dõi hạn mức chi tiêu</p>
              </div>
              <MoreHorizontal className="h-5 w-5 text-slate-400" />
            </div>

            {budgets.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <PiggyBank className="h-10 w-10 text-slate-300 mb-3" />
                <p className="text-sm text-slate-500">Chưa có ngân sách tháng này</p>
                <p className="text-xs text-slate-400 mt-1">
                  Thiết lập ngân sách để theo dõi chi tiêu hiệu quả hơn
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {budgets.map((b) => {
                  const spent = parseFloat(b.spent);
                  const limit = parseFloat(b.amount);
                  const percent = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
                  const isOver = percent >= 100;

                  return (
                    <div key={b.id}>
                      <div className="mb-2 flex justify-between text-sm">
                        <span className="font-medium text-slate-800">
                          {CATEGORY_LABELS[b.category] ?? b.category}
                        </span>
                        <span
                          className={cn(
                            "font-medium",
                            isOver ? "text-rose-600" : "text-slate-500"
                          )}
                        >
                          {percent}%
                        </span>
                      </div>
                      <Progress
                        value={percent}
                        indicatorClassName={isOver ? "bg-rose-600" : "bg-slate-900"}
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        {formatCompactVND(spent)} / {formatCompactVND(limit)}
                        {isOver && (
                          <span className="ml-2 text-rose-600 font-medium">
                            Vượt {formatCompactVND(spent - limit)}
                          </span>
                        )}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* ── Transactions + Quick Actions ── */}
      <section className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        {/* Transactions table */}
        <Card>
          <CardContent className="p-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Giao dịch gần đây</h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  {transactions.length} giao dịch mới nhất
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  <Search className="mr-1.5 h-3.5 w-3.5" />
                  Tìm kiếm
                </Button>
                <Button variant="outline" size="sm">
                  <Filter className="mr-1.5 h-3.5 w-3.5" />
                  Lọc
                </Button>
                <Button variant="outline" size="sm">
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Xuất
                </Button>
              </div>
            </div>

            {txLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Wallet className="h-10 w-10 text-slate-300 mb-3" />
                <p className="text-sm text-slate-500">Chưa có giao dịch nào</p>
                <p className="text-xs text-slate-400 mt-1">
                  Nhấn &quot;Thêm giao dịch&quot; để bắt đầu ghi chép
                </p>
                <Button
                  className="mt-4"
                  size="sm"
                  onClick={() => openDialog("expense")}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Thêm giao dịch đầu tiên
                </Button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Ngày</th>
                      <th className="px-4 py-3 font-medium">Nội dung</th>
                      <th className="px-4 py-3 font-medium">Danh mục</th>
                      <th className="px-4 py-3 font-medium">Tài khoản</th>
                      <th className="px-4 py-3 font-medium text-right">Số tiền</th>
                      <th className="px-4 py-3 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {transactions.map((t) => (
                      <tr key={t.id} className="group hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3.5 text-slate-500 whitespace-nowrap">
                          {formatDateVN(t.transactionDate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-900">{
                            CATEGORY_LABELS[t.category] ?? t.category
                          }</p>
                          {t.description && (
                            <p className="text-xs text-slate-400 mt-0.5 truncate max-w-[160px]">
                              {t.description}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            {CATEGORY_LABELS[t.category] ?? t.category}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-500 text-xs">
                          {accountMap[t.accountId] ?? "—"}
                        </td>
                        <td
                          className={cn(
                            "px-4 py-3.5 text-right font-semibold whitespace-nowrap",
                            t.type === "income"
                              ? "text-emerald-600"
                              : "text-rose-600"
                          )}
                        >
                          {t.type === "income" ? "+" : "−"}
                          {formatVND(t.amount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            onClick={() => deleteTransaction(t.id)}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick actions */}
        <Card>
          <CardContent className="p-5">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Hành động nhanh</h3>
                <p className="text-sm text-slate-500 mt-0.5">Thao tác thường dùng</p>
              </div>
              <User className="h-5 w-5 text-slate-400" />
            </div>

            <div className="space-y-2.5">
              {[
                {
                  label: "Ghi nhận khoản thu",
                  icon: TrendingUp,
                  color: "text-emerald-600",
                  action: () => openDialog("income"),
                },
                {
                  label: "Ghi nhận khoản chi",
                  icon: TrendingDown,
                  color: "text-rose-600",
                  action: () => openDialog("expense"),
                },
                {
                  label: "Tạo ngân sách tháng",
                  icon: PiggyBank,
                  color: "text-slate-600",
                  action: () => {},
                },
                {
                  label: "Đặt mục tiêu tiết kiệm",
                  icon: ArrowUpRight,
                  color: "text-slate-600",
                  action: () => {},
                },
                {
                  label: "Đối soát ví / ngân hàng",
                  icon: Wallet,
                  color: "text-slate-600",
                  action: () => {},
                },
                {
                  label: "Xem báo cáo lãi/lỗ",
                  icon: ArrowUpRight,
                  color: "text-slate-600",
                  action: () => {},
                },
              ].map(({ label, icon: Icon, color, action }) => (
                <button
                  key={label}
                  onClick={action}
                  className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-sm hover:bg-slate-50 hover:border-slate-300 transition-all group"
                >
                  <span className="flex items-center gap-3">
                    <Icon className={cn("h-4 w-4", color)} />
                    <span className="font-medium text-slate-700">{label}</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                </button>
              ))}
            </div>

            {/* Summary box */}
            <div className="mt-5 rounded-2xl bg-slate-50 p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Tóm tắt tháng {month}/{year}
              </p>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Tổng thu</span>
                <span className="font-semibold text-emerald-600">
                  +{formatCompactVND(income)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Tổng chi</span>
                <span className="font-semibold text-rose-600">
                  −{formatCompactVND(expense)}
                </span>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between text-sm">
                <span className="font-medium text-slate-700">Còn lại</span>
                <span
                  className={cn(
                    "font-bold",
                    balance >= 0 ? "text-slate-900" : "text-rose-600"
                  )}
                >
                  {formatVND(balance)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* ── Add Transaction Dialog ── */}
      <AddTransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        defaultType={dialogType}
        accounts={accounts}
      />
    </div>
  );
}
