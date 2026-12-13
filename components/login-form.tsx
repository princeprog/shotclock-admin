'use client'
import { Entry, SubmitForm } from '@/components/common'
import { api } from '@/lib/client'

export function LoginForm() {
  return (
    <SubmitForm
      label="Sign in"
      submit={async (data) => {
        await api('auth/login', {
          email: String(data.get('email')).trim(),
          password: String(data.get('password')),
        })
        window.location.replace('/')
      }}
    >
      <Entry label="Email" name="email" type="email" autoComplete="username" autoCapitalize="none" />
      <Entry label="Password" name="password" type="password" autoComplete="current-password" />
    </SubmitForm>
  )
}
