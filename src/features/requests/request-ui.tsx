"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { Modal } from "@/components/admin/modal";
import { decideRequest } from "./actions";

/** Status + type filters stored in the URL so the server filters and paginates (PDF 4.6). */
export function RequestFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set("page", "1");
    router.push(`${pathname}?${next.toString()}`);
  };
  const cls = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
  return (
    <div className="flex flex-wrap gap-2">
      <select aria-label="Filter by status" className={cls} value={params.get("status") ?? ""} onChange={(e) => set("status", e.target.value)}>
        <option value="">All statuses</option>
        <option value="pending">Pending</option>
        <option value="approved">Approved</option>
        <option value="rejected">Rejected</option>
      </select>
      <select aria-label="Filter by type" className={cls} value={params.get("type") ?? ""} onChange={(e) => set("type", e.target.value)}>
        <option value="">All types</option>
        <option value="branch_change">Change branch</option>
        <option value="date_sheet_change">Change date sheet</option>
      </select>
    </div>
  );
}

export function DecideButton({ id, name, typeLabel, reason }: { id: string; name: string; typeLabel: string; reason: string }) {
  const [decision, setDecision] = useState<"approved" | "rejected" | null>(null);
  const [remark, setRemark] = useState("");
  const [pending, startTransition] = useTransition();
  const submit = () =>
    startTransition(async () => {
      const res = await decideRequest({ id, decision, remark: remark || undefined });
      if (res.ok) {
        toast.success(res.message);
        setDecision(null);
      } else toast.error(res.error);
    });
  return (
    <>
      <div className="flex justify-end gap-1">
        <Button variant="secondary" className="px-2 py-1 text-xs text-green-700" onClick={() => setDecision("approved")}>
          <Check className="h-3.5 w-3.5" aria-hidden /> Approve
        </Button>
        <Button variant="secondary" className="px-2 py-1 text-xs text-red-700" onClick={() => setDecision("rejected")}>
          <X className="h-3.5 w-3.5" aria-hidden /> Reject
        </Button>
      </div>
      <Modal open={!!decision} onClose={() => !pending && setDecision(null)} title={decision === "approved" ? "Approve request" : "Reject request"}>
        <div className="flex flex-col gap-3 text-sm">
          <p>
            <strong>{name}</strong> · {typeLabel}
          </p>
          <p className="rounded-md bg-slate-50 px-3 py-2 text-slate-700">{reason}</p>
          <p className="text-slate-600">
            {decision === "approved"
              ? "Approving unlocks this action once for the student. It locks again after they use it."
              : "Rejecting changes nothing. The student will see the rejection and your remark."}
          </p>
          <label htmlFor={`remark-${id}`} className="font-medium text-slate-700">
            Remark (optional)
          </label>
          <textarea
            id={`remark-${id}`}
            rows={3}
            maxLength={500}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-brand-600"
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDecision(null)} disabled={pending}>
              Cancel
            </Button>
            <Button variant={decision === "approved" ? "primary" : "danger"} onClick={submit} pending={pending}>
              {pending ? "Saving…" : decision === "approved" ? "Approve & unlock" : "Reject"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
