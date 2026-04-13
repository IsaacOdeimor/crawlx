'use client'

import { useState, useCallback } from 'react'
import {
  Navbar,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  Input,
  Button,
  Card,
  CardBody,
  CardHeader,
  Pagination,
  Chip,
  Link,
  Spinner,
} from '@heroui/react'

interface SearchResult {
  id: number
  url: string
  title: string
  description: string
  snippet: string
  score: number
  crawledAt: string
}

interface SearchResponse {
  results: SearchResult[]
  total: number
  query: string
  took: number
}

const RESULTS_PER_PAGE = 10

function highlightTerms(text: string, query: string): string {
  if (!query || !text) return text
  const terms = query
    .replace(/["()+]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !['AND', 'OR', 'NOT'].includes(t))

  let result = text
  for (const term of terms) {
    const re = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    result = result.replace(re, '<mark class="bg-warning-200 text-warning-800 rounded px-0.5">$1</mark>')
  }
  return result
}

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [error, setError] = useState<string | null>(null)

  const doSearch = useCallback(
    async (q: string, p = 1) => {
      if (!q.trim()) return
      setLoading(true)
      setError(null)

      try {
        const offset = (p - 1) * RESULTS_PER_PAGE
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(q)}&limit=${RESULTS_PER_PAGE}&offset=${offset}`
        )
        if (!res.ok) throw new Error('Search failed')
        const data: SearchResponse = await res.json()
        setResults(data)
        setPage(p)
      } catch (e) {
        setError('Search failed. Make sure you have crawled some pages first.')
      } finally {
        setLoading(false)
      }
    },
    []
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    doSearch(query, 1)
  }

  const handlePageChange = (p: number) => {
    doSearch(query, p)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const totalPages = results ? Math.ceil(results.total / RESULTS_PER_PAGE) : 0

  return (
    <div className="min-h-screen bg-background">
      {/* Navbar */}
      <Navbar isBordered className="bg-content1">
        <NavbarBrand>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🕷️</span>
            <p className="font-bold text-inherit text-xl">CrawlX</p>
          </div>
        </NavbarBrand>
        <NavbarContent justify="end">
          <NavbarItem>
            <Link href="/dashboard" color="foreground" className="font-medium">
              Dashboard
            </Link>
          </NavbarItem>
          <NavbarItem>
            <Link
              isExternal
              href="https://github.com/IsaacOdeimor/crawlx"
              color="foreground"
            >
              GitHub
            </Link>
          </NavbarItem>
        </NavbarContent>
      </Navbar>

      {/* Hero / Search */}
      <div className="flex flex-col items-center px-4 pt-20 pb-10">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold text-foreground mb-3">
            Search the Web
          </h1>
          <p className="text-default-500 text-lg">
            Powered by BM25 ranking algorithm • Built with TypeScript
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-2xl">
          <div className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search... e.g. "machine learning" OR typescript AND node'
              size="lg"
              variant="bordered"
              startContent={
                <span className="text-default-400 text-xl">🔍</span>
              }
              className="flex-1"
              classNames={{
                input: 'text-base',
                inputWrapper: 'bg-content1',
              }}
            />
            <Button
              type="submit"
              color="primary"
              size="lg"
              isLoading={loading}
              className="px-8 font-semibold"
            >
              Search
            </Button>
          </div>
        </form>

        {/* Query tips */}
        <div className="flex gap-2 mt-3 flex-wrap justify-center">
          {['AND', 'OR', 'NOT', '"phrase"'].map((op) => (
            <Chip key={op} size="sm" variant="flat" color="default">
              {op}
            </Chip>
          ))}
          <span className="text-default-400 text-sm self-center">operators supported</span>
        </div>
      </div>

      {/* Results */}
      <div className="max-w-3xl mx-auto px-4 pb-20">
        {error && (
          <Card className="mb-6 border-danger-200 bg-danger-50">
            <CardBody>
              <p className="text-danger">{error}</p>
            </CardBody>
          </Card>
        )}

        {loading && (
          <div className="flex justify-center py-20">
            <Spinner size="lg" label="Searching..." color="primary" />
          </div>
        )}

        {!loading && results && (
          <>
            {/* Stats bar */}
            <div className="flex items-center justify-between mb-4">
              <p className="text-default-500 text-sm">
                {results.total.toLocaleString()} results for{' '}
                <span className="text-foreground font-medium">"{results.query}"</span>
                {' '}({results.took}ms)
              </p>
            </div>

            {/* Result cards */}
            {results.results.length === 0 ? (
              <Card className="text-center py-16">
                <CardBody className="flex flex-col items-center gap-4">
                  <span className="text-6xl">🔭</span>
                  <div>
                    <p className="text-xl font-semibold text-foreground">No results found</p>
                    <p className="text-default-500 mt-1">
                      Try crawling some pages first from the{' '}
                      <Link href="/dashboard" size="sm">dashboard</Link>.
                    </p>
                  </div>
                </CardBody>
              </Card>
            ) : (
              <div className="flex flex-col gap-4">
                {results.results.map((result) => (
                  <Card key={result.id} className="hover:shadow-md transition-shadow cursor-pointer" isPressable>
                    <CardHeader className="flex flex-col items-start gap-1 pb-1">
                      <Link
                        href={result.url}
                        isExternal
                        className="text-lg font-semibold text-primary hover:underline line-clamp-1"
                      >
                        {result.title || result.url}
                      </Link>
                      <p className="text-success-600 text-sm truncate w-full">{result.url}</p>
                    </CardHeader>
                    <CardBody className="pt-1">
                      {result.snippet ? (
                        <p
                          className="text-default-600 text-sm leading-relaxed"
                          dangerouslySetInnerHTML={{
                            __html: highlightTerms(result.snippet, results.query),
                          }}
                        />
                      ) : (
                        <p className="text-default-400 text-sm italic">No preview available</p>
                      )}
                      <div className="flex items-center gap-3 mt-2">
                        <Chip size="sm" variant="flat" color="primary">
                          Score: {result.score.toFixed(3)}
                        </Chip>
                        <span className="text-default-400 text-xs">
                          Crawled {result.crawledAt ? new Date(result.crawledAt).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                    </CardBody>
                  </Card>
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center mt-8">
                <Pagination
                  total={totalPages}
                  page={page}
                  onChange={handlePageChange}
                  showControls
                  color="primary"
                  variant="bordered"
                />
              </div>
            )}
          </>
        )}

        {/* Empty state when no search */}
        {!loading && !results && !error && (
          <div className="flex flex-col items-center py-20 gap-4">
            <span className="text-8xl">🕸️</span>
            <div className="text-center">
              <p className="text-xl font-semibold text-foreground">Start Searching</p>
              <p className="text-default-500 mt-1">
                Enter a query above, or{' '}
                <Link href="/dashboard" size="sm">
                  start crawling
                </Link>{' '}
                to build your index.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
