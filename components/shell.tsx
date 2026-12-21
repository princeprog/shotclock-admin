'use client'

import { useState, useEffect, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  Building2,
  LayoutDashboard,
  Mail,
  LockKeyhole,
  Users,
  ScrollText,
  Menu,
  ShieldCheck,
  LogOut,
  Sun,
  Moon,
  Monitor,
  Settings,
  MessageSquare,
  HeartPulse,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Modal } from '@/components/common'
import { ShotclockLogo } from '@/components/shotclock-logo'
import { api, ApiError } from '@/lib/client'
import { toast } from 'sonner'
import type { Admin } from '@/lib/models'

const pages = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/organizations', 'Organizations', Building2],
  ['/users', 'Users', Users],
  ['/invitations', 'Invitations', Mail],
  ['/feedback', 'Feedback', MessageSquare],
  ['/privacy-requests', 'Privacy requests', LockKeyhole],
  ['/activity', 'Activity logs', ScrollText],
  ['/system', 'System', HeartPulse],
  ['/account', 'Account', Settings],
] as const

function Navigation({ admin, close }: { admin: Admin; close?: () => void }) {
  const path = usePathname()
  return (
    <div className="flex h-full flex-col gap-7">
      <Link href="/" onClick={close} className="w-fit">
        <ShotclockLogo />
      </Link>
      <nav aria-label="Administration" className="grid gap-1">
        {pages.map(([href, name, Icon]) => (
          <Link
            key={href}
            href={href}
            onClick={close}
            aria-current={path === href || path.startsWith(href + '/') ? 'page' : undefined}
            className="nav-item"
          >
            <Icon />
            {name}
          </Link>
        ))}
      </nav>
      <Link href="/account" className="mt-auto flex items-center gap-3 border-t pt-5" onClick={close}>
        <span className="avatar">{(admin.name || admin.email)[0].toUpperCase()}</span>
        <span className="grid min-w-0">
          <strong className="truncate">{admin.name || 'Administrator'}</strong>
          <span className="truncate text-xs text-muted-foreground">{admin.email}</span>
        </span>
      </Link>
    </div>
  )
}
const subscribe = () => () => {}
function ThemeButton() {
  const { theme: stored, setTheme } = useTheme()
  const theme = useSyncExternalStore<string | undefined>(
    subscribe,
    () => stored,
    () => undefined,
  )
  const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
  const label = 'Theme: ' + (theme || 'system') + '. Switch to ' + next
  return (
    <Button variant="ghost" size="icon" title={label} aria-label={label} onClick={() => setTheme(next)}>
      {theme === 'light' ? <Sun /> : theme === 'dark' ? <Moon /> : <Monitor />}
    </Button>
  )
}
export function Shell({ children, admin }: { children: ReactNode; admin: Admin }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } }),
  )
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  useEffect(() => {
    function check(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload()
    }
    function sessionChanged(event: StorageEvent) {
      if (event.key === 'admin-session-change') {
        client.clear()
        window.location.reload()
      }
    }
    window.addEventListener('storage', sessionChanged)
    window.addEventListener('pageshow', check)
    return () => {
      window.removeEventListener('storage', sessionChanged)
      window.removeEventListener('pageshow', check)
    }
  }, [client])
  async function logout() {
    setSigningOut(true)
    try {
      await api('auth/logout', {})
      client.clear()
      window.location.replace('/login')
    } catch (error) {
      if (error instanceof ApiError && error.status === 502) {
        client.clear()
        window.location.replace('/login?offline=1')
      } else {
        setSigningOut(false)
        toast.error('Sign out failed. Check your connection and retry.')
      }
    }
  }
  return (
    <QueryClientProvider client={client}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 hidden w-60 overflow-auto border-r bg-sidebar p-5 lg:block">
        <Navigation admin={admin} />
      </aside>
      {open && (
        <Modal side="left" title="Navigation" close={() => setOpen(false)}>
          <Navigation admin={admin} close={() => setOpen(false)} />
        </Modal>
      )}
      <div className="lg:pl-60">
        <header className="flex min-h-16 items-center gap-2 border-b bg-background px-4 md:px-8">
          <Button
            className="lg:hidden"
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </Button>
          <ShieldCheck className="size-4 text-brand" />
          <span className="mr-auto font-medium">Super Admin</span>
          <ThemeButton />
          <Button variant="ghost" disabled={signingOut} onClick={logout}>
            <LogOut data-icon="inline-start" />
            <span className="max-sm:sr-only">Sign out</span>
          </Button>
        </header>
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 p-4 outline-none md:p-8"
        >
          {children}
        </main>
      </div>
      <Toaster position="bottom-right" richColors />
    </QueryClientProvider>
  )
}
