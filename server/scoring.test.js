import test from 'node:test'
import assert from 'node:assert/strict'
import { isInCurrentOrPreviousMonth, scoreIntel } from './scoring.js'

test('Asia financial malware receives a high score', () => {
  const result = scoreIntel({
    title: 'Android banking malware targets Thailand and Indonesia',
    summary: 'A trojan steals payment credentials from financial apps in Southeast Asia.',
    publishedAt: '2026-07-15T00:00:00Z',
    countries: ['Thailand', 'Indonesia'],
    sectors: ['Financial Services'], malware: ['DemoRat'], tags: [],
  }, new Date('2026-07-20T00:00:00Z'))
  assert.ok(result.relevanceScore >= 80)
})

test('unrelated regional report ranks below a financial campaign', () => {
  const result = scoreIntel({
    title: 'Government policy update in Japan', summary: 'No security incident.',
    publishedAt: '2026-07-15T00:00:00Z', countries: ['Japan'], sectors: [], tags: [],
  }, new Date('2026-07-20T00:00:00Z'))
  assert.ok(result.relevanceScore < 50)
})

test('date window covers current and prior calendar month', () => {
  const now = new Date('2026-07-20T00:00:00Z')
  assert.equal(isInCurrentOrPreviousMonth('2026-06-01T00:00:00Z', now), true)
  assert.equal(isInCurrentOrPreviousMonth('2026-05-31T23:59:59Z', now), false)
})
