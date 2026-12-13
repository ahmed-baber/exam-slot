"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { AlertTriangle, CalendarDays, Check, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button, cn } from "@/components/ui";
import { formatTime, slotsOverlap } from "@/lib/time";
import { saveDateSheet } from "./actions";

type Course = { id: string; course_code: string; title: string; credit_hours: number };
type Slot = { id: string; course_id: string; exam_date: string; start_time: string; end_time: string };

/** Pick one admin-created slot per assigned course; conflicts are detected live (PDF 5.3). */
export function DateSheetDesigner({ courses, slots, initial }: { courses: Course[]; slots: Slot[]; initial: Record<string, string> }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Record<string, string>>(initial);
  const [pending, startTransition] = useTransition();
  const byId = useMemo(() => new Map(slots.map((s) => [s.id, s])), [slots]);
  const code = (courseId: string) => courses.find((c) => c.id === courseId)?.course_code ?? "";

  // Conflict: two chosen slots on the same date with overlapping times.
  const conflicts = useMemo(() => {
    const chosen = Object.values(picked).map((id) => byId.get(id)).filter(Boolean) as Slot[];
    const list: { a: Slot; b: Slot }[] = [];
    for (let i = 0; i < chosen.length; i++)
      for (let j = i + 1; j < chosen.length; j++) if (slotsOverlap(chosen[i], chosen[j])) list.push({ a: chosen[i], b: chosen[j] });
    return list;
  }, [picked, byId]);
  const conflictIds = new Set(conflicts.flatMap((c) => [c.a.id, c.b.id]));
  const missing = courses.filter((c) => !picked[c.id]);
  const canSave = missing.length === 0 && conflicts.length === 0;

  const save = () =>
    startTransition(async () => {
      const res = await saveDateSheet(courses.map((c) => picked[c.id]));
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      router.replace("/student/date-sheet/view?saved=1");
    });

  return (
    <div className="flex flex-col gap-4">
      {conflicts.length > 0 && (
        <div role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Time conflict — saving is blocked</p>
            <ul className="mt-1 list-disc pl-4">
              {conflicts.map(({ a, b }) => (
                <li key={`${a.id}-${b.id}`}>
                  {code(a.course_id)} ({formatTime(a.start_time)}–{formatTime(a.end_time)}) and {code(b.course_id)} (
                  {formatTime(b.start_time)}–{formatTime(b.end_time)}) overlap on {format(new Date(`${a.exam_date}T00:00:00`), "EEE dd MMM")}.
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {courses.map((c) => {
        const options = slots.filter((s) => s.course_id === c.id);
        return (
          <section key={c.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold text-slate-900">
                <span className="font-mono">{c.course_code}</span> · {c.title}
              </h2>
              {picked[c.id] ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
                  <Check className="h-3.5 w-3.5" aria-hidden /> Slot selected
                </span>
              ) : (
                <span className="text-xs text-amber-700">Choose a slot</span>
              )}
            </div>
            {options.length === 0 ? (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
                No exam slots are open for this course yet. Please check back later or contact the administration.
              </p>
            ) : (
              <div role="radiogroup" aria-label={`Slots for ${c.course_code}`} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {options.map((s) => {
                  const active = picked[c.id] === s.id;
                  const clash = active && conflictIds.has(s.id);
                  const d = new Date(`${s.exam_date}T00:00:00`);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPicked((p) => ({ ...p, [c.id]: s.id }))}
                      className={cn(
                        "flex min-h-16 flex-col items-start rounded-lg border px-3 py-2 text-left text-sm transition active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-brand-600",
                        clash
                          ? "border-red-500 bg-red-50 ring-2 ring-red-500/20"
                          : active
                            ? "border-brand-700 bg-brand-50 ring-2 ring-brand-600/25"
                            : "border-slate-200 hover:border-brand-600 hover:bg-slate-50",
                      )}
                    >
                      <span className="flex items-center gap-1.5 font-medium text-slate-900">
                        <CalendarDays className="h-4 w-4 text-slate-500" aria-hidden /> {format(d, "EEE, dd MMM yyyy")}
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <Clock className="h-4 w-4 text-slate-400" aria-hidden /> {formatTime(s.start_time)} – {formatTime(s.end_time)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between md:-mx-8 md:px-8">
        <p className="text-sm text-slate-600">
          {missing.length > 0
            ? `${courses.length - missing.length} of ${courses.length} courses scheduled — choose a slot for every course.`
            : conflicts.length > 0
              ? "Resolve the time conflict to save."
              : "All courses scheduled. Saving locks your date sheet."}
        </p>
        <Button onClick={save} disabled={!canSave} pending={pending} className="w-full sm:w-auto">
          {pending ? "Saving…" : "Save date sheet"}
        </Button>
      </div>
    </div>
  );
}
