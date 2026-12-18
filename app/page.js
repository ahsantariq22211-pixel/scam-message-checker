import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/authOptions";
import ScannerDashboardClient from "@/components/ScannerDashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAuthSession();

  if (!session?.user) {
    redirect("/login");
  }

  return <ScannerDashboardClient />;
}
