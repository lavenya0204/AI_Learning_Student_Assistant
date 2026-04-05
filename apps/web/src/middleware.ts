import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const key = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "dev_secret_replace_me",
);

async function isAuthenticated(token?: string) {
  if (!token) return false;
  try {
    await jwtVerify(token, key);
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const token = req.cookies.get("ala_session")?.value;
  const authed = await isAuthenticated(token);
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/dashboard") && !authed) {
    return NextResponse.redirect(new URL("/auth", req.url));
  }

  if (
    (pathname === "/auth" || pathname === "/") &&
    authed &&
    pathname === "/auth"
  ) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/auth", "/"],
};

