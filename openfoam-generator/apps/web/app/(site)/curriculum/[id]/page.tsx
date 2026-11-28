import { ModulePage } from "@/components/course/Curriculum";
import { modules } from "@/data/modules";

export const dynamicParams = false;

export function generateStaticParams() {
  return modules.map((module) => ({ id: module.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const match = modules.find((candidate) => candidate.id === id);
  return { title: match ? `${match.n}. ${match.title}` : "Module" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ModulePage id={id} />;
}
