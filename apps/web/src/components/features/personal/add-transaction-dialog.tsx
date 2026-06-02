"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import dayjs from "dayjs";
import { TrendingDown, TrendingUp, Loader2 } from "lucide-react";

import { CreateTransactionSchema, type CreateTransactionInput } from "@finapp/shared";
import type { Account } from "@finapp/shared";
import { useCreateTransaction } from "@/lib/hooks/use-personal";
import { cn } from "@/lib/utils";

import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectItem } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

// ─── Category Maps ────────────────────────────────────────────────────────────

const INCOME_CATEGORIES = [
  { value: "salary", label: "💼 Lương" },
  { value: "bonus", label: "🎁 Thưởng" },
  { value: "investment_return", label: "📈 Lợi nhuận đầu tư" },
  { value: "other_income", label: "💰 Thu nhập khác" },
];

const EXPENSE_CATEGORIES = [
  { value: "food", label: "🍜 Ăn uống" },
  { value: "housing", label: "🏠 Nhà ở" },
  { value: "transport", label: "🚗 Di chuyển" },
  { value: "shopping", label: "🛍️ Mua sắm" },
  { value: "entertainment", label: "🎮 Giải trí" },
  { value: "debt_payment", label: "💳 Trả nợ" },
  { value: "saving", label: "🐷 Tiết kiệm" },
  { value: "healthcare", label: "🏥 Y tế" },
  { value: "education", label: "📚 Giáo dục" },
  { value: "other_expense", label: "📝 Chi khác" },
];

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  cash: "Tiền mặt",
  bank: "Ngân hàng",
  e_wallet: "Ví điện tử",
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: "income" | "expense";
  accounts: Account[];
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AddTransactionDialog({
  open,
  onOpenChange,
  defaultType = "expense",
  accounts,
}: Props) {
  const { mutate, isPending } = useCreateTransaction();

  const form = useForm<CreateTransactionInput>({
    resolver: zodResolver(CreateTransactionSchema),
    defaultValues: {
      domain: "personal",
      type: defaultType,
      currency: "VND",
      transactionDate: dayjs().format("YYYY-MM-DD"),
      category: "",
      description: "",
    },
  });

  const watchType = form.watch("type");

  // Reset category when type changes
  useEffect(() => {
    form.setValue("category", "");
  }, [watchType, form]);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      form.reset({
        domain: "personal",
        type: defaultType,
        currency: "VND",
        transactionDate: dayjs().format("YYYY-MM-DD"),
        category: "",
        description: "",
        accountId: accounts[0]?.id ?? "",
      });
    }
  }, [open, defaultType, accounts, form]);

  const onSubmit = (data: CreateTransactionInput) => {
    mutate(data, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  const categories = watchType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const isIncome = watchType === "income";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogTitle>Thêm giao dịch mới</DialogTitle>
        <DialogDescription>Ghi nhận khoản thu hoặc chi tiêu của bạn</DialogDescription>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {/* ── Type Toggle ── */}
          <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => form.setValue("type", "income")}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all",
                isIncome
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              )}
            >
              <TrendingUp className="h-4 w-4" />
              Thu nhập
            </button>
            <button
              type="button"
              onClick={() => form.setValue("type", "expense")}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all",
                !isIncome
                  ? "bg-rose-600 text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              )}
            >
              <TrendingDown className="h-4 w-4" />
              Chi tiêu
            </button>
          </div>

          {/* ── Amount ── */}
          <div className="space-y-1.5">
            <Label htmlFor="amount">Số tiền (VNĐ)</Label>
            <div className="relative">
              <Input
                id="amount"
                placeholder="0"
                inputMode="numeric"
                className={cn(
                  "pr-12 text-lg font-semibold",
                  isIncome ? "focus:ring-emerald-500" : "focus:ring-rose-500"
                )}
                {...form.register("amount")}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                ₫
              </span>
            </div>
            {form.formState.errors.amount && (
              <p className="text-xs text-rose-600">{form.formState.errors.amount.message}</p>
            )}
          </div>

          {/* ── Category ── */}
          <div className="space-y-1.5">
            <Label>Danh mục</Label>
            <Select
              value={form.watch("category")}
              onValueChange={(v) => form.setValue("category", v, { shouldValidate: true })}
              placeholder="Chọn danh mục"
            >
              {categories.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </Select>
            {form.formState.errors.category && (
              <p className="text-xs text-rose-600">{form.formState.errors.category.message}</p>
            )}
          </div>

          {/* ── Account ── */}
          <div className="space-y-1.5">
            <Label>Tài khoản / Ví</Label>
            {accounts.length === 0 ? (
              <p className="text-xs text-amber-600 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                Chưa có tài khoản. Vui lòng tạo tài khoản trước.
              </p>
            ) : (
              <Select
                value={form.watch("accountId")}
                onValueChange={(v) => form.setValue("accountId", v, { shouldValidate: true })}
                placeholder="Chọn tài khoản"
              >
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}{" "}
                    <span className="text-slate-400">
                      ({ACCOUNT_TYPE_LABELS[a.type] ?? a.type})
                    </span>
                  </SelectItem>
                ))}
              </Select>
            )}
            {form.formState.errors.accountId && (
              <p className="text-xs text-rose-600">{form.formState.errors.accountId.message}</p>
            )}
          </div>

          {/* ── Date ── */}
          <div className="space-y-1.5">
            <Label htmlFor="transactionDate">Ngày giao dịch</Label>
            <Input
              id="transactionDate"
              type="date"
              {...form.register("transactionDate")}
            />
            {form.formState.errors.transactionDate && (
              <p className="text-xs text-rose-600">{form.formState.errors.transactionDate.message}</p>
            )}
          </div>

          {/* ── Description ── */}
          <div className="space-y-1.5">
            <Label htmlFor="description">Ghi chú (tùy chọn)</Label>
            <Textarea
              id="description"
              placeholder="Ví dụ: Ăn trưa với khách hàng, tiền xăng tuần này..."
              {...form.register("description")}
            />
          </div>

          {/* ── Submit ── */}
          <Button
            type="submit"
            disabled={isPending || accounts.length === 0}
            className={cn(
              "w-full mt-2",
              isIncome ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
            )}
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                {isIncome ? (
                  <TrendingUp className="mr-2 h-4 w-4" />
                ) : (
                  <TrendingDown className="mr-2 h-4 w-4" />
                )}
                Lưu {isIncome ? "khoản thu" : "khoản chi"}
              </>
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
