import { requireStudent } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

const NAV = [
  { href: "/student", label: "Dashboard" },
  { href: "/student/date-sheet", label: "Date sheet" },
  { href: "/student/requests", label: "Need help" },
];

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStudent(); // admins are redirected to /admin
  return (
    <AppShell title="Student" nav={NAV} userName={user.fullName}>
      {children}
    </AppShell>
  );
}
