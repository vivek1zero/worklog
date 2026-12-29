import { format, startOfDay, endOfDay, subDays } from "date-fns";

/**
 * Format seconds into HH:MM:SS for live timer and session durations.
 */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}

/**
 * Format seconds into compact human-readable hours & minutes (e.g. "2h 15m").
 */
export function formatHoursMinutes(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/**
 * Convert a local YYYY-MM-DD date string (or today) into UTC ISO bounds.
 */
export function localDayToUtcRange(dateStr?: string): {
  startUtc: string;
  endUtc: string;
  dateStr: string;
} {
  const baseDate = dateStr ? new Date(`${dateStr}T12:00:00`) : new Date();
  const start = startOfDay(baseDate);
  const end = endOfDay(baseDate);
  return {
    startUtc: start.toISOString(),
    endUtc: end.toISOString(),
    dateStr: format(baseDate, "yyyy-MM-dd"),
  };
}

/**
 * Get UTC ISO bounds for the last N days (inclusive of today).
 */
export function getLastNDaysUtcRange(days: number): {
  startUtc: string;
  endUtc: string;
} {
  const now = new Date();
  const start = startOfDay(subDays(now, Math.max(0, days - 1)));
  const end = endOfDay(now);
  return {
    startUtc: start.toISOString(),
    endUtc: end.toISOString(),
  };
}
