'use client';

import { ReactNode, useEffect } from "react";
import { ClerkProvider, useAuth } from "@/components/auth/custom-auth";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { initViewportHeightFix } from "@/lib/viewportHeightFix";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

// Immediate dev-mode unregistration to break reload loops before mounting
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && process.env.NODE_ENV !== 'production') {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister().then((unregistered) => {
        if (unregistered) {
          console.log('Dev Mode Module: Unregistered active service worker. Refreshing clean page...');
          window.location.reload();
        }
      });
    }
  });
}

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    initViewportHeightFix();
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js')
          .then((reg) => console.log('Service worker registered successfully:', reg.scope))
          .catch((err) => console.error('Service worker registration failed:', err));
      } else {
        // Automatically unregister service workers in development to avoid HMR reload loops
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const registration of registrations) {
            registration.unregister();
            console.log('Dev Mode: Unregistered active service worker to prevent HMR caching conflicts');
          }
        });
      }
    }
  }, []);

  return (
    <ClerkProvider publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY!}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

