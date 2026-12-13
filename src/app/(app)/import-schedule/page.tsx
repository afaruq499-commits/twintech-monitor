import { Suspense } from "react";
import { ScheduleImportClient } from "@/components/ScheduleImportClient";
import { getProjectsBasicList } from "@/lib/data-queries";

export const dynamic = "force-dynamic";

export default async function ScheduleImportPage() {
  const projects = await getProjectsBasicList();

  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-500 font-bold">
          Memuat importer schedule...
        </div>
      }
    >
      <ScheduleImportClient
        projects={projects.map((p) => ({
          id: p.id,
          kode: p.kode,
          nama: p.nama,
          client: p.client,
          lanesCount: p.lanesCount,
        }))}
      />
    </Suspense>
  );
}
