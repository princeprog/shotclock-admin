import type { NextRequest } from 'next/server'
import { sessionCookie } from '@/lib/gateway'
import { privacyGateway } from '@/lib/privacy-gateway'

function handle(request: NextRequest) {
  return privacyGateway(request, request.cookies.get(sessionCookie)?.value)
}

export { handle as GET, handle as POST }
