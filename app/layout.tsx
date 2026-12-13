import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { headers } from 'next/headers'
import './globals.css'
import { ThemeProvider } from 'next-themes'
export const viewport = { colorScheme: 'light dark' }

const fontSans = Inter({ subsets: ['latin'], variable: '--font-sans' })

export const metadata: Metadata = {
  title: 'Shotclock · Super Admin',
  robots: { index: false, follow: false },
  description: 'Shotclock administration',
  referrer: 'no-referrer',
  icons: {
    icon: [
      { url: '/shotclock-mark.svg', type: 'image/svg+xml' },
      { url: '/shotclock-icon-32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/shotclock-apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // The proxy issues a nonce per request; the theme script needs it to pass the Content-Security-Policy.
  const nonce = (await headers()).get('x-nonce') ?? undefined
  return (
    <html lang="en" suppressHydrationWarning className={fontSans.variable}>
      <body className="antialiased">
        <ThemeProvider attribute="class" nonce={nonce} defaultTheme="system" storageKey="admin-theme">
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
