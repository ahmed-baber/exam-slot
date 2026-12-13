import { z } from "zod";

const req = (label: string, max = 120) => z.string().trim().min(2, `${label} is required`).max(max, `At most ${max} characters`);

/** 13-digit CNIC / B-Form, with or without dashes; stored as 12345-1234567-1. */
const cnic = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{5}-?\d{7}-?\d$/, `${label}: 13 digits, e.g. 35202-1234567-1`)
    .transform((v) => {
      const d = v.replace(/-/g, "");
      return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
    });

const phone = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9\s-]{6,18}$/, `${label}: 7–19 digits, e.g. 0300-1234567`);

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

/** Complete student record (PDF 4.3): personal, parent/guardian and academic groups. */
export const studentSchema = z.object({
  // Personal
  full_name: req("Full name"),
  email: z.email("Enter a valid email").trim().toLowerCase().max(254),
  phone: phone("Phone"),
  cnic: cnic("CNIC / B-Form"),
  date_of_birth: z
    .string()
    .regex(isoDate, "Pick a date")
    .refine((v) => {
      const d = new Date(`${v}T00:00:00`);
      const now = new Date();
      const age = (now.getTime() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
      return age >= 10 && age <= 100;
    }, "Age must be between 10 and 100 years"),
  gender: z.enum(["male", "female", "other"], { message: "Select a gender" }),
  address: z.string().trim().min(5, "Address is required").max(250),
  // Parent / guardian
  guardian_name: req("Father / guardian name"),
  guardian_cnic: cnic("Parent CNIC"),
  guardian_occupation: req("Occupation", 100),
  guardian_contact: phone("Contact number"),
  emergency_contact: phone("Emergency contact"),
  // Academic
  registration_no: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9/-]{2,29}$/, "3–30 letters, digits, - or /"),
  program: req("Program / degree"),
  semester: z.coerce.number({ message: "Enter a number" }).int("Whole number").min(1, "1–12").max(12, "1–12"),
  session: req("Session / batch", 30),
  previous_qualification: req("Previous qualification"),
  previous_institute: req("Previous institute", 160),
  previous_marks: z.string().trim().min(1, "Marks or CGPA is required").max(20, "At most 20 characters"),
});

export type StudentInput = z.input<typeof studentSchema>;
export type StudentValues = z.output<typeof studentSchema>;

/** Fields stored in `profiles` vs `students`. */
export const PROFILE_FIELDS = ["full_name", "email"] as const;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX_BYTES = 1024 * 1024;

export type StudentRow = {
  id: string;
  full_name: string;
  email: string;
  registration_no: string;
  program: string;
  semester: number;
  session: string;
  branch_code: string | null;
  branch_name: string | null;
  course_count: number;
  date_sheet_saved: boolean;
  created_at: string;
};
