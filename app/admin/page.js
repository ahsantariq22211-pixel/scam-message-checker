import { redirect } from "next/navigation";
import { getAuthSession, isSessionAdmin } from "@/lib/authOptions";
import AdminDashboardClient from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAuthSession();

  if (!session?.user?.email) {
    redirect("/login?callbackUrl=/admin");
  }

  if (!isSessionAdmin(session)) {
    redirect("/");
  }

  return <AdminDashboardClient adminEmail={session.user.email} />;
}
