import { notFound } from "next/navigation";
import MannequinEditor from "@/components/MannequinEditor";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const n = Number((await params).id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  return <MannequinEditor key={n} id={n} />;
}
