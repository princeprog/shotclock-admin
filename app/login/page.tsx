import { AuthLayout } from '@/components/auth-layout'
import { Heading, Notice } from '@/components/common'
import { LoginForm } from '@/components/login-form'

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const search = await searchParams
  return (
    <AuthLayout>
      <div className="grid gap-7">
        <Heading title="Super Admin" description="Sign in with your administrator account." />
        {search.expired === '1' && <Notice>Your session expired. Sign in again.</Notice>}
        {search.offline === '1' && (
          <Notice>Signed out here. The service could not confirm session revocation.</Notice>
        )}
        <LoginForm />
      </div>
    </AuthLayout>
  )
}
