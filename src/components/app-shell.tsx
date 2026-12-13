import Link from "next/link";
import { GraduationCap, LogOut } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { NavLinks, type NavItem } from "./nav-links";

/** Responsive shell: sidebar on desktop, scrollable top tab bar on phones. */
export function AppShell({
  title,
  nav,
  userName,
  children,
}: {
  title: string;
  nav: NavItem[];
  userName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <aside className="no-print border-b border-slate-200 bg-brand-900 text-white md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-2 px-4 py-3 md:py-5">
          <Link href={nav[0].href} className="flex items-center gap-2 font-semibold">
            <GraduationCap className="h-6 w-6" aria-hidden />
            <span>ExamSlot</span>
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-xs font-normal">{title}</span>
          </Link>
          <form action={logoutAction} className="md:hidden">
            <button className="rounded p-2 hover:bg-white/10" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
        <NavLinks items={nav} />
        <div className="hidden px-4 py-4 md:block">
          <p className="truncate text-xs text-white/70" title={userName}>
            Signed in as {userName}
          </p>
          <form action={logoutAction} className="mt-2">
            <button className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-white/10">
              <LogOut className="h-4 w-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="page-enter min-w-0 flex-1 px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}
