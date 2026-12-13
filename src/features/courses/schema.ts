import { z } from "zod";

/** Shared by the client form (React Hook Form) and the server action (PDF 4.2). */
export const courseSchema = z.object({
  course_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,20}$/, "2–20 letters, digits or dashes"),
  title: z.string().trim().min(2, "At least 2 characters").max(160),
  credit_hours: z.coerce
    .number({ message: "Enter a number" })
    .int("Whole number only")
    .min(1, "Between 1 and 6")
    .max(6, "Between 1 and 6"),
  department: z.string().trim().min(2, "Required").max(100),
  status: z.enum(["active", "inactive"]),
});

export type CourseInput = z.input<typeof courseSchema>;
export type Course = z.output<typeof courseSchema> & {
  id: string;
  created_at: string;
  assignment_count?: number;
  slot_count?: number;
};
