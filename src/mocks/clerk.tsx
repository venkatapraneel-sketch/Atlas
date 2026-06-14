'use client'

import React from 'react'

export function useAuth() {
  return {
    userId: 'mock-user-123',
    getToken: async () => 'mock-token-abc-123',
  }
}

export function ClerkProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
