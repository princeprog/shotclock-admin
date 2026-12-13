import type { NextRequest } from 'next/server'
import { gateway, sessionCookie } from '@/lib/gateway'

async function handle(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return gateway(request, (await context.params).path, request.cookies.get(sessionCookie)?.value)
}

export { handle as GET, handle as POST, handle as PATCH }
