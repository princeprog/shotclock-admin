import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CaseSummary, PrivacyQueue } from '../components/privacy-queue'
import type { PrivacyCase } from '../lib/privacy'

const item: PrivacyCase = {
  id: '12345678',
  requester: 'requester@example.test',
  organization: null,
  organization_id: null,
  player_id: null,
  kind: 'rectification',
  subject: 'account',
  status: 'pending_verification',
  created_at: '2026-12-19T12:34:00Z',
  details: 'Private description',
  resolution: null,
  events: [],
}

test('the queue shows a minimal summary and keeps contact and request details inside the review', () => {
  const client = new QueryClient()
  client.setQueryData(['admin', 'privacy-requests', 'pending_verification', 1], {
    items: [item],
    hasMore: false,
  })
  const html = render(
    <QueryClientProvider client={client}>
      <PrivacyQueue />
    </QueryClientProvider>,
  )
  assert.match(html, /Awaiting verification/)
  assert.match(html, /aria-haspopup="dialog"/)
  assert.match(html, /Ref 12345678/)
  assert.match(html, /Rectification/)
  assert.doesNotMatch(html, /requester@example|Private description/)
  client.clear()
})

test('review dates use UTC and private notes are separated from public outcomes', () => {
  const html = render(
    <CaseSummary
      item={{
        ...item,
        resolution: 'Public decision',
        events: [
          {
            action: 'resolve',
            note: 'Internal rationale',
            reviewer: 'Reviewer',
            created_at: item.created_at,
          },
        ],
      }}
    />,
  )
  assert.match(html, /UTC/)
  assert.match(html, /Private review history/)
  assert.match(html, /Reply to requester/)
  assert.match(html, /Internal rationale/)
  assert.match(html, /Public decision/)
})
