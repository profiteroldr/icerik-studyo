import { redirect } from "next/navigation";
import { currentUser, userCount } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (userCount() === 0) redirect("/kurulum");
  if (await currentUser()) redirect("/");
  return <AuthForm mode="login" />;
}
