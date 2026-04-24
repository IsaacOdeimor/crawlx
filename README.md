# CrawlX

A web crawler and small search engine built from scratch.

CrawlX crawls pages, stores them locally, builds an inverted index, and ranks search results with BM25. It also has a Next.js UI for starting crawls, tracking progress, and searching indexed pages.

## Why I built it

I wanted to understand how search actually works beyond just calling an API. So I built the basic pieces myself: crawling, parsing, indexing, query handling, ranking, and a UI around it.

The goal was not to build Google. The goal was to learn the moving parts behind search and ship a usable version of it.

## What it does

- Crawls websites with breadth-first traversal
- Supports configurable depth, concurrency, and rate limiting
- Respects `robots.txt`
- Parses pages with Cheerio
- Builds a SQLite-backed inverted index
- Ranks results using BM25
- Supports simple query operators like `AND`, `OR`, `NOT`, and phrase search
- Shows highlighted snippets in the search UI
- Tracks crawl progress in a dashboard

## Tech stack

- Next.js 14
- TypeScript
- Tailwind CSS + HeroUI
- SQLite via `better-sqlite3`
- Cheerio
- robots-parser
- Vitest

## Run locally

```bash
git clone https://github.com/IsaacOdeimor/crawlx.git
cd crawlx
npm install
npm run dev
```

Open:

- `http://localhost:3000` for search
- `http://localhost:3000/dashboard` for the crawler dashboard

## Screenshots

| Search | Dashboard |
| --- | --- |
| ![Search page](docs/search.png) | ![Crawler dashboard](docs/dashboard.png) |

## Project structure

```txt
crawlx/
├── src/
│   ├── crawler/       # BFS crawler + robots.txt support
│   ├── parser/        # HTML parsing
│   ├── search/        # BM25 engine + query parsing
│   └── db/            # SQLite schema and queries
├── app/
│   ├── page.tsx       # search UI
│   ├── dashboard/     # crawler dashboard
│   └── api/           # API routes
└── tests/             # unit tests
```

## BM25

The ranking logic uses BM25 with term-frequency saturation and document-length normalization. The main search logic lives in `src/search/engine.ts`, and the indexer lives in `src/search/indexer.ts`.

## API routes

| Route | Purpose |
| --- | --- |
| `/api/search?q=<query>` | search indexed pages |
| `/api/crawl/start` | start a crawl |
| `/api/crawl/status` | get crawl status |
| `/api/crawl/stop` | stop crawler |
| `/api/pages` | list crawled pages and stats |

## Tests

```bash
npm test
```

## Notes

This project is mainly about systems thinking: crawl control, indexing, ranking, persistence, and making the whole thing usable from a frontend.
