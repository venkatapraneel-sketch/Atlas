'use client';

import { ReactNode } from "react";
import { ClerkProvider, useAuth } from "@/components/auth/custom-auth";
import { ConvexProviderWithClerk, ConvexReactClient } from "@/lib/convex-supabase-mock";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL || "https://dummy-convex-url.convex.cloud");

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
