"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button, cn } from "@/components/ui";
import { Modal } from "@/components/admin/modal";
import { selectBranch } from "./actions";

type Branch = { id: string; code: string; name: string; city: string; address: string; contact_number: string };

/** Branch selection cards + confirmation (PDF 5.2 — selection can be made only once). */
export function BranchPicker({ branches, isChange }: { branches: Branch[]; isChange: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const choice = branches.find((b) => b.id === selected);

  const save = () =>
    startTransition(async () => {
      const res = await selectBranch(selected);
      if (!res.ok) {
        toast.error(res.error);
        setConfirming(false);
        return;
      }
      toast.success(res.message);
      router.replace("/student");
    });

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Exam branch" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {branches.map((b) => {
          const active = b.id === selected;
          return (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSelected(b.id)}
              className={cn(
                "relative flex min-h-28 flex-col items-start gap-1 rounded-xl border bg-white p-4 text-left shadow-sm transition hover:border-brand-600 hover:shadow focus-visible:outline-2 focus-visible:outline-brand-600 active:scale-[0.99]",
                active ? "border-brand-700 ring-2 ring-brand-600/30" : "border-slate-200",
              )}
            >
              {active && (
                <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-brand-800 text-white">
                  <Check className="h-4 w-4" aria-hidden />
                </span>
              )}
              <span className="flex items-center gap-2 font-semibold text-slate-900">
                <Building2 className="h-4 w-4 text-brand-700" aria-hidden /> {b.name}
              </span>
              <span className="font-mono text-xs text-slate-500">{b.code}</span>
              <span className="flex items-start gap-1 text-sm text-slate-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {b.address}, {b.city}
              </span>
              <span className="text-xs text-slate-500">{b.contact_number}</span>
            </button>
          );
        })}
      </div>
      <div className="sticky bottom-0 -mx-4 flex justify-end border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <Button onClick={() => setConfirming(true)} disabled={!selected} className="w-full sm:w-auto">
          {isChange ? "Change branch" : "Confirm branch"}
        </Button>
      </div>
      <Modal open={confirming} onClose={() => !pending && setConfirming(false)} title="Confirm exam branch">
        <p className="text-sm text-slate-700">
          You are choosing <strong>{choice?.name}</strong> ({choice?.code}). This can be done <strong>only once</strong>. To change it later
          you must raise a request and wait for admin approval.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirming(false)} disabled={pending}>
            Go back
          </Button>
          <Button onClick={save} pending={pending}>
            {pending ? "Saving…" : "Yes, save branch"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
