# 🕷️ CrawlX

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)](https://nextjs.org/)
[![HeroUI](https://img.shields.io/badge/HeroUI-2.x-blueviolet)](https://heroui.com/)
[![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-green?logo=sqlite)](https://github.com/WiseLibs/better-sqlite3)
[![License](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)

> A full-featured web crawler and mini search engine with **BM25 ranking**, inverted index, and a beautiful Next.js search UI.

## ✨ Features

- **🕸️ BFS Web Crawler** — Breadth-first crawl with configurable depth, concurrency, and rate limiting
- **🤖 robots.txt compliance** — Respects crawl rules via `robots-parser`
- **🔍 BM25 Search Engine** — Industry-standard ranking with TF-IDF weighting
- **📑 Inverted Index** — Persistent SQLite-backed index for fast lookups
- **🔤 Query Language** — `AND`, `OR`, `NOT` operators and `"phrase search"`
- **💡 Term Highlighting** — Search snippets with highlighted matching terms
- **📊 Dashboard** — Real-time crawl progress, stats, and paginated page table
- **🎨 HeroUI Components** — Beautiful, accessible UI throughout

## 📸 Screenshots

| Search Page | Dashboard |
|-------------|-----------|
| ![Search](docs/search.png) | ![Dashboard](docs/dashboard.png) |

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript 5 (strict) |
| UI | HeroUI v2 + Tailwind CSS |
| Database | SQLite via better-sqlite3 |
| HTML Parsing | Cheerio |
| Search | BM25 (custom implementation) |
| Testing | Vitest |
| Linting | ESLint + Prettier |

## 🚀 Quick Start

```bash
# Clone
git clone https://github.com/IsaacOdeimor/crawlx.git
cd crawlx

# Install
npm install

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for search, [http://localhost:3000/dashboard](http://localhost:3000/dashboard) for the crawler dashboard.

## 📖 Usage

### Start a Crawl

1. Go to [http://localhost:3000/dashboard](http://localhost:3000/dashboard)
2. Click **🚀 Start Crawl**
3. Enter a seed URL (e.g., `https://example.com`)
4. Set max depth (1–5, default 2)
5. Watch the real-time progress bar

### Search

1. Go to [http://localhost:3000](http://localhost:3000)
2. Type a query using any operators:
   - `typescript` — simple term search
   - `typescript AND nodejs` — both terms must appear
   - `"web development"` — exact phrase
   - `javascript OR typescript` — either term
   - `python NOT django` — exclude term

## 🏗️ Architecture

```
crawlx/
├── src/
│   ├── crawler/         # BFS crawler with robots.txt support
│   ├── parser/          # HTML parsing with Cheerio
│   ├── search/
│   │   ├── engine.ts    # BM25 ranking + query parser
│   │   └── indexer.ts   # TF computation + inverted index builder
│   └── db/
│       ├── schema.ts    # SQLite schema + connection
│       └── queries.ts   # Typed query functions
├── app/                 # Next.js App Router
│   ├── page.tsx         # Search UI
│   ├── dashboard/       # Crawler dashboard
│   └── api/             # REST API routes
└── tests/               # Vitest unit tests
```

### BM25 Formula

```
score(D, Q) = Σ IDF(t) × (tf(t,D) × (k1+1)) / (tf(t,D) + k1 × (1-b + b×|D|/avgdl))

IDF(t) = ln((N - df(t) + 0.5) / (df(t) + 0.5) + 1)
k1 = 1.2  (term frequency saturation)
b  = 0.75 (length normalization)
```

## 🧪 Tests

```bash
npm test           # Run tests once
npm run test:watch # Watch mode
```

## 📡 API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/search?q=<query>` | GET | Search indexed pages |
| `/api/crawl/start` | POST | Start a new crawl |
| `/api/crawl/status` | GET | Get crawler status |
| `/api/crawl/stop` | POST | Stop the crawler |
| `/api/pages` | GET | List crawled pages + stats |

## 📄 License

MIT © [Isaac Odeimor](https://github.com/IsaacOdeimor)
