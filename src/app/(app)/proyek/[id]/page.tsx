import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProjectDetailClient } from "@/components/ProjectDetailClient";
import { getProjectDetail } from "@/lib/data-queries";
import { requirePageUser } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const sessionUser = await requirePageUser();
  const { id } = await params;
  const project = await getProjectDetail(id);
  if (!project) notFound();

  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Memuat proyek...</div>}>
      <ProjectDetailClient
        project={project}
        currentUserRole={sessionUser?.role ?? "MEMBER"}
        currentUserName={sessionUser?.nama ?? sessionUser?.username ?? "User"}
      />
    </Suspense>
  );
}
