"use client";

import { useState, useTransition } from "react";
import { Eye, Power } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { Modal } from "@/components/admin/modal";
import { StatusBadge } from "@/components/admin/list-parts";
import { cn } from "@/components/ui";
import type { Branch } from "./schema";
import { setBranchStatus } from "./actions";

/** Read-only details dialog ("view" in PDF 4.1 CRUD). */
export function ViewBranchButton({ branch }: { branch: Branch }) {
  const [open, setOpen] = useState(false);
  const rows: [string, React.ReactNode][] = [
    ["Code", <span key="c" className="font-mono font-semibold">{branch.code}</span>],
    ["Name", branch.name],
    ["City", branch.city],
    ["Address", branch.address],
    ["Contact number", branch.contact_number],
    ["Status", <StatusBadge key="s" status={branch.status} />],
    ["Students who selected it", branch.student_count ?? 0],
    ["Created", format(new Date(branch.created_at), "dd MMM yyyy, h:mm a")],
  ];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
        aria-label={`View ${branch.code}`}
        title="View"
      >
        <Eye className="h-4 w-4" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Branch ${branch.code}`}>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-[auto_1fr]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-sm font-medium text-slate-500">{label}</dt>
              <dd className="text-sm text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </>
  );
}

/** One-click activate / deactivate (safe alternative to deleting, PDF 4.1). */
export function ToggleBranchStatusButton({ branch }: { branch: Branch }) {
  const [pending, startTransition] = useTransition();
  const next = branch.status === "active" ? "inactive" : "active";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await setBranchStatus(branch.id, next);
          if (res.ok) toast.success(res.message);
          else toast.error(res.error);
        })
      }
      className={cn(
        "rounded p-1.5 hover:bg-slate-100 disabled:opacity-50",
        branch.status === "active" ? "text-amber-600" : "text-green-600",
      )}
      aria-label={`${next === "inactive" ? "Deactivate" : "Activate"} ${branch.code}`}
      title={next === "inactive" ? "Deactivate" : "Activate"}
    >
      <Power className={cn("h-4 w-4", pending && "animate-pulse")} />
    </button>
  );
}
