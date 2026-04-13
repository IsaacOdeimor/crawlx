/**
 * Inverted Index Builder
 * Tokenizes page content and builds TF scores for BM25
 */

import { upsertTermFrequency } from '../db/queries'

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'up', 'about', 'into', 'through', 'during',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might',
  'shall', 'can', 'it', 'its', 'this', 'that', 'these', 'those', 'i', 'you',
  'he', 'she', 'we', 'they', 'what', 'which', 'who', 'when', 'where', 'why',
  'how', 'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other',
  'some', 'such', 'no', 'not', 'only', 'same', 'so', 'than', 'too', 'very',
])

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t))
}

export function buildTermFrequency(tokens: string[]): Map<string, { tf: number; positions: number[] }> {
  const counts = new Map<string, { count: number; positions: number[] }>()

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (!counts.has(token)) {
      counts.set(token, { count: 0, positions: [] })
    }
    const entry = counts.get(token)!
    entry.count++
    entry.positions.push(i)
  }

  const result = new Map<string, { tf: number; positions: number[] }>()
  const totalTokens = tokens.length || 1

  for (const [term, { count, positions }] of counts) {
    result.set(term, {
      tf: count / totalTokens,
      positions: positions.slice(0, 100), // limit positions stored
    })
  }

  return result
}

export function indexPage(
  pageId: number,
  title: string,
  description: string,
  bodyText: string
): void {
  // Weight title and description higher by repeating them
  const weightedText = [
    title.repeat(5),
    description.repeat(3),
    bodyText,
  ].join(' ')

  const tokens = tokenize(weightedText)
  const tfMap = buildTermFrequency(tokens)

  for (const [term, { tf, positions }] of tfMap) {
    upsertTermFrequency(term, pageId, tf, positions)
  }
}
