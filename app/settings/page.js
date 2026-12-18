import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/authOptions";
import SettingsClient from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getAuthSession();

  if (!session?.user?.email) {
    redirect("/login?callbackUrl=/settings");
  }

  return <SettingsClient />;
}
