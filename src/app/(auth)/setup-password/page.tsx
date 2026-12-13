import { TokenPasswordPage } from "../token-page";

export const metadata = { title: "Set your password" };

export default async function SetupPasswordPage({ searchParams }: PageProps<"/setup-password">) {
  const { token } = await searchParams;
  return <TokenPasswordPage token={typeof token === "string" ? token : undefined} title="Set your password" />;
}
