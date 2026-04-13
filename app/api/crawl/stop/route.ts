import { NextResponse } from 'next/server'
import { stopCrawler } from '../../../../src/crawler/index'

export const dynamic = 'force-dynamic'

export async function POST() {
  stopCrawler()
  return NextResponse.json({ message: 'Crawler stopped' })
}
