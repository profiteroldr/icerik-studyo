import { redirect } from "next/navigation";
import { userCount } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default function Page() {
  if (userCount() > 0) redirect("/giris");
  return <AuthForm mode="setup" />;
}
