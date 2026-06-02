"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RegisterSchema } from "@finapp/shared";
import type { RegisterInput } from "@finapp/shared";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/auth.store";
import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { Turnstile } from "@marsidev/react-turnstile";
import { Wallet, Mail, Lock, Eye, EyeOff, ArrowRight, User, CheckCircle2, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const SITE_KEY = process.env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"] ?? "";

export default function RegisterPage() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [serverError, setServerError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const turnstileRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
  });

  const onSubmit = async (data: RegisterInput) => {
    if (!captchaToken) {
      setServerError("Vui lòng xác nhận bạn không phải robot.");
      return;
    }
    setServerError("");
    try {
      const { user } = await apiClient.auth.register({ ...data, captchaToken } as any);
      setUser(user as any);
      router.push("/dashboard");
    } catch (err) {
      setCaptchaToken("");
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError("Đã có lỗi xảy ra. Vui lòng thử lại.");
      }
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
      <Card className="rounded-[2rem] border-slate-200 shadow-xl">
        <CardContent className="p-8">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white">
              <Wallet className="h-7 w-7" />
            </div>
            <h2 className="text-3xl font-semibold tracking-tight">Tạo tài khoản</h2>
            <p className="mt-2 text-sm text-slate-500">Miễn phí, không cần thẻ tín dụng</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Họ tên</label>
              <div className={`flex items-center rounded-2xl border bg-white px-4 py-3 focus-within:border-slate-900 ${errors.name ? "border-red-300" : "border-slate-200"}`}>
                <User className="mr-3 h-5 w-5 text-slate-400" />
                <input
                  {...register("name")}
                  placeholder="Nguyễn Văn A"
                  autoComplete="name"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
              </div>
              {errors.name && <p className="mt-1.5 text-xs text-red-500">{errors.name.message}</p>}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Email</label>
              <div className={`flex items-center rounded-2xl border bg-white px-4 py-3 focus-within:border-slate-900 ${errors.email ? "border-red-300" : "border-slate-200"}`}>
                <Mail className="mr-3 h-5 w-5 text-slate-400" />
                <input
                  {...register("email")}
                  type="email"
                  placeholder="example@email.com"
                  autoComplete="email"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
              </div>
              {errors.email && <p className="mt-1.5 text-xs text-red-500">{errors.email.message}</p>}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Mật khẩu</label>
              <div className={`flex items-center rounded-2xl border bg-white px-4 py-3 focus-within:border-slate-900 ${errors.password ? "border-red-300" : "border-slate-200"}`}>
                <Lock className="mr-3 h-5 w-5 text-slate-400" />
                <input
                  {...register("password")}
                  type={showPassword ? "text" : "password"}
                  placeholder="Ít nhất 8 ký tự"
                  autoComplete="new-password"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="text-slate-400 hover:text-slate-700">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
            </div>

            {serverError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {serverError}
              </div>
            )}

            <div ref={turnstileRef}>
              <Turnstile
                siteKey={SITE_KEY}
                onSuccess={setCaptchaToken}
                options={{ theme: "light" }}
              />
            </div>

            <Button
              type="submit"
              disabled={isSubmitting || !captchaToken}
              className="h-12 w-full rounded-2xl bg-slate-900 text-base hover:bg-slate-800"
            >
              {isSubmitting ? (
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              ) : (
                <ArrowRight className="mr-2 h-5 w-5" />
              )}
              {isSubmitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
            </Button>
          </form>

          <div className="mt-6 rounded-2xl bg-blue-50 p-4 text-sm text-blue-800">
            <div className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Bắt đầu quản lý thu nhập, chi tiêu và theo dõi các khoản vay, đầu tư ngay hôm nay.</p>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            Đã có tài khoản?{" "}
            <Link href="/auth/login" className="font-semibold text-slate-900 hover:underline">
              Đăng nhập
            </Link>
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}
