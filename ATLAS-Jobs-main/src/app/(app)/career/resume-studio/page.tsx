'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function ResumeStudioRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/career?tab=resume')
  }, [router])
  return null
}
