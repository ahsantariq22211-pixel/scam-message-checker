import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, getAuthSecret } from "@/lib/authOptions";

export const dynamic = "force-dynamic";

const handler = NextAuth(authOptions);

async function safeHandler(request, context) {
  if (!getAuthSecret() && process.env.NODE_ENV === "production") {
    console.error(
      "[FraudRadar NextAuth] Missing NEXTAUTH_SECRET environment variable."
    );
    return NextResponse.json(
      { error: "Authentication service is misconfigured: NEXTAUTH_SECRET is missing." },
      { status: 500 }
    );
  }
  return handler(request, context);
}

export { safeHandler as GET, safeHandler as POST };
