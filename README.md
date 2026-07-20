# FinIntel Asia

FinIntel Asia is a focused CTI platform for collecting and triaging threat-actor and malware reporting relevant to financial services in Asia. The MVP covers the current and previous calendar month and keeps machine collection separate from analyst validation.

## Included in the MVP

- Responsive intelligence dashboard and analyst detail drawer
- Asia + financial-services relevance scoring with an explainable score breakdown
- Search and evidence filters
- Actor, malware, geography, sector, IOC, confidence, and source-tier entities
- RSS candidate collection with URL deduplication
- Human review statuses and editable analyst assessments
- Monthly brief preview and print layout
- Seed intelligence sourced from recent public research
- Unit tests for relevance scoring and calendar-window handling

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The API runs on `http://localhost:4174`.

Production build:

```bash
npm test
npm run build
npm start
```

## Architecture

```mermaid
flowchart TD
    A[Public RSS sources] --> B[Collection worker]
    B --> C[Date and URL deduplication]
    C --> D[Relevance scoring]
    D --> E[Analyst review queue]
    E --> F[Validated intelligence]
    F --> G[Dashboard and monthly brief]
```

The MVP stores records in `data/intelligence.json`. The API boundary is intentionally small, so the JSON store can later be replaced by PostgreSQL or Supabase without rewriting the React dashboard.

## Relevance model

The score is out of 100:

- Asia evidence: 35
- Financial-sector evidence: 35
- Threat/malware evidence: 15
- Recency: 15

Machine-ingested records start as low-confidence and `Needs review`. Analysts should validate victim geography, sector targeting, actor attribution, source quality, and IOC provenance before reporting to stakeholders.

## Recommended production upgrades

1. PostgreSQL with row-level history and audit events
2. Scheduled workers for RSS, vendor APIs, CERT advisories, and approved social sources
3. IOC normalization to STIX 2.1 and TAXII export
4. Authentication, role-based access, and approval workflow
5. LLM extraction behind schema validation, citations, and analyst confirmation
6. Slack/Teams/email notifications only after deduplication and threshold checks
7. Object storage for PDFs, screenshots, and malware-analysis evidence

## Data caution

The included public records are an analyst seed set, not a claim that every referenced organization was compromised. Items marked `Context` or `Needs review` deliberately distinguish regional relevance from confirmed financial-sector targeting.
