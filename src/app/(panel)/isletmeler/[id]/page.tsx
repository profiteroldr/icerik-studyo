import { notFound } from "next/navigation";
import BusinessEditor from "@/components/BusinessEditor";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "yeni") return <BusinessEditor id={null} />;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  return <BusinessEditor key={n} id={n} />;
}
