import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/authOptions";
import HistoryClient from "@/components/HistoryClient";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const session = await getAuthSession();

  if (!session?.user?.email) {
    redirect("/login?callbackUrl=/history");
  }

  return <HistoryClient />;
}
