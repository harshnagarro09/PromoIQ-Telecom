const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const fmtNum = (n: number, digits = 0) =>
  n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** $1.2M, $640K, $18.6K, $452 */
export function fmtUSD(n: number): string {
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e4) return `${sign}$${Math.round(a / 1e3)}K`;
  if (a >= 1e3) return `${sign}$${(a / 1e3).toFixed(1)}K`;
  return `${sign}$${Math.round(a)}`;
}
/** $1,180 */
export const fmtUSDFull = (n: number, digits = 0) =>
  `${n < 0 ? "-" : ""}$${fmtNum(Math.abs(n), digits)}`;

/** 9.8M, 182K, 12,450 */
export function fmtCompact(n: number, digits = 1): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `${(n / 1e6).toFixed(digits)}M`;
  if (a >= 1e5) return `${Math.round(n / 1e3)}K`;
  return fmtNum(n);
}

/** Fraction → "21.4%" */
export const fmtPct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;
/** Fraction difference → "+4.2 pp" */
export const fmtPP = (x: number, digits = 1) => `${x >= 0 ? "+" : "-"}${Math.abs(x * 100).toFixed(digits)} pp`;
export const fmtSignedPct = (x: number, digits = 1) => `${x >= 0 ? "+" : "-"}${Math.abs(x * 100).toFixed(digits)}%`;

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const out = new Date(y, m - 1, d);
  if (iso.length > 10) {
    const [hh, mm] = iso.slice(11, 16).split(":").map(Number);
    out.setHours(hh, mm);
  }
  return out;
}
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}
/** "Sep 24, 2026" */
export function fmtDate(x: string | Date): string {
  const d = typeof x === "string" ? parseISO(x) : x;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}
/** "Sep 15, 2026, 10:00 PM" */
export function fmtDateTime(x: string | Date): string {
  const d = typeof x === "string" ? parseISO(x) : x;
  const h = d.getHours();
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${fmtDate(d)}, ${hh}:${String(d.getMinutes()).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}
/** "2026-01" → "Jan 26" */
export function fmtMonthShort(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}
export function fmtMonthLong(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}
export const MONTH_NAMES = MONTHS;
