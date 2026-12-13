import { TokenPasswordPage } from "../token-page";

export const metadata = { title: "Reset password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  return <TokenPasswordPage token={typeof token === "string" ? token : undefined} title="Choose a new password" />;
}
