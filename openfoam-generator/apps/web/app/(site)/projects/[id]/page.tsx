import { ProjectPage } from "@/components/course/Projects";
import { projects } from "@/projects";

/**
 * The project set is finite and known at build time. Enumerating it means an
 * unknown id is rejected by the router with a real 404, instead of streaming a
 * 200 response and painting a not-found page into it (which a crawler reads as
 * a valid page).
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((project) => ({ id: project.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = projects.find((candidate) => candidate.id === id);
  return { title: project ? `${project.code} — ${project.title}` : "Project" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectPage id={id} />;
}
