'use client';

import { ReactNode } from "react";
import { ClerkProvider, useAuth } from "@/components/auth/custom-auth";
import { ConvexProviderWithClerk, ConvexReactClient } from "@/lib/convex-supabase-mock";

// Only initialise the Convex client when a real URL is configured.
// Passing a dummy URL causes a hanging network connection attempt on every
// page load (visible as a slow first-visit / ERR_CONNECTION_REFUSED noise).
const CONVEX_URL = process.env.NEXT_PUBLIC_CONVEX_URL || "";
const convex = new ConvexReactClient(CONVEX_URL || "https://placeholder.convex.cloud");

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
