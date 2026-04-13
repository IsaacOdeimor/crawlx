import { NextRequest, NextResponse } from 'next/server'
import { getAllPages, getPageCount, getTotalWordCount, getIndexSize, getQueueSize } from '../../../src/db/queries'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '50', 10), 200)
  const offset = Math.max(parseInt(searchParams.get('offset') ?? '0', 10), 0)

  try {
    const pages = getAllPages(limit, offset)
    const stats = {
      totalPages: getPageCount(),
      totalWords: getTotalWordCount(),
      indexSize: getIndexSize(),
      queueSize: getQueueSize(),
    }

    return NextResponse.json({ pages, stats })
  } catch (error) {
    console.error('Pages API error:', error)
    return NextResponse.json({ error: 'Failed to fetch pages' }, { status: 500 })
  }
}
