import { requireAdmin } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/branches", label: "Branches" },
  { href: "/admin/courses", label: "Courses" },
  { href: "/admin/students", label: "Students" },
  { href: "/admin/assignments", label: "Assignments" },
  { href: "/admin/slots", label: "Exam slots" },
  { href: "/admin/requests", label: "Requests" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin(); // students are redirected away (PDF §7: admin routes closed to students)
  return (
    <AppShell title="Admin" nav={NAV} userName={user.fullName}>
      {children}
    </AppShell>
  );
}
