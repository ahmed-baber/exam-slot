import Link from "next/link";
import { BookOpen, Building2, CalendarClock, ClipboardList, Inbox, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Admin dashboard" };

const SECTIONS = [
  { href: "/admin/branches", label: "Branches", text: "Campuses where exams are taken", icon: Building2 },
  { href: "/admin/courses", label: "Courses", text: "Course catalogue and credit hours", icon: BookOpen },
  { href: "/admin/students", label: "Students", text: "Student records and portal accounts", icon: Users },
  { href: "/admin/assignments", label: "Assignments", text: "4 to 6 courses per student", icon: ClipboardList },
  { href: "/admin/slots", label: "Exam slots", text: "Dates and times students choose from", icon: CalendarClock },
  { href: "/admin/requests", label: "Requests", text: "Branch and date sheet change requests", icon: Inbox },
];

export default async function AdminHome() {
  const user = await requireAdmin();
  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900">Welcome, {user.fullName}</h1>
      <p className="mb-6 text-sm text-slate-600">Manage the exam date sheet set-up for every branch.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SECTIONS.map(({ href, label, text, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-600 hover:shadow"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-800 group-hover:bg-brand-100">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span>
              <span className="block font-medium text-slate-900">{label}</span>
              <span className="block text-sm text-slate-600">{text}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
