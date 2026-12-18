import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getAuthSession } from "@/lib/authOptions";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getAuthSession();
  if (session?.user?.id && session?.user?.email) {
    redirect("/");
  }

  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading sign-up...
        </div>
      }
    >
      <AuthForm initialMode="register" />
    </Suspense>
  );
}
