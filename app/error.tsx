'use client'
import { Button } from '@/components/ui/button'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-svh max-w-md content-center gap-4 p-6">
      <h1>Couldn’t load the portal</h1>
      <p>Check your connection and try again.</p>
      <Button
        onClick={() => {
          reset()
          window.location.reload()
        }}
      >
        Try again
      </Button>
    </main>
  )
}
