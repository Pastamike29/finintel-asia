const ASIA_TERMS = [
  'asia', 'apac', 'asean', 'southeast asia', 'east asia', 'central asia',
  'thailand', 'thai', 'singapore', 'malaysia', 'indonesia', 'vietnam',
  'philippines', 'japan', 'korea', 'china', 'hong kong', 'taiwan', 'india',
  'pakistan', 'bangladesh', 'cambodia', 'laos', 'myanmar', 'uzbekistan',
]

const FINANCE_TERMS = [
  'bank', 'banking', 'financial', 'fintech', 'payment', 'wallet', 'swift',
  'insurance', 'credit card', 'debit card', 'cryptocurrency', 'exchange',
  'atm', 'transaction', 'loan', 'broker', 'investment', 'coretax',
]

const THREAT_TERMS = [
  'malware', 'ransomware', 'trojan', 'rat', 'stealer', 'backdoor', 'apt',
  'threat actor', 'phishing', 'loader', 'botnet', 'campaign', 'infostealer',
]

export function scoreIntel(item, now = new Date()) {
  const text = `${item.title ?? ''} ${item.summary ?? ''} ${(item.tags ?? []).join(' ')}`.toLowerCase()
  const matches = (terms) => terms.filter((term) => text.includes(term))
  const asiaMatches = matches(ASIA_TERMS)
  const financeMatches = matches(FINANCE_TERMS)
  const threatMatches = matches(THREAT_TERMS)

  const published = new Date(item.publishedAt)
  const ageDays = Math.max(0, (now - published) / 86_400_000)
  const region = Math.min(35, asiaMatches.length * 10 + (item.countries?.length ? 10 : 0))
  const sector = Math.min(35, financeMatches.length * 9 + (item.sectors?.includes('Financial Services') ? 12 : 0))
  const threat = Math.min(15, threatMatches.length * 4 + (item.malware?.length || item.actors?.length ? 4 : 0))
  const recency = ageDays <= 7 ? 15 : ageDays <= 31 ? 12 : ageDays <= 62 ? 8 : 0
  const score = Math.min(100, region + sector + threat + recency)

  return {
    ...item,
    relevanceScore: score,
    scoreBreakdown: { region, sector, threat, recency },
    matchedTerms: { asia: asiaMatches, finance: financeMatches, threat: threatMatches },
  }
}

export function isInCurrentOrPreviousMonth(dateValue, now = new Date()) {
  const date = new Date(dateValue)
  const previousStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
  return date >= previousStart && date <= now
}
