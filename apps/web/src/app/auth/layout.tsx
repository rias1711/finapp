import { Wallet, TrendingUp, ReceiptText, Building2 } from "lucide-react";

const features = [
  { icon: TrendingUp, title: "Dòng tiền", desc: "Theo dõi thu / chi" },
  { icon: ReceiptText, title: "Giao dịch", desc: "Phân loại tự động" },
  { icon: Building2, title: "Kinh doanh", desc: "Mở rộng cho hộ KD" },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-900">
      <div className="grid min-h-screen grid-cols-[1.05fr_.95fr]">
        <section className="relative overflow-hidden p-10 text-white">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(56,189,248,0.28),transparent_32%),radial-gradient(circle_at_70%_75%,rgba(16,185,129,0.20),transparent_30%)]" />
          <div className="relative z-10 flex h-full flex-col justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-950 shadow-lg">
                <Wallet className="h-7 w-7" />
              </div>
              <div>
                <h1 className="text-xl font-semibold">FinApp</h1>
                <p className="text-sm text-slate-300">Personal & Small Business Finance</p>
              </div>
            </div>

            <div className="max-w-xl">
              <p className="mb-4 inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-slate-200 backdrop-blur">
                Quản lý thu chi cá nhân & hộ kinh doanh
              </p>
              <h2 className="text-5xl font-semibold leading-tight tracking-tight">
                Kiểm soát dòng tiền rõ ràng, ra quyết định tài chính tốt hơn.
              </h2>
              <p className="mt-5 text-lg leading-8 text-slate-300">
                Theo dõi thu nhập, chi phí, ngân sách, công nợ và báo cáo lãi/lỗ trong một nền tảng đơn giản.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4">
              {features.map((item) => (
                <div key={item.title} className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur">
                  <item.icon className="mb-3 h-6 w-6 text-emerald-300" />
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 text-sm text-slate-300">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <main className="flex items-center justify-center bg-slate-50 p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
