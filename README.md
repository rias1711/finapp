# FinApp — Nền tảng quản lý tài chính toàn diện

Monorepo fullstack: **Fastify API** + **Next.js Web** + **Shared types/schemas**

## Stack

| Layer | Công nghệ |
|---|---|
| Frontend | Next.js 15, Tailwind CSS, shadcn/ui, TanStack Query, Zustand |
| Backend | Fastify 5, TypeScript, domain-based structure |
| Auth | Lucia v3 + Argon2 password hashing |
| ORM | Drizzle ORM |
| Database | PostgreSQL 16 |
| Formulas | Decimal.js (không dùng float cho tiền) |
| Test | Vitest (100% coverage cho financial formulas) |

## Cấu trúc project

```
finapp/
├── apps/
│   ├── api/                    # Fastify backend
│   │   └── src/
│   │       ├── domains/
│   │       │   ├── auth/       # Lucia auth
│   │       │   ├── personal/   # Thu chi, tài khoản, ngân sách
│   │       │   ├── loans/      # Khoản vay, lịch trả nợ, mô phỏng
│   │       │   ├── goals/      # Mục tiêu tiết kiệm, lãi kép
│   │       │   ├── invest/     # Watchlist, danh mục chứng khoán
│   │       │   ├── business/   # Hộ kinh doanh, P&L, hoàn vốn
│   │       │   └── dashboard/  # Tổng hợp + cảnh báo
│   │       └── shared/
│   │           ├── db/         # Drizzle schema + connection
│   │           ├── errors/     # AppError + Fastify error handler
│   │           ├── middleware/ # Auth middleware
│   │           └── utils/
│   │               ├── financial.formulas.ts   # Pure functions (testable)
│   │               └── financial.formulas.test.ts
│   └── web/                    # Next.js frontend
│       └── src/
│           ├── app/
│           │   ├── auth/       # Login, Register
│           │   └── (app)/      # Protected: Dashboard, Loans, Goals...
│           └── lib/
│               ├── api/        # Type-safe API client
│               ├── hooks/      # TanStack Query hooks per domain
│               ├── stores/     # Zustand stores
│               └── utils/      # money.ts formatting
└── packages/
    └── shared/                 # Types + Zod schemas dùng chung
```

## Khởi động local

### 1. Clone và cài dependencies

```bash
git clone <repo>
cd finapp
pnpm install
```

### 2. Chạy database

```bash
docker compose up -d
```

### 3. Cấu hình environment

```bash
# Backend
cp apps/api/.env.example apps/api/.env
# Sửa LUCIA_SECRET thành string ngẫu nhiên ≥ 32 ký tự

# Frontend
cp apps/web/.env.local.example apps/web/.env.local
```

### 4. Migrate database

```bash
pnpm db:push
# hoặc để generate migration files:
# pnpm db:generate && pnpm db:migrate
```

### 5. Chạy development

```bash
pnpm dev
# API: http://localhost:3001
# Web: http://localhost:3000
# DB Studio: pnpm db:studio → http://localhost:4983
```

### 6. Chạy tests

```bash
pnpm test
# Financial formulas có 100% coverage requirement
```

## API Endpoints

### Auth
| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/auth/register` | Đăng ký |
| POST | `/api/auth/login` | Đăng nhập |
| POST | `/api/auth/logout` | Đăng xuất |
| GET | `/api/auth/me` | Thông tin user hiện tại |

### Tài chính cá nhân
| Method | Path | Mô tả |
|---|---|---|
| GET/POST | `/api/personal/transactions` | Danh sách / Tạo giao dịch |
| PATCH/DELETE | `/api/personal/transactions/:id` | Sửa / Xoá giao dịch |
| GET/POST | `/api/personal/budgets` | Ngân sách theo tháng |
| GET | `/api/personal/stats` | Thống kê thu chi tháng |
| GET | `/api/personal/stats/categories` | Breakdown theo danh mục |

### Khoản vay
| Method | Path | Mô tả |
|---|---|---|
| GET/POST | `/api/loans` | Danh sách / Tạo khoản vay |
| GET | `/api/loans/summary` | Tổng hợp nghĩa vụ nợ |
| POST | `/api/loans/compare` | So sánh các phương án vay |
| GET | `/api/loans/:id/schedule` | Lịch trả nợ |
| POST | `/api/loans/:id/simulate` | Mô phỏng trả trước hạn |
| POST | `/api/loans/:id/payments` | Ghi nhận thanh toán thực tế |

### Mục tiêu tiết kiệm
| Method | Path | Mô tả |
|---|---|---|
| GET/POST | `/api/goals` | Danh sách / Tạo mục tiêu |
| POST | `/api/goals/compound-calculator` | Tính lãi kép |
| GET/POST | `/api/goals/:id/contributions` | Đóng góp |

### Đầu tư
| Method | Path | Mô tả |
|---|---|---|
| GET/POST | `/api/invest/watchlist` | Watchlist |
| GET/POST | `/api/invest/portfolio/transactions` | Giao dịch danh mục |
| GET | `/api/invest/portfolio/holdings` | Vị thế hiện tại |
| GET | `/api/invest/portfolio/valuation` | Định giá danh mục |

### Hộ kinh doanh
| Method | Path | Mô tả |
|---|---|---|
| GET/POST | `/api/business/products` | Sản phẩm/dịch vụ |
| GET/POST | `/api/business/sales` | Doanh thu |
| GET/POST | `/api/business/expenses` | Chi phí |
| GET | `/api/business/reports/pnl` | Báo cáo P&L |
| GET | `/api/business/reports/payback` | Phân tích hoàn vốn |

### Dashboard
| Method | Path | Mô tả |
|---|---|---|
| GET | `/api/dashboard/summary` | Tổng quan tài chính |

## Lưu ý kỹ thuật quan trọng

1. **Tất cả giá trị tiền tệ** dùng `numeric(18,4)` trong DB và `Decimal.js` khi tính toán — không bao giờ dùng JS `number` cho tiền.

2. **Lịch trả nợ** được tính và lưu snapshot khi tạo khoản vay. Mô phỏng tính in-memory, không lưu.

3. **Soft delete** toàn bộ — không có hard delete cho dữ liệu tài chính.

4. **Financial formulas** là pure functions trong `financial.formulas.ts` — isolated, testable, không side effects.

5. **Market data** (giá cổ phiếu) là stub trong MVP. Cấu hình `MARKET_API_URL` để tích hợp SSI/VNDirect/Fireant.

## Thứ tự tiếp tục phát triển

- [ ] Loan compare page (`/loans/compare`)
- [ ] Goals page với progress chart
- [ ] Personal transactions page với TanStack Table
- [ ] Budget page với spending breakdown chart
- [ ] Business dashboard với Recharts P&L chart
- [ ] Invest portfolio page
- [ ] Market data provider integration (SSI Data API)
- [ ] BullMQ + Redis cho báo cáo async
- [ ] Mobile app (React Native reusing API + shared types)
