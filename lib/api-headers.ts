import 'server-only'
import { isIP } from 'node:net'

// Every /admin request carries the secret that tells the API it comes from this portal; in production the
// API refuses /admin requests without it. With a trusted ingress configured, the visitor's address is
// forwarded too, so sign-in limits apply to each visitor instead of to everyone using the portal.
export function apiHeaders(request?: Request): Record<string, string> {
  const secret = process.env.ADMIN_GATEWAY_SECRET
  return {
    ...(secret ? { 'X-Admin-Gateway-Secret': secret } : {}),
    ...(request ? clientHeaders(request.headers) : {}),
  }
}

// Enable only when the ingress strips and replaces the configured header on every request.
function clientHeaders(headers: Headers): Record<string, string> {
  const secret = process.env.AUTH_GATEWAY_SECRET
  const name = process.env.AUTH_TRUSTED_CLIENT_IP_HEADER
  if (!secret && !name) return {}
  if (!secret || Buffer.byteLength(secret) < 32 || !name || !/^x-[a-z0-9-]+$/.test(name.toLowerCase()))
    throw new Error('Invalid trusted gateway configuration')
  const client = headers.get(name) ?? ''
  return isIP(client) ? { 'X-Auth-Client-IP': client, 'X-Auth-Gateway-Secret': secret } : {}
}
