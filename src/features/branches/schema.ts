import { z } from "zod";

/** Shared by the client form (React Hook Form) and the server action. */
export const branchSchema = z.object({
  name: z.string().trim().min(2, "At least 2 characters").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,20}$/, "2–20 letters, digits or dashes"),
  city: z.string().trim().min(2, "Required").max(80),
  address: z.string().trim().min(5, "At least 5 characters").max(250),
  contact_number: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,20}$/, "7–20 digits (spaces, +, - allowed)"),
  status: z.enum(["active", "inactive"]),
});

export type BranchInput = z.input<typeof branchSchema>;
export type Branch = z.output<typeof branchSchema> & { id: string; created_at: string; student_count?: number };
