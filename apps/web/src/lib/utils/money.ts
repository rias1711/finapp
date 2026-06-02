import Decimal from "decimal.js";

/**
 * Format a numeric string as Vietnamese currency.
 * e.g. "1500000.0000" → "1.500.000 ₫"
 */
export function formatVND(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const d = new Decimal(value);
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(d.toNumber());
}

/**
 * Format as compact: 1.500.000 → "1,5 tr" / 1.000.000.000 → "1 tỷ"
 */
export function formatCompactVND(value: string | number): string {
  const n = new Decimal(value).toNumber();
  if (Math.abs(n) >= 1_000_000_000) {
    return `${(n / 1_000_000_000).toFixed(1)} tỷ`;
  }
  if (Math.abs(n) >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1)} tr`;
  }
  if (Math.abs(n) >= 1_000) {
    return `${(n / 1_000).toFixed(0)}k`;
  }
  return formatVND(value);
}

/**
 * Format percentage: "12.5000" → "12.50%"
 */
export function formatPercent(value: string | number, decimals = 2): string {
  if (value === null || value === undefined) return "—";
  return `${new Decimal(value).toFixed(decimals)}%`;
}

/**
 * Determine CSS class for positive/negative money display.
 */
export function moneyClass(value: string | number): string {
  const d = new Decimal(value);
  if (d.gt(0)) return "money-positive";
  if (d.lt(0)) return "money-negative";
  return "money-neutral";
}

/**
 * Parse a VND formatted string to numeric string.
 * "1.500.000 ₫" → "1500000"
 */
export function parseVNDInput(input: string): string {
  return input.replace(/[^\d]/g, "");
}

/**
 * Format date in Vietnamese locale.
 */
export function formatDateVN(date: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(date));
}
