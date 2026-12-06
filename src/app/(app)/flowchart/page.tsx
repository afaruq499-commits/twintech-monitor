import { Metadata } from "next";
import { requirePageUser } from "@/lib/auth-guard";
import { FlowchartWorkspace } from "@/components/flowchart/FlowchartWorkspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Flowchart Studio | PT Twintech Precision",
  description:
    "Editor flowchart native mandiri standar Twintech Suite dengan daftar diagram cloud, auto-save, palet bentuk, kanvas zoom & pan, minimap, dan grid snap.",
};

export default async function FlowchartPage() {
  await requirePageUser();
  return <FlowchartWorkspace />;
}
