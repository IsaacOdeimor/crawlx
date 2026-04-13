import { getDb, type PageRow } from './schema'

export interface ParsedPage {
  url: string
  title: string
  description: string
  h1: string
  h2s: string[]
  bodyText: string
  links: string[]
  crawledAt: string
  depth: number
}

export interface SearchResult {
  id: number
  url: string
  title: string
  description: string
  snippet: string
  score: number
  crawledAt: string
}

// ----- Page queries -----

export function upsertPage(page: ParsedPage): number {
  const db = getDb()
  const wordCount = page.bodyText.split(/\s+/).filter(Boolean).length

  const stmt = db.prepare(`
    INSERT INTO pages (url, title, description, h1, body_text, word_count, status, depth, crawled_at)
    VALUES (@url, @title, @description, @h1, @bodyText, @wordCount, 'crawled', @depth, @crawledAt)
    ON CONFLICT(url) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      h1 = excluded.h1,
      body_text = excluded.body_text,
      word_count = excluded.word_count,
      status = 'crawled',
      depth = excluded.depth,
      crawled_at = excluded.crawled_at
  `)

  const result = stmt.run({
    url: page.url,
    title: page.title,
    description: page.description,
    h1: page.h1,
    bodyText: page.bodyText,
    wordCount,
    depth: page.depth,
    crawledAt: page.crawledAt,
  })

  const pageId = result.lastInsertRowid as number

  // Insert headings
  const insertHeading = db.prepare(
    `INSERT OR IGNORE INTO headings (page_id, level, text) VALUES (?, ?, ?)`
  )
  for (const h2 of page.h2s) {
    insertHeading.run(pageId, 2, h2)
  }

  // Insert links
  const insertLink = db.prepare(
    `INSERT OR IGNORE INTO links (from_page_id, to_url) VALUES (?, ?)`
  )
  for (const link of page.links.slice(0, 100)) {
    insertLink.run(pageId, link)
  }

  return pageId
}

export function getPageByUrl(url: string): PageRow | undefined {
  const db = getDb()
  return db.prepare(`SELECT * FROM pages WHERE url = ?`).get(url) as PageRow | undefined
}

export function getAllPages(limit = 100, offset = 0): PageRow[] {
  const db = getDb()
  return db
    .prepare(`SELECT * FROM pages WHERE status = 'crawled' ORDER BY crawled_at DESC LIMIT ? OFFSET ?`)
    .all(limit, offset) as PageRow[]
}

export function getPageCount(): number {
  const db = getDb()
  const row = db.prepare(`SELECT COUNT(*) as count FROM pages WHERE status = 'crawled'`).get() as { count: number }
  return row.count
}

export function getTotalWordCount(): number {
  const db = getDb()
  const row = db.prepare(`SELECT SUM(word_count) as total FROM pages WHERE status = 'crawled'`).get() as { total: number | null }
  return row.total ?? 0
}

// ----- Queue queries -----

export function enqueueUrl(url: string, depth: number, priority = 1.0): void {
  const db = getDb()
  db.prepare(`
    INSERT OR IGNORE INTO crawl_queue (url, depth, priority, status)
    VALUES (?, ?, ?, 'pending')
  `).run(url, depth, priority)
}

export function dequeueUrls(limit = 10): Array<{ id: number; url: string; depth: number }> {
  const db = getDb()
  const rows = db.prepare(`
    SELECT id, url, depth FROM crawl_queue
    WHERE status = 'pending'
    ORDER BY priority DESC, id ASC
    LIMIT ?
  `).all(limit) as Array<{ id: number; url: string; depth: number }>

  if (rows.length > 0) {
    const ids = rows.map((r) => r.id)
    db.prepare(`UPDATE crawl_queue SET status = 'processing' WHERE id IN (${ids.join(',')})`).run()
  }

  return rows
}

export function markQueueItemDone(id: number): void {
  const db = getDb()
  db.prepare(`UPDATE crawl_queue SET status = 'done' WHERE id = ?`).run(id)
}

export function getQueueSize(): number {
  const db = getDb()
  const row = db.prepare(`SELECT COUNT(*) as count FROM crawl_queue WHERE status = 'pending'`).get() as { count: number }
  return row.count
}

export function isUrlQueued(url: string): boolean {
  const db = getDb()
  const row = db.prepare(`SELECT id FROM crawl_queue WHERE url = ?`).get(url) as { id: number } | undefined
  return !!row
}

// ----- Inverted Index queries -----

export function upsertTermFrequency(term: string, pageId: number, tf: number, positions: number[]): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO inverted_index (term, page_id, tf, positions)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(term, page_id) DO UPDATE SET tf = excluded.tf, positions = excluded.positions
  `).run(term, pageId, tf, JSON.stringify(positions))
}

export function getTermPages(term: string): Array<{ page_id: number; tf: number }> {
  const db = getDb()
  return db.prepare(`SELECT page_id, tf FROM inverted_index WHERE term = ?`).all(term) as Array<{ page_id: number; tf: number }>
}

export function getDocumentFrequency(term: string): number {
  const db = getDb()
  const row = db.prepare(`SELECT COUNT(*) as count FROM inverted_index WHERE term = ?`).get(term) as { count: number }
  return row.count
}

export function getIndexSize(): number {
  const db = getDb()
  const row = db.prepare(`SELECT COUNT(DISTINCT term) as count FROM inverted_index`).get() as { count: number }
  return row.count
}

export function getPageById(id: number): PageRow | undefined {
  const db = getDb()
  return db.prepare(`SELECT * FROM pages WHERE id = ?`).get(id) as PageRow | undefined
}

export function clearQueue(): void {
  const db = getDb()
  db.prepare(`DELETE FROM crawl_queue`).run()
}
