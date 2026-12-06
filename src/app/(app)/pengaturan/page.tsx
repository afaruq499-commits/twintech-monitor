import { getAppSettings } from "@/lib/data-queries";
import { requirePageUser } from "@/lib/auth-guard";
import { SettingsClient } from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function PengaturanPage() {
  const currentUser = await requirePageUser();
  const settings = await getAppSettings();

  return <SettingsClient initialSettings={settings} currentUser={currentUser} />;
}
