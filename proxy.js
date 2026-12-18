import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

function getSecret() {
  return (process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "").trim();
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const secret = getSecret();

  if (!secret) {
    console.error(
      "[FraudRadar Proxy] Missing NEXTAUTH_SECRET environment variable. Redirecting to /login."
    );
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("callbackUrl", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  let token = null;
  try {
    const isHttps =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https" ||
      (process.env.NEXTAUTH_URL || "").startsWith("https://");

    token = await getToken({
      req: request,
      secret,
      secureCookie: isHttps,
    });

    if (!token) {
      token = await getToken({
        req: request,
        secret,
        secureCookie: !isHttps,
      });
    }
  } catch (error) {
    console.error("[FraudRadar Proxy] Failed to decode session token:", error);
    token = null;
  }

  if (!token?.email) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("callbackUrl", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/history/:path*",
    "/settings/:path*",
    "/admin/:path*",
  ],
};
