"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui";

/** Error state for admin pages: shows a safe message (no stack trace) and lets the admin retry. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto mt-10 max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm">
      <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-red-500" aria-hidden />
      <h2 className="text-lg font-semibold text-slate-900">Something went wrong</h2>
      <p className="mt-1 text-sm text-slate-600">The data could not be loaded. Please try again.</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-slate-400">Reference: {error.digest}</p>}
      <Button className="mt-4" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
