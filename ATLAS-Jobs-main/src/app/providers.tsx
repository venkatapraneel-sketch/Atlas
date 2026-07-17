'use client';

import { ReactNode, useEffect } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { initViewportHeightFix } from "@/lib/viewportHeightFix";

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    initViewportHeightFix();
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => console.log('Service worker registered successfully:', reg.scope))
        .catch((err) => console.error('Service worker registration failed:', err));
    }
  }, []);

  return (
    <ClerkProvider publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY!}>
      {children}
    </ClerkProvider>
  );
}

