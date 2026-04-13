import { NextRequest, NextResponse } from 'next/server'
import { startCrawler, getCrawlerStats } from '../../../../src/crawler/index'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { seedUrl, maxDepth = 2, concurrency = 3, delayMs = 500 } = body

    if (!seedUrl) {
      return NextResponse.json({ error: 'seedUrl is required' }, { status: 400 })
    }

    // Validate URL
    try {
      new URL(seedUrl)
    } catch {
      return NextResponse.json({ error: 'Invalid seedUrl' }, { status: 400 })
    }

    const stats = getCrawlerStats()
    if (stats.running) {
      return NextResponse.json({ error: 'Crawler is already running' }, { status: 409 })
    }

    // Start crawler in background (don't await)
    startCrawler({ seedUrl, maxDepth, concurrency, delayMs, maxPages: 200 }).catch((err) => {
      console.error('Crawler error:', err)
    })

    return NextResponse.json({ message: 'Crawl started', seedUrl, maxDepth })
  } catch (error) {
    console.error('Start crawl error:', error)
    return NextResponse.json({ error: 'Failed to start crawl' }, { status: 500 })
  }
}
