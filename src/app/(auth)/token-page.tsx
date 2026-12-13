import Link from "next/link";
import { checkToken } from "@/lib/tokens";
import { Alert, Card } from "@/components/ui";
import { SetPasswordForm } from "./forms";

/** Shared server view for /setup-password and /reset-password. */
export async function TokenPasswordPage({ token, title }: { token: string | undefined; title: string }) {
  const check = await checkToken(token ?? "");
  if (!check.ok) {
    const msg = {
      invalid: "This link is invalid.",
      expired: "This link has expired (links are valid for 24 hours).",
      used: "This link has already been used (links work only once).",
    }[check.reason];
    return (
      <Card className="flex flex-col gap-4">
        <Alert>{msg}</Alert>
        <Link href="/forgot-password" className="text-center text-sm text-brand-700 hover:underline">
          Request a new link
        </Link>
      </Card>
    );
  }
  return <SetPasswordForm token={token!} title={title} />;
}
