"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LoginSchema } from "@finapp/shared";
import type { LoginInput } from "@finapp/shared";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/auth.store";
import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { Turnstile } from "@marsidev/react-turnstile";
import { ShieldCheck, Mail, Lock, Eye, EyeOff, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const SITE_KEY = process.env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"] ?? "";

export default function LoginPage() {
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
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
  });

  const onSubmit = async (data: LoginInput) => {
    if (!captchaToken) {
      setServerError("Vui lòng xác nhận bạn không phải robot.");
      return;
    }
    setServerError("");
    try {
      const { user } = await apiClient.auth.login({ ...data, captchaToken } as any);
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
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h2 className="text-3xl font-semibold tracking-tight">Đăng nhập</h2>
            <p className="mt-2 text-sm text-slate-500">Truy cập tài khoản quản lý tài chính của bạn</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Email</label>
              <div className={`flex items-center rounded-2xl border bg-white px-4 py-3 focus-within:border-slate-900 ${errors.email ? "border-red-300" : "border-slate-200"}`}>
                <Mail className="mr-3 h-5 w-5 text-slate-400" />
                <input
                  {...register("email")}
                  type="email"
                  autoComplete="email"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                  placeholder="example@email.com"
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
                  autoComplete="current-password"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                  placeholder="Nhập mật khẩu"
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
              {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
            </Button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            hoặc đăng nhập bằng
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" disabled className="h-11 rounded-2xl cursor-not-allowed opacity-60">
              Google
            </Button>
            <Button variant="outline" disabled className="h-11 rounded-2xl cursor-not-allowed opacity-60">
              Apple
            </Button>
          </div>

          <div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">
            <div className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Quản lý chi tiêu, ngân sách và mục tiêu tiết kiệm trên một nền tảng duy nhất.</p>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            Chưa có tài khoản?{" "}
            <Link href="/auth/register" className="font-semibold text-slate-900 hover:underline">
              Đăng ký miễn phí
            </Link>
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}
