import { redirect } from "next/navigation";
import { getSessionUser, homeFor } from "@/lib/auth";
import { LoginForm } from "../forms";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getSessionUser();
  if (user) redirect(homeFor(user.role));
  const { password } = await searchParams;
  return <LoginForm notice={password === "set" ? "Password saved. You can now sign in." : undefined} />;
}
