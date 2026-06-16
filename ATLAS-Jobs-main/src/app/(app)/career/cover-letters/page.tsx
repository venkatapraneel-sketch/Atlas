'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function CoverLettersRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/career?tab=cover-letter')
  }, [router])
  return null
}
