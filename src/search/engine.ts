/**
 * BM25 Search Engine
 *
 * BM25 formula:
 * score(D, Q) = sum over terms t in Q of:
 *   IDF(t) * (tf(t,D) * (k1 + 1)) / (tf(t,D) + k1 * (1 - b + b * |D| / avgdl))
 *
 * Where:
 *   IDF(t) = ln((N - df(t) + 0.5) / (df(t) + 0.5) + 1)
 *   k1 = 1.2 (term frequency saturation)
 *   b = 0.75 (length normalization)
 */

import {
  getDocumentFrequency,
  getPageById,
  getPageCount,
  getTermPages,
  getTotalWordCount,
} from '../db/queries'

const K1 = 1.2
const B = 0.75

export interface SearchResultItem {
  id: number
  url: string
  title: string
  description: string
  snippet: string
  score: number
  crawledAt: string
}

export interface SearchOptions {
  limit?: number
  offset?: number
}

export interface SearchResponse {
  results: SearchResultItem[]
  total: number
  query: string
  took: number
}

// Query types
type QueryNode =
  | { type: 'term'; value: string }
  | { type: 'phrase'; terms: string[] }
  | { type: 'and'; nodes: QueryNode[] }
  | { type: 'or'; nodes: QueryNode[] }
  | { type: 'not'; node: QueryNode }

/**
 * Parse a search query string into an AST.
 * Supports: AND, OR, NOT operators and "phrase search"
 */
export function parseQuery(raw: string): QueryNode {
  const tokens = tokenizeQuery(raw)
  return parseOr(tokens, { pos: 0 })
}

function tokenizeQuery(raw: string): string[] {
  const tokens: string[] = []
  const re = /"([^"]+)"|(\bAND\b|\bOR\b|\bNOT\b)|(\S+)/g
  let match: RegExpExecArray | null

  while ((match = re.exec(raw)) !== null) {
    if (match[1]) {
      tokens.push(`"${match[1]}"`)
    } else if (match[2]) {
      tokens.push(match[2])
    } else if (match[3]) {
      tokens.push(match[3])
    }
  }

  return tokens
}

function parseOr(tokens: string[], state: { pos: number }): QueryNode {
  const nodes: QueryNode[] = [parseAnd(tokens, state)]

  while (state.pos < tokens.length && tokens[state.pos] === 'OR') {
    state.pos++
    nodes.push(parseAnd(tokens, state))
  }

  return nodes.length === 1 ? nodes[0] : { type: 'or', nodes }
}

function parseAnd(tokens: string[], state: { pos: number }): QueryNode {
  const nodes: QueryNode[] = [parsePrimary(tokens, state)]

  while (
    state.pos < tokens.length &&
    tokens[state.pos] !== 'OR' &&
    (tokens[state.pos] === 'AND' || (tokens[state.pos] !== 'OR' && !tokens[state.pos].startsWith('NOT')))
  ) {
    if (tokens[state.pos] === 'AND') state.pos++
    if (state.pos >= tokens.length || tokens[state.pos] === 'OR') break
    nodes.push(parsePrimary(tokens, state))
  }

  return nodes.length === 1 ? nodes[0] : { type: 'and', nodes }
}

function parsePrimary(tokens: string[], state: { pos: number }): QueryNode {
  const token = tokens[state.pos]

  if (token === 'NOT') {
    state.pos++
    const node = parsePrimary(tokens, state)
    return { type: 'not', node }
  }

  state.pos++

  if (token.startsWith('"') && token.endsWith('"')) {
    const phrase = token.slice(1, -1)
    return { type: 'phrase', terms: normalizeText(phrase) }
  }

  return { type: 'term', value: normalizeTerm(token) }
}

export function extractTerms(node: QueryNode): string[] {
  switch (node.type) {
    case 'term':
      return [node.value]
    case 'phrase':
      return node.terms
    case 'and':
    case 'or':
      return node.nodes.flatMap(extractTerms)
    case 'not':
      return []
  }
}

/**
 * Main BM25 search function
 */
export function search(queryStr: string, options: SearchOptions = {}): SearchResponse {
  const start = Date.now()
  const { limit = 10, offset = 0 } = options

  if (!queryStr.trim()) {
    return { results: [], total: 0, query: queryStr, took: 0 }
  }

  const queryNode = parseQuery(queryStr)
  const searchTerms = extractTerms(queryNode)

  if (searchTerms.length === 0) {
    return { results: [], total: 0, query: queryStr, took: 0 }
  }

  // BM25 scoring
  const N = getPageCount()
  if (N === 0) {
    return { results: [], total: 0, query: queryStr, took: 0 }
  }

  const totalWords = getTotalWordCount()
  const avgdl = N > 0 ? totalWords / N : 100

  // Collect scores for all candidate documents
  const scores = new Map<number, number>()

  for (const term of searchTerms) {
    const df = getDocumentFrequency(term)
    if (df === 0) continue

    // IDF with smoothing
    const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1)

    const termPages = getTermPages(term)

    for (const { page_id, tf } of termPages) {
      const page = getPageById(page_id)
      if (!page) continue

      const dl = page.word_count || 1

      // BM25 term score
      const numerator = tf * (K1 + 1)
      const denominator = tf + K1 * (1 - B + B * (dl / avgdl))
      const termScore = idf * (numerator / denominator)

      scores.set(page_id, (scores.get(page_id) ?? 0) + termScore)
    }
  }

  // Sort by score
  const sorted = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])

  const total = sorted.length
  const pageSlice = sorted.slice(offset, offset + limit)

  const results: SearchResultItem[] = []

  for (const [pageId, score] of pageSlice) {
    const page = getPageById(pageId)
    if (!page) continue

    const snippet = extractSnippet(page.body_text ?? '', searchTerms)

    results.push({
      id: pageId,
      url: page.url,
      title: page.title ?? page.url,
      description: page.description ?? '',
      snippet,
      score: Math.round(score * 1000) / 1000,
      crawledAt: page.crawled_at ?? '',
    })
  }

  return {
    results,
    total,
    query: queryStr,
    took: Date.now() - start,
  }
}

/**
 * Extract a relevant text snippet with highlighted terms
 */
export function extractSnippet(text: string, terms: string[], maxLength = 200): string {
  if (!text) return ''

  const lowerText = text.toLowerCase()

  // Find the best window containing the most terms
  let bestStart = 0
  let bestScore = 0

  for (let i = 0; i < lowerText.length - maxLength; i += 50) {
    const window = lowerText.slice(i, i + maxLength)
    let score = 0
    for (const term of terms) {
      if (window.includes(term)) score++
    }
    if (score > bestScore) {
      bestScore = score
      bestStart = i
    }
  }

  let snippet = text.slice(bestStart, bestStart + maxLength)
  if (bestStart > 0) snippet = '...' + snippet
  if (bestStart + maxLength < text.length) snippet = snippet + '...'

  return snippet
}

function normalizeTerm(term: string): string {
  return term.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function normalizeText(text: string): string[] {
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
}
