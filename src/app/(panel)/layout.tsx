import { redirect } from "next/navigation";
import { currentUser, userCount } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";
import DialogHost from "@/components/Dialogs";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (userCount() === 0) redirect("/kurulum");
  const user = await currentUser();
  if (!user) redirect("/giris");
  return (
    <div className="shell">
      <Sidebar username={user.username} />
      <main className="main">{children}</main>
      <DialogHost />
    </div>
  );
}
