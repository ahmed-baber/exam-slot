"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Mail, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from "./schema";
import { deleteStudent, removeStudentPhoto, resendSetupEmail } from "./actions";
import { showSetupLinkToast } from "./setup-link-toast";

export function ResendSetupButton({ id, compact }: { id: string; compact?: boolean }) {
  const [pending, startTransition] = useTransition();
  const run = () =>
    startTransition(async () => {
      const res = await resendSetupEmail(id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      if (res.link) showSetupLinkToast(res.warning ?? "", res.link);
    });
  return compact ? (
    <button
      type="button"
      onClick={run}
      disabled={pending}
      className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
      aria-label="Resend password setup email"
      title="Resend setup email"
    >
      <Mail className={pending ? "h-4 w-4 animate-pulse" : "h-4 w-4"} />
    </button>
  ) : (
    <Button variant="secondary" onClick={run} pending={pending}>
      <Mail className="h-4 w-4" aria-hidden /> {pending ? "Sending…" : "Resend setup email"}
    </Button>
  );
}

export function DeleteStudentButton({ id, name, redirectTo }: { id: string; name: string; redirectTo?: string }) {
  const router = useRouter();
  return (
    <ConfirmDelete
      label={name}
      description="This permanently removes the student's login account, profile, course assignments, date sheet and requests. This cannot be undone."
      onConfirm={async () => {
        const res = await deleteStudent(id);
        if (res.ok && redirectTo) router.push(redirectTo);
        return res;
      }}
    />
  );
}

/** Optional profile photo (PDF 4.3): client-side type/size check, re-validated on the server. */
export function PhotoManager({ id, url, name }: { id: string; url: string | null; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    setError(null);
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) return setError("Photo must be JPEG, PNG or WebP.");
    if (file.size > PHOTO_MAX_BYTES) return setError("Photo must be 1 MB or smaller.");
    const fd = new FormData();
    fd.append("photo", file);
    startTransition(async () => {
      type UploadResult = { ok: boolean; message?: string; error?: string };
      const res: UploadResult = await fetch(`/api/admin/students/${id}/photo`, { method: "POST", body: fd })
        .then((r) => r.json() as Promise<UploadResult>)
        .catch(() => ({ ok: false, error: "Upload failed. Check your connection." }));
      if (res.ok) {
        toast.success(res.message ?? "Photo updated.");
        router.refresh();
      } else setError(res.error ?? "Upload failed.");
    });
  };

  const remove = () =>
    startTransition(async () => {
      const res = await removeStudentPhoto(id);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
          <img src={url} alt={`Photo of ${name}`} className="h-full w-full object-cover" />
        ) : (
          <UserRound className="h-14 w-14 text-slate-400" aria-hidden />
        )}
      </div>
      <input ref={input} type="file" accept={PHOTO_TYPES.join(",")} className="hidden" onChange={onPick} aria-label="Upload photo" />
      <div className="flex gap-1">
        <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => input.current?.click()} pending={pending}>
          <Camera className="h-3.5 w-3.5" aria-hidden /> {url ? "Change" : "Upload photo"}
        </Button>
        {url && (
          <Button variant="ghost" className="px-2 py-1 text-xs text-red-600" onClick={remove} disabled={pending} aria-label="Remove photo">
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </Button>
        )}
      </div>
      <p className="text-xs text-slate-500">Optional · JPEG/PNG/WebP · max 1 MB</p>
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
