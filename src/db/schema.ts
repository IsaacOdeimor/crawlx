import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

const DB_DIR = path.join(process.cwd(), 'data')
const DB_PATH = path.join(DB_DIR, 'crawlx.db')

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (db) return db

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true })
  }

  db = new Database(DB_PATH)
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')

  initSchema(db)
  return db
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT UNIQUE NOT NULL,
      title TEXT,
      description TEXT,
      h1 TEXT,
      body_text TEXT,
      word_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'pending',
      depth INTEGER DEFAULT 0,
      crawled_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_pages_url ON pages(url);
    CREATE INDEX IF NOT EXISTS idx_pages_status ON pages(status);

    CREATE TABLE IF NOT EXISTS headings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page_id INTEGER NOT NULL,
      level INTEGER NOT NULL,
      text TEXT NOT NULL,
      FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_page_id INTEGER NOT NULL,
      to_url TEXT NOT NULL,
      FOREIGN KEY (from_page_id) REFERENCES pages(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS inverted_index (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      term TEXT NOT NULL,
      page_id INTEGER NOT NULL,
      tf REAL NOT NULL,
      positions TEXT,
      UNIQUE(term, page_id),
      FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_inverted_term ON inverted_index(term);

    CREATE TABLE IF NOT EXISTS crawl_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seed_url TEXT NOT NULL,
      status TEXT DEFAULT 'running',
      pages_crawled INTEGER DEFAULT 0,
      pages_queued INTEGER DEFAULT 0,
      max_depth INTEGER DEFAULT 3,
      started_at TEXT DEFAULT (datetime('now')),
      finished_at TEXT
    );

    CREATE TABLE IF NOT EXISTS crawl_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT UNIQUE NOT NULL,
      depth INTEGER DEFAULT 0,
      priority REAL DEFAULT 1.0,
      added_at TEXT DEFAULT (datetime('now')),
      status TEXT DEFAULT 'pending'
    );

    CREATE INDEX IF NOT EXISTS idx_queue_status ON crawl_queue(status);
  `)
}

export type PageRow = {
  id: number
  url: string
  title: string | null
  description: string | null
  h1: string | null
  body_text: string | null
  word_count: number
  status: string
  depth: number
  crawled_at: string | null
  created_at: string
}

export type QueueRow = {
  id: number
  url: string
  depth: number
  priority: number
  status: string
}
