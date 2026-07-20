import express from 'express'
import Parser from 'rss-parser'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { isInCurrentOrPreviousMonth, scoreIntel } from './scoring.js'

const app = express()
const parser = new Parser({ timeout: 12_000, headers: { 'User-Agent': 'FinIntel-Asia/0.1 analyst-feed-reader' } })
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const INTEL_FILE = path.join(ROOT, 'data', 'intelligence.json')
const FEEDS_FILE = path.join(ROOT, 'data', 'feeds.json')
const PORT = process.env.PORT || 4174

app.use(express.json({ limit: '1mb' }))

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'))
}

async function writeJson(file, value) {
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`)
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'finintel-asia' }))

app.get('/api/intelligence', async (req, res, next) => {
  try {
    const now = req.query.asOf ? new Date(String(req.query.asOf)) : new Date()
    const items = (await readJson(INTEL_FILE))
      .filter((item) => req.query.window === 'all' || isInCurrentOrPreviousMonth(item.publishedAt, now))
      .map((item) => scoreIntel(item, now))
      .sort((a, b) => b.relevanceScore - a.relevanceScore || new Date(b.publishedAt) - new Date(a.publishedAt))
    res.json({ items, asOf: now.toISOString(), count: items.length })
  } catch (error) { next(error) }
})

app.patch('/api/intelligence/:id', async (req, res, next) => {
  try {
    const items = await readJson(INTEL_FILE)
    const index = items.findIndex((item) => item.id === req.params.id)
    if (index === -1) return res.status(404).json({ error: 'Intelligence record not found' })
    const allowed = ['status', 'analystNote', 'confidence']
    const patch = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)))
    items[index] = { ...items[index], ...patch }
    await writeJson(INTEL_FILE, items)
    res.json(scoreIntel(items[index]))
  } catch (error) { next(error) }
})

app.get('/api/feeds', async (_req, res, next) => {
  try { res.json({ feeds: await readJson(FEEDS_FILE) }) } catch (error) { next(error) }
})

app.post('/api/ingest', async (_req, res) => {
  const feeds = (await readJson(FEEDS_FILE)).filter((feed) => feed.enabled)
  const existing = await readJson(INTEL_FILE)
  const seen = new Set(existing.map((item) => item.url))
  const results = []
  const additions = []

  for (const feed of feeds) {
    try {
      const parsed = await parser.parseURL(feed.url)
      let added = 0
      for (const entry of parsed.items ?? []) {
        const publishedAt = entry.isoDate || entry.pubDate
        const url = entry.link
        if (!url || !publishedAt || seen.has(url) || !isInCurrentOrPreviousMonth(publishedAt)) continue
        const summary = String(entry.contentSnippet || entry.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600)
        const candidate = scoreIntel({
          id: `feed-${Buffer.from(url).toString('base64url').slice(0, 18)}`,
          title: entry.title || 'Untitled intelligence item', summary, publishedAt,
          source: feed.name, sourceTier: feed.tier, url, countries: [], sectors: [], actors: [], malware: [],
          tags: entry.categories || [], confidence: 'Low', status: 'Needs review',
          analystNote: 'Machine-ingested item. Validate targeting, attribution, and IOCs before reporting.',
          iocs: { domains: 0, ips: 0, hashes: 0 },
        })
        if (candidate.relevanceScore >= 35) {
          const { scoreBreakdown, matchedTerms, relevanceScore, ...record } = candidate
          additions.push(record)
          seen.add(url)
          added += 1
        }
      }
      results.push({ feed: feed.name, status: 'ok', added })
    } catch (error) {
      results.push({ feed: feed.name, status: 'error', message: error.message })
    }
  }

  if (additions.length) await writeJson(INTEL_FILE, [...additions, ...existing])
  res.json({ added: additions.length, results })
})

app.use(express.static(path.join(ROOT, 'dist')))
app.get('/*splat', (_req, res) => res.sendFile(path.join(ROOT, 'dist', 'index.html')))

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ error: error.message || 'Unexpected server error' })
})

app.listen(PORT, () => console.log(`FinIntel Asia API listening on http://localhost:${PORT}`))
