/**
 * BFS Web Crawler
 *
 * Features:
 * - BFS queue with depth limiting
 * - robots.txt compliance
 * - Rate limiting per domain (p-limit)
 * - URL deduplication via SQLite
 * - Extracts and indexes pages
 */

import robotsParser from 'robots-parser'
import { parseHtml } from '../parser/html'
import { upsertPage, enqueueUrl, dequeueUrls, markQueueItemDone, isUrlQueued, getPageByUrl } from '../db/queries'
import { indexPage } from '../search/indexer'

const USER_AGENT = 'CrawlX/1.0 (+https://github.com/IsaacOdeimor/crawlx)'
const DEFAULT_DELAY_MS = 500
const FETCH_TIMEOUT_MS = 10000

export interface CrawlerConfig {
  seedUrl: string
  maxDepth?: number
  concurrency?: number
  delayMs?: number
  maxPages?: number
}

export interface CrawlerStats {
  pagesCrawled: number
  pagesQueued: number
  errors: number
  running: boolean
}

// Global state for the crawler
let crawlerRunning = false
let crawlerStats: CrawlerStats = {
  pagesCrawled: 0,
  pagesQueued: 0,
  errors: 0,
  running: false,
}

// robots.txt cache
const robotsCache = new Map<string, ReturnType<typeof robotsParser>>()

export function getCrawlerStats(): CrawlerStats {
  return { ...crawlerStats }
}

export function stopCrawler(): void {
  crawlerRunning = false
  crawlerStats.running = false
}

async function fetchRobotsTxt(hostname: string, protocol: string): Promise<ReturnType<typeof robotsParser>> {
  const cacheKey = hostname
  if (robotsCache.has(cacheKey)) {
    return robotsCache.get(cacheKey)!
  }

  try {
    const robotsUrl = `${protocol}//${hostname}/robots.txt`
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 5000)

    const res = await fetch(robotsUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    })
    clearTimeout(timeoutId)

    const text = await res.text()
    const robots = robotsParser(robotsUrl, text)
    robotsCache.set(cacheKey, robots)
    return robots
  } catch {
    // If we can't fetch robots.txt, assume everything is allowed
    const robots = robotsParser(`http://${hostname}/robots.txt`, '')
    robotsCache.set(cacheKey, robots)
    return robots
  }
}

async function fetchPage(url: string): Promise<string | null> {
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
    })

    clearTimeout(timeoutId)

    const contentType = res.headers.get('content-type') ?? ''
    if (!contentType.includes('text/html')) {
      return null
    }

    if (!res.ok) {
      return null
    }

    return await res.text()
  } catch {
    return null
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function startCrawler(config: CrawlerConfig): Promise<void> {
  if (crawlerRunning) {
    console.log('Crawler already running')
    return
  }

  const {
    seedUrl,
    maxDepth = 3,
    concurrency = 3,
    delayMs = DEFAULT_DELAY_MS,
    maxPages = 500,
  } = config

  crawlerRunning = true
  crawlerStats = {
    pagesCrawled: 0,
    pagesQueued: 1,
    errors: 0,
    running: true,
  }

  // Seed the queue
  enqueueUrl(seedUrl, 0, 1.0)

  console.log(`[CrawlX] Starting crawl from: ${seedUrl}`)

  // Domain-level rate limiting
  const domainLastFetch = new Map<string, number>()

  while (crawlerRunning && crawlerStats.pagesCrawled < maxPages) {
    const batch = dequeueUrls(concurrency)

    if (batch.length === 0) {
      console.log('[CrawlX] Queue empty, crawl complete')
      break
    }

    await Promise.all(
      batch.map(async ({ id, url, depth }) => {
        if (!crawlerRunning) return

        try {
          const parsed = new URL(url)
          const domain = parsed.hostname

          // Rate limiting per domain
          const lastFetch = domainLastFetch.get(domain) ?? 0
          const now = Date.now()
          const wait = Math.max(0, lastFetch + delayMs - now)
          if (wait > 0) await sleep(wait)
          domainLastFetch.set(domain, Date.now())

          // Check robots.txt
          const robots = await fetchRobotsTxt(domain, parsed.protocol)
          if (!robots.isAllowed(url, USER_AGENT)) {
            console.log(`[CrawlX] Blocked by robots.txt: ${url}`)
            markQueueItemDone(id)
            return
          }

          // Fetch the page
          const html = await fetchPage(url)
          if (!html) {
            markQueueItemDone(id)
            crawlerStats.errors++
            return
          }

          // Parse
          const page = parseHtml(html, url, depth)

          // Store in DB
          const pageId = upsertPage(page)

          // Build inverted index
          indexPage(pageId, page.title, page.description, page.bodyText)

          crawlerStats.pagesCrawled++
          console.log(`[CrawlX] Crawled (${crawlerStats.pagesCrawled}): ${url}`)

          // Enqueue discovered links if depth allows
          if (depth < maxDepth) {
            for (const link of page.links) {
              if (!isUrlQueued(link) && !getPageByUrl(link)) {
                // Priority: same-directory pages get higher priority
                const priority = link.startsWith(seedUrl) ? 1.5 : 1.0
                enqueueUrl(link, depth + 1, priority)
                crawlerStats.pagesQueued++
              }
            }
          }

          markQueueItemDone(id)
        } catch (err) {
          console.error(`[CrawlX] Error crawling ${url}:`, err)
          markQueueItemDone(id)
          crawlerStats.errors++
        }
      })
    )
  }

  crawlerRunning = false
  crawlerStats.running = false
  console.log(`[CrawlX] Crawl complete. Crawled ${crawlerStats.pagesCrawled} pages.`)
}
