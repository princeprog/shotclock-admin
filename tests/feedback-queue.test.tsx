import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { FeedbackQueue, FeedbackSummary } from '../components/feedback-queue'
import { queueParams, type FeedbackDetail, type FeedbackRow } from '../lib/feedback'

const row: FeedbackRow = {
  id: '3f0e8d1a-2b4c-4d6e-8f10-123456789abc',
  reference: 'FB-3F0E8D1A',
  kind: 'problem',
  impact: 'blocking',
  summary: 'Clock froze in the second quarter',
  status: 'new',
  priority: null,
  awaiting_operator: true,
  created_at: '2026-12-20T09:15:00Z',
  updated_at: '2026-12-20T09:15:00Z',
  organization_id: null,
  organization: 'Pilot league office',
  submitter: 'owner@example.test',
}

test('the queue lists summaries for triage and keeps sender details inside the review', () => {
  const client = new QueryClient()
  const params = queueParams({ view: 'awaiting', kind: '', priority: '', reference: '', page: 1 })
  client.setQueryData(['admin', 'feedback', params.toString()], { items: [row], hasMore: false })
  const html = render(
    <QueryClientProvider client={client}>
      <FeedbackQueue />
    </QueryClientProvider>,
  )
  assert.match(html, /Clock froze in the second quarter/)
  assert.match(html, /FB-3F0E8D1A · Problem · Blocking/)
  assert.match(html, /Needs reply/)
  assert.match(html, /Not triaged/)
  assert.match(html, /aria-haspopup="dialog"/)
  assert.doesNotMatch(html, /owner@example\.test/)
  client.clear()
})

test('the review separates private notes from replies and shows the attached context in UTC', () => {
  const item: FeedbackDetail = {
    ...row,
    priority: 'urgent',
    details: 'The clock stopped updating on the venue tablet.',
    context: { page: '/scorekeeping/games/x/clock', online: false, viewport: '1280x800', ignored: 'x' },
    closed_at: null,
    submitter_name: 'Pilot Owner',
    events: [
      { id: '1', author: 'operator', kind: 'change', body: null, status: 'planned', priority: 'urgent', created_at: row.created_at, operator: 'Operator' },
      { id: '2', author: 'operator', kind: 'note', body: 'Check firmware', status: null, priority: null, created_at: row.created_at, operator: 'Operator' },
      { id: '3', author: 'operator', kind: 'reply', body: 'Fix coming', status: null, priority: null, created_at: row.created_at, operator: 'Operator' },
      { id: '4', author: 'submitter', kind: 'comment', body: 'Thanks', status: null, priority: null, created_at: row.created_at, operator: null },
    ],
  }
  const html = render(<FeedbackSummary item={item} />)
  assert.match(html, /Pilot Owner · owner@example\.test/)
  assert.match(html, /Changed status planned and priority urgent/)
  assert.match(html, /Private note/)
  assert.match(html, /Reply to sender/)
  assert.match(html, /Sender added a comment/)
  assert.match(html, /Offline/)
  assert.match(html, /UTC/)
  assert.doesNotMatch(html, /ignored/)
})
