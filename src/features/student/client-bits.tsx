"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { Printer } from "lucide-react";
import { toast } from "sonner";
import { Button, SelectField } from "@/components/ui";
import { createRequest } from "./actions";

/** PDF 5.4: Print Date Sheet uses the browser print dialog + print stylesheet. */
export function PrintButton() {
  return (
    <Button onClick={() => window.print()} className="no-print">
      <Printer className="h-4 w-4" aria-hidden /> Print Date Sheet
    </Button>
  );
}

type RequestValues = { request_type: string; reason: string };

/** Need Help form (PDF 5.5): request type + required reason. */
export function RequestForm() {
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RequestValues>({ defaultValues: { request_type: "", reason: "" } });

  const onSubmit = (values: RequestValues) =>
    startTransition(async () => {
      const res = await createRequest(values);
      if (res.ok) {
        toast.success(res.message);
        reset();
        return;
      }
      toast.error(res.error);
      for (const [f, m] of Object.entries(res.fieldErrors ?? {})) setError(f as keyof RequestValues, { message: m });
    });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <SelectField
        label="What do you need?"
        placeholder="Select a request type…"
        options={[
          { value: "branch_change", label: "Request to change branch" },
          { value: "date_sheet_change", label: "Request to change date sheet" },
        ]}
        {...register("request_type")}
        error={errors.request_type?.message}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor="reason" className="text-sm font-medium text-slate-700">
          Reason <span className="text-red-600">*</span>
        </label>
        <textarea
          id="reason"
          rows={4}
          maxLength={1000}
          placeholder="Explain why you need this change (at least 10 characters)."
          aria-invalid={!!errors.reason || undefined}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-600"
          {...register("reason")}
        />
        {errors.reason && <p className="text-xs text-red-600">{errors.reason.message}</p>}
      </div>
      <Button type="submit" pending={pending} className="self-end">
        {pending ? "Submitting…" : "Submit request"}
      </Button>
    </form>
  );
}
