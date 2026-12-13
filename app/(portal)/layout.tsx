import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { currentAdmin, sessionCookie } from '@/lib/gateway'
import { Shell } from '@/components/shell'

export default async function Portal({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin((await cookies()).get(sessionCookie)?.value)
  if (!admin) redirect('/login')
  return <Shell admin={admin}>{children}</Shell>
}
