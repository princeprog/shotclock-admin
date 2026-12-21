import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { ErrorDetails, Health } from '../components/system-status'

test('health explains an unavailable database and an unknown migration', () => {
  const html = render(
    <Health
      data={{
        checkedAt: '2026-12-20T10:00:00Z',
        database: { ok: false, latencyMs: null },
        latestMigration: null,
        startedAt: '2026-12-20T08:00:00Z',
        uptimeSeconds: 7260,
        release: null,
        openErrors: null,
      }}
    />,
  )
  assert.match(html, /Unavailable/)
  assert.match(html, /SELECT on kysely_migration/)
  assert.match(html, /Not set/)
  assert.match(html, /2 h 1 min/)
  assert.match(html, /UTC/)
})

test('error details show where, how often and the stack without request data', () => {
  const html = render(
    <ErrorDetails
      group={{
        id: '1',
        reference: 'ERR-0A1B2C3D',
        source: 'api',
        name: 'TypeError',
        message: 'Cannot read properties of undefined',
        route: 'POST /league/games/:id/live/events',
        status: 500,
        stack: 'TypeError: Cannot read properties of undefined\n    at live.service.js:10:5',
        count: 1234,
        first_seen_at: '2026-12-20T08:00:00Z',
        last_seen_at: '2026-12-20T09:00:00Z',
        resolved_at: null,
        resolved_by: null,
      }}
    />,
  )
  assert.match(html, /API · POST \/league\/games\/:id\/live\/events · HTTP 500/)
  assert.match(html, /1,234/)
  assert.match(html, /Stack trace/)
  assert.match(html, /Open/)
})
