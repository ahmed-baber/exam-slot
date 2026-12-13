"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Alert, Button, Card, Field } from "@/components/ui";
import { forgotPasswordAction, loginAction, setPasswordAction, type FormState } from "./actions";

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, undefined);
  return (
    <Card>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <h2 className="text-lg font-semibold">Sign in</h2>
        {notice && <Alert kind="success">{notice}</Alert>}
        {state?.error && <Alert>{state.error}</Alert>}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state?.email}
          error={state?.fieldErrors?.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={state?.fieldErrors?.password}
        />
        <Button type="submit" pending={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
        <div className="flex flex-col gap-1 text-center text-sm">
          <Link href="/forgot-password" className="text-brand-700 hover:underline">
            Forgot password?
          </Link>
          <p className="text-xs text-slate-500">Accounts are created by the university administration. Self-registration is not available.</p>
        </div>
      </form>
    </Card>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(forgotPasswordAction, undefined);
  return (
    <Card>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <h2 className="text-lg font-semibold">Forgot password</h2>
        <p className="text-sm text-slate-600">Enter your registered email. We will send a single-use reset link valid for 24 hours.</p>
        {state?.success && <Alert kind="success">{state.success}</Alert>}
        {state?.error && <Alert>{state.error}</Alert>}
        <Field label="Email" name="email" type="email" autoComplete="email" required error={state?.fieldErrors?.email} />
        <Button type="submit" pending={pending}>
          {pending ? "Sending…" : "Send reset link"}
        </Button>
        <Link href="/login" className="text-center text-sm text-brand-700 hover:underline">
          Back to sign in
        </Link>
      </form>
    </Card>
  );
}

export function SetPasswordForm({ token, title }: { token: string; title: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setPasswordAction, undefined);
  return (
    <Card>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-slate-600">At least 8 characters, including a letter and a number.</p>
        {state?.error && <Alert>{state.error}</Alert>}
        <input type="hidden" name="token" value={token} />
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          error={state?.fieldErrors?.password}
        />
        <Field
          label="Confirm password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          error={state?.fieldErrors?.confirm}
        />
        <Button type="submit" pending={pending}>
          {pending ? "Saving…" : "Save password"}
        </Button>
      </form>
    </Card>
  );
}
