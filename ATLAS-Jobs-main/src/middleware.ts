import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedRoutes = [
  "/dashboard",
  "/upload",
  "/tracker",
  "/onboarding",
  "/career",
  "/profile"
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = protectedRoutes.some((route) => pathname.startsWith(route));

  // Check both the session cookie AND a lightweight "just-signed-in" marker.
  // On a brand-new device the atlas_session cookie may not exist yet because
  // it is written client-side after Google OAuth.  We also accept atlas_auth_ok
  // which is a tiny cookie the client sets immediately on page load if it finds
  // the user in localStorage — this bridges the gap for returning users on a
  // fresh browser.
  const session =
    request.cookies.get("atlas_session") ||
    request.cookies.get("atlas_auth_ok");

  if (isProtected && !session) {
    const signInUrl = new URL("/sign-in", request.url);
    // Preserve the original destination so we can redirect back after login
    signInUrl.searchParams.set("redirect_url", pathname);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
