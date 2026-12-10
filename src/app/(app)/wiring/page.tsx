import { Metadata } from "next";
import { requirePageUser } from "@/lib/auth-guard";
import { WiringWorkspace } from "@/components/wiring/WiringWorkspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Diagram Wiring Studio | PT Twintech Precision",
  description:
    "Pembuat diagram wiring elektrikal plug & play standar PT. Twintech Precision dengan simbol IEC, copy-paste antar proyek, dan export PDF Vektor CAD.",
};

export default async function WiringPage({
  searchParams,
}: {
  searchParams: Promise<{ diagramId?: string; projectId?: string }>;
}) {
  await requirePageUser();
  const params = await searchParams;
  return (
    <WiringWorkspace
      initialDiagramId={params.diagramId || ""}
      initialProjectId={params.projectId || ""}
    />
  );
}
