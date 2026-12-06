import { ProjectsClient } from "@/components/ProjectsClient";
import { requirePageUser } from "@/lib/auth-guard";
import { getProjectsOverview } from "@/lib/data-queries";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  await requirePageUser();
  const projects = await getProjectsOverview();
  return <ProjectsClient projects={projects} />;
}
