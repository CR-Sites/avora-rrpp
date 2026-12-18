const AR_OFFSET_MS = -3 * 60 * 60 * 1000;

function toArDate(iso: string): Date | null {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + AR_OFFSET_MS);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Format: DD/MM/YY HH:mm (Argentina UTC-3, deterministic on SSR & client) */
export function formatArDateTimeShort(iso: string): string {
  const d = toArDate(iso);
  if (!d) return "—";
  const dd = pad2(d.getUTCDate());
  const mm = pad2(d.getUTCMonth() + 1);
  const yy = String(d.getUTCFullYear()).slice(-2);
  const hh = pad2(d.getUTCHours());
  const min = pad2(d.getUTCMinutes());
  return `${dd}/${mm}/${yy} ${hh}:${min}`;
}

/** Format: DD/MM HH:mm:ss (Argentina UTC-3, deterministic on SSR & client) */
export function formatArClickTime(iso: string): string {
  const d = toArDate(iso);
  if (!d) return "—";
  const dd = pad2(d.getUTCDate());
  const mm = pad2(d.getUTCMonth() + 1);
  const hh = pad2(d.getUTCHours());
  const min = pad2(d.getUTCMinutes());
  const sec = pad2(d.getUTCSeconds());
  return `${dd}/${mm} ${hh}:${min}:${sec}`;
}

/** Format: DD/MM/YYYY HH:mm:ss (Argentina UTC-3, deterministic on SSR & client) */
export function formatArFullDateTime(iso: string): string {
  const d = toArDate(iso);
  if (!d) return "—";
  const dd = pad2(d.getUTCDate());
  const mm = pad2(d.getUTCMonth() + 1);
  const yyyy = d.getUTCFullYear();
  const hh = pad2(d.getUTCHours());
  const min = pad2(d.getUTCMinutes());
  const sec = pad2(d.getUTCSeconds());
  return `${dd}/${mm}/${yyyy} ${hh}:${min}:${sec}`;
}

/** Returns hour 0..23 in Argentina UTC-3 */
export function getArHour(iso: string): number {
  const d = toArDate(iso);
  if (!d) return -1;
  return d.getUTCHours();
}

/** Returns YYYY-MM-DD in Argentina UTC-3 */
export function getArDateIso(iso: string): string {
  const d = toArDate(iso);
  if (!d) return "";
  const yyyy = d.getUTCFullYear();
  const mm = pad2(d.getUTCMonth() + 1);
  const dd = pad2(d.getUTCDate());
  return `${yyyy}-${mm}-${dd}`;
}

/** Formats a YYYY-MM-DD date string deterministically as DD/MM/YYYY */
export function formatArDateOnly(dateStr: string | null | undefined): string {
  if (!dateStr) return "Sin fecha";
  const m = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return dateStr;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

const AR_WEEKDAYS = ["DOM", "LUN", "MAR", "MIE", "JUE", "VIE", "SAB"] as const;
const AR_MONTHS = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
] as const;

/** Parses YYYY-MM-DD deterministically for event cards without locale variance */
export function formatArEventBadge(
  dateStr: string | null | undefined
): { weekday: string; day: string; month: string; full: string } | null {
  if (!dateStr) return null;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const dayNum = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || dayNum < 1 || dayNum > 31) return null;

  const utcDate = new Date(Date.UTC(year, monthIdx, dayNum));
  const weekday = AR_WEEKDAYS[utcDate.getUTCDay()];
  const day = String(dayNum).padStart(2, "0");
  const month = AR_MONTHS[monthIdx];
  return {
    weekday,
    day,
    month,
    full: `${weekday} ${day} ${month}`,
  };
}
