"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, SelectField } from "@/components/ui";
import { Modal } from "@/components/admin/modal";
import type { ActionResult } from "@/lib/action-result";
import { branchSchema, type Branch, type BranchInput } from "./schema";
import { createBranch, updateBranch } from "./actions";

const EMPTY: BranchInput = { name: "", code: "", city: "", address: "", contact_number: "", status: "active" };

/** "Add branch" button or row "Edit" icon that opens the branch form in a modal. */
export function BranchFormButton({ branch }: { branch?: Branch }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {branch ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
          aria-label={`Edit ${branch.code}`}
          title="Edit"
        >
          <Pencil className="h-4 w-4" />
        </button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden /> Add branch
        </Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={branch ? `Edit branch ${branch.code}` : "Add branch"}>
        <BranchForm branch={branch} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function BranchForm({ branch, onDone }: { branch?: Branch; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<BranchInput>({
    resolver: zodResolver(branchSchema),
    defaultValues: branch
      ? { name: branch.name, code: branch.code, city: branch.city, address: branch.address, contact_number: branch.contact_number, status: branch.status }
      : EMPTY,
  });

  const onSubmit = (values: BranchInput) =>
    startTransition(async () => {
      const res: ActionResult = branch ? await updateBranch(branch.id, values) : await createBranch(values);
      if (res.ok) {
        toast.success(res.message);
        onDone();
        return;
      }
      toast.error(res.error);
      for (const [field, message] of Object.entries(res.fieldErrors ?? {})) setError(field as keyof BranchInput, { message });
    });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Name" required {...register("name")} error={errors.name?.message} />
      <Field label="Code (unique)" required {...register("code")} error={errors.code?.message} inputClassName="uppercase" />
      <Field label="City" required {...register("city")} error={errors.city?.message} />
      <Field label="Contact number" type="tel" required {...register("contact_number")} error={errors.contact_number?.message} />
      <Field label="Address" required {...register("address")} error={errors.address?.message} className="sm:col-span-2" />
      <SelectField
        label="Status"
        {...register("status")}
        error={errors.status?.message}
        options={[
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
        ]}
      />
      <div className="flex items-end justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" pending={pending}>
          {pending ? "Saving…" : branch ? "Save changes" : "Create branch"}
        </Button>
      </div>
    </form>
  );
}
