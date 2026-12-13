/** Exam times are Pakistan local time (README assumption). */
const TZ = "Asia/Karachi";

/** Current date "YYYY-MM-DD" and time "HH:MM" in Pakistan. */
export function nowPKT() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** True when the slot starts after "now" (PDF 4.5: no slot in the past). */
export function isFutureSlot(examDate: string, startTime: string) {
  const now = nowPKT();
  return examDate > now.date || (examDate === now.date && startTime.slice(0, 5) > now.time);
}

export type TimeSlot = { exam_date: string; start_time: string; end_time: string };

/** Same date and overlapping times (back-to-back allowed): a.start < b.end AND b.start < a.end. */
export function slotsOverlap(a: TimeSlot, b: TimeSlot) {
  return a.exam_date === b.exam_date && a.start_time.slice(0, 5) < b.end_time.slice(0, 5) && b.start_time.slice(0, 5) < a.end_time.slice(0, 5);
}

export const hhmm = (t: string) => t.slice(0, 5);

export function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
