import { z } from "zod";

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Pick a time");

/** Exam slot (PDF 4.5): course + date + start/end time; end must be after start. */
export const slotSchema = z
  .object({
    course_id: z.uuid("Select a course"),
    exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
    start_time: time,
    end_time: time,
  })
  .refine((v) => v.end_time.slice(0, 5) > v.start_time.slice(0, 5), {
    path: ["end_time"],
    message: "End time must be after start time",
  });

export type SlotInput = z.input<typeof slotSchema>;
export type SlotRow = {
  id: string;
  course_id: string;
  course_code: string;
  course_title: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  selected_count: number;
  created_at: string;
};
