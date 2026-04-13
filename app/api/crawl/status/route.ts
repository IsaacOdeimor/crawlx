import { NextResponse } from 'next/server'
import { getCrawlerStats } from '../../../../src/crawler/index'

export const dynamic = 'force-dynamic'

export async function GET() {
  const stats = getCrawlerStats()
  return NextResponse.json(stats)
}
