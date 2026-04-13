import { NextRequest, NextResponse } from 'next/server'
import { search } from '../../../src/search/engine'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const q = searchParams.get('q') ?? ''
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '10', 10), 50)
  const offset = Math.max(parseInt(searchParams.get('offset') ?? '0', 10), 0)

  if (!q.trim()) {
    return NextResponse.json({ results: [], total: 0, query: '', took: 0 })
  }

  try {
    const results = search(q, { limit, offset })
    return NextResponse.json(results)
  } catch (error) {
    console.error('Search error:', error)
    return NextResponse.json(
      { error: 'Search failed', results: [], total: 0, query: q, took: 0 },
      { status: 500 }
    )
  }
}
