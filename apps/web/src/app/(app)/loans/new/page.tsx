"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { CreateLoanSchema } from "@finapp/shared";
import type { CreateLoanInput } from "@finapp/shared";
import { useCreateLoan } from "@/lib/hooks/use-loans";

const LOAN_TYPES = [
  { value: "personal", label: "Vay tiêu dùng" },
  { value: "mortgage", label: "Vay mua nhà" },
  { value: "auto", label: "Vay mua xe" },
  { value: "installment", label: "Trả góp" },
  { value: "business", label: "Vay kinh doanh" },
];

const INTEREST_METHODS = [
  { value: "reducing_balance", label: "Dư nợ giảm dần (lãi thực tế thấp hơn)" },
  { value: "flat_rate", label: "Dư nợ ban đầu (lãi phẳng — ngân hàng/CTTC thường dùng)" },
];

function Field({
  label,
  error,
  children,
  hint,
}: {
  label: string;
  error: string | undefined;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring transition";

export default function NewLoanPage() {
  const router = useRouter();
  const createLoan = useCreateLoan();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
  } = useForm<CreateLoanInput>({
    resolver: zodResolver(CreateLoanSchema),
    defaultValues: {
      loanType: "personal",
      interestMethod: "reducing_balance",
      paymentCycle: "monthly",
      extraFees: "0",
    },
  });

  const onSubmit = async (data: CreateLoanInput) => {
    const loan = await createLoan.mutateAsync(data);
    router.push(`/loans/${loan.id}`);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Thêm khoản vay mới</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Hệ thống sẽ tự động tính lịch trả nợ và tổng lãi phải trả
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 bg-card border border-border rounded-xl p-6">
        <Field label="Tên khoản vay" error={errors.name?.message}>
          <input
            {...register("name")}
            placeholder="VD: Vay mua xe Honda 2024"
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Loại vay" error={errors.loanType?.message}>
            <select {...register("loanType")} className={inputClass}>
              {LOAN_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </Field>

          <Field label="Chu kỳ thanh toán" error={errors.paymentCycle?.message}>
            <select {...register("paymentCycle")} className={inputClass}>
              <option value="monthly">Hàng tháng</option>
              <option value="quarterly">Hàng quý</option>
              <option value="biweekly">2 tuần/lần</option>
            </select>
          </Field>
        </div>

        <Field
          label="Số tiền vay (VND)"
          error={errors.principal?.message}
          hint="Nhập số không có dấu phẩy, VD: 200000000"
        >
          <input
            {...register("principal")}
            placeholder="200000000"
            inputMode="numeric"
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field
            label="Lãi suất (%/năm)"
            error={errors.annualInterestRate?.message}
            hint="VD: 12.5 cho 12.5%/năm"
          >
            <input
              {...register("annualInterestRate")}
              placeholder="12.5"
              inputMode="decimal"
              className={inputClass}
            />
          </Field>

          <Field label="Thời hạn (tháng)" error={errors.termMonths?.message}>
            <input
              {...register("termMonths", { valueAsNumber: true })}
              placeholder="36"
              inputMode="numeric"
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Ngày bắt đầu vay" error={errors.startDate?.message}>
          <input
            {...register("startDate")}
            type="date"
            className={inputClass}
          />
        </Field>

        <Field
          label="Phương thức tính lãi"
          error={errors.interestMethod?.message}
          hint="Dư nợ giảm dần cho tổng lãi thấp hơn. Dư nợ ban đầu thường dùng ở công ty tài chính."
        >
          <select {...register("interestMethod")} className={inputClass}>
            {INTEREST_METHODS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </Field>

        <Field
          label="Phí phát sinh (VND)"
          error={errors.extraFees?.message}
          hint="Phí thẩm định, phí bảo hiểm khoản vay, v.v. — nếu có"
        >
          <input
            {...register("extraFees")}
            placeholder="0"
            inputMode="numeric"
            className={inputClass}
          />
        </Field>

        {createLoan.error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {createLoan.error.message}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm hover:bg-accent transition-colors"
          >
            Huỷ
          </button>
          <button
            type="submit"
            disabled={isSubmitting || createLoan.isPending}
            className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {createLoan.isPending ? "Đang tạo..." : "Tạo khoản vay"}
          </button>
        </div>
      </form>
    </div>
  );
}
