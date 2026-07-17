import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/upload(.*)",
  // "/results(.*)",
  "/tracker(.*)",
  // "/system(.*)",
  "/onboarding(.*)"
]);

export default clerkMiddleware(async (auth, req) => {
  // Bypassed for local development testing
  // if (isProtectedRoute(req)) {
  //   await auth.protect()
  // }
});

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
