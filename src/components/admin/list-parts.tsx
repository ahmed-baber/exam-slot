import { Inbox } from "lucide-react";
import { cn } from "@/components/ui";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {description && <p className="text-sm text-slate-600">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-green-100 text-green-800",
    inactive: "bg-slate-200 text-slate-700",
    pending: "bg-amber-100 text-amber-800",
    approved: "bg-green-100 text-green-800",
    rejected: "bg-red-100 text-red-800",
  };
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize", styles[status] ?? "bg-slate-100")}>
      {status}
    </span>
  );
}

/** Card around a table; the table scrolls horizontally on small screens (PDF §8, 360px). */
export function TableCard({ toolbar, children, footer }: { toolbar: React.ReactNode; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-2 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">{toolbar}</div>
      <div className="overflow-x-auto">{children}</div>
      {footer}
    </div>
  );
}

export function EmptyRow({ colSpan, searching }: { colSpan: number; searching: boolean }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-sm text-slate-500">
        <Inbox className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden />
        {searching ? "No records match your search." : "No records yet."}
      </td>
    </tr>
  );
}

export const th = "whitespace-nowrap px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
export const td = "whitespace-nowrap px-4 py-3 text-sm text-slate-700";
