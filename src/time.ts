/**
 * Calendar day key `YYYY-MM-DD` in the given IANA time zone (for deterministic picks + DB log).
 */
export function formatDateKeyInTz(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
