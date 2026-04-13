'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Navbar,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  Button,
  Card,
  CardBody,
  CardHeader,
  Table,
  TableHeader,
  TableBody,
  TableColumn,
  TableRow,
  TableCell,
  Chip,
  Input,
  Progress,
  Link,
  Spinner,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
} from '@heroui/react'

interface PageRow {
  id: number
  url: string
  title: string
  description: string
  word_count: number
  status: string
  depth: number
  crawled_at: string
}

interface StatsData {
  totalPages: number
  totalWords: number
  indexSize: number
  queueSize: number
}

interface CrawlStatus {
  running: boolean
  pagesCrawled: number
  pagesQueued: number
  errors: number
}

export default function DashboardPage() {
  const [pages, setPages] = useState<PageRow[]>([])
  const [stats, setStats] = useState<StatsData>({ totalPages: 0, totalWords: 0, indexSize: 0, queueSize: 0 })
  const [crawlStatus, setCrawlStatus] = useState<CrawlStatus>({ running: false, pagesCrawled: 0, pagesQueued: 0, errors: 0 })
  const [seedUrl, setSeedUrl] = useState('https://example.com')
  const [maxDepth, setMaxDepth] = useState('2')
  const [loading, setLoading] = useState(true)
  const [crawlError, setCrawlError] = useState<string | null>(null)
  const { isOpen, onOpen, onOpenChange } = useDisclosure()

  const fetchData = useCallback(async () => {
    try {
      const [pagesRes, statusRes] = await Promise.all([
        fetch('/api/pages?limit=50'),
        fetch('/api/crawl/status'),
      ])

      if (pagesRes.ok) {
        const data = await pagesRes.json()
        setPages(data.pages ?? [])
        setStats(data.stats ?? stats)
      }

      if (statusRes.ok) {
        const data = await statusRes.json()
        setCrawlStatus(data)
      }
    } catch (e) {
      console.error('Failed to fetch data', e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 3000)
    return () => clearInterval(interval)
  }, [fetchData])

  const handleStartCrawl = async () => {
    setCrawlError(null)
    try {
      const res = await fetch('/api/crawl/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seedUrl, maxDepth: parseInt(maxDepth, 10) }),
      })
      if (!res.ok) {
        const err = await res.json()
        setCrawlError(err.error ?? 'Failed to start crawl')
      }
      onOpenChange()
    } catch (e) {
      setCrawlError('Failed to start crawl')
    }
  }

  const handleStopCrawl = async () => {
    await fetch('/api/crawl/stop', { method: 'POST' })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'crawled': return 'success'
      case 'failed': return 'danger'
      case 'pending': return 'warning'
      default: return 'default'
    }
  }

  const progressPercent = crawlStatus.pagesQueued > 0
    ? Math.round((crawlStatus.pagesCrawled / crawlStatus.pagesQueued) * 100)
    : 0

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
            <Link href="/" color="foreground" className="font-medium">
              Search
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

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Crawler Dashboard</h1>
            <p className="text-default-500 mt-1">Monitor and control your web crawl</p>
          </div>
          <div className="flex gap-3">
            <Button
              color="danger"
              variant="bordered"
              onPress={handleStopCrawl}
              isDisabled={!crawlStatus.running}
            >
              ⏹ Stop Crawler
            </Button>
            <Button color="primary" onPress={onOpen}>
              🚀 Start Crawl
            </Button>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-primary/10">
            <CardBody className="text-center">
              <p className="text-3xl font-bold text-primary">{stats.totalPages.toLocaleString()}</p>
              <p className="text-default-500 text-sm mt-1">Pages Indexed</p>
            </CardBody>
          </Card>
          <Card className="bg-success/10">
            <CardBody className="text-center">
              <p className="text-3xl font-bold text-success">{stats.totalWords.toLocaleString()}</p>
              <p className="text-default-500 text-sm mt-1">Total Words</p>
            </CardBody>
          </Card>
          <Card className="bg-secondary/10">
            <CardBody className="text-center">
              <p className="text-3xl font-bold text-secondary">{stats.indexSize.toLocaleString()}</p>
              <p className="text-default-500 text-sm mt-1">Index Terms</p>
            </CardBody>
          </Card>
          <Card className="bg-warning/10">
            <CardBody className="text-center">
              <p className="text-3xl font-bold text-warning">{stats.queueSize.toLocaleString()}</p>
              <p className="text-default-500 text-sm mt-1">Queue Size</p>
            </CardBody>
          </Card>
        </div>

        {/* Crawl Progress */}
        {crawlStatus.running && (
          <Card className="mb-6">
            <CardHeader className="flex items-center gap-2">
              <Spinner size="sm" color="primary" />
              <span className="font-semibold">Crawl in Progress</span>
            </CardHeader>
            <CardBody className="gap-3">
              <Progress
                value={progressPercent}
                color="primary"
                label={`${crawlStatus.pagesCrawled} / ${crawlStatus.pagesQueued} pages`}
                showValueLabel
                className="max-w-full"
              />
              <div className="flex gap-4 text-sm text-default-500">
                <span>✅ Crawled: {crawlStatus.pagesCrawled}</span>
                <span>📋 Queued: {crawlStatus.pagesQueued}</span>
                <span>❌ Errors: {crawlStatus.errors}</span>
              </div>
            </CardBody>
          </Card>
        )}

        {crawlError && (
          <Card className="mb-4 border-danger-200 bg-danger-50">
            <CardBody>
              <p className="text-danger text-sm">{crawlError}</p>
            </CardBody>
          </Card>
        )}

        {/* Pages table */}
        <Card>
          <CardHeader>
            <div>
              <h2 className="text-xl font-semibold">Crawled Pages</h2>
              <p className="text-default-500 text-sm">{stats.totalPages} pages total</p>
            </div>
          </CardHeader>
          <CardBody>
            {loading ? (
              <div className="flex justify-center py-10">
                <Spinner size="lg" label="Loading pages..." />
              </div>
            ) : pages.length === 0 ? (
              <div className="text-center py-16">
                <span className="text-6xl block mb-4">🕸️</span>
                <p className="text-xl font-semibold text-foreground">No pages crawled yet</p>
                <p className="text-default-500 mt-2">Click "Start Crawl" to begin indexing.</p>
              </div>
            ) : (
              <Table aria-label="Crawled pages" className="min-w-full">
                <TableHeader>
                  <TableColumn>TITLE / URL</TableColumn>
                  <TableColumn>WORDS</TableColumn>
                  <TableColumn>DEPTH</TableColumn>
                  <TableColumn>STATUS</TableColumn>
                  <TableColumn>CRAWLED AT</TableColumn>
                </TableHeader>
                <TableBody>
                  {pages.map((page) => (
                    <TableRow key={page.id}>
                      <TableCell>
                        <div className="max-w-xs">
                          <p className="font-medium text-foreground truncate text-sm">
                            {page.title || 'Untitled'}
                          </p>
                          <Link
                            href={page.url}
                            isExternal
                            size="sm"
                            className="text-primary truncate block max-w-xs"
                          >
                            {page.url}
                          </Link>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-default-600">{page.word_count?.toLocaleString() ?? '—'}</span>
                      </TableCell>
                      <TableCell>
                        <Chip size="sm" variant="flat">
                          {page.depth}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="sm"
                          color={getStatusColor(page.status) as 'success' | 'danger' | 'warning' | 'default'}
                          variant="flat"
                        >
                          {page.status}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        <span className="text-default-500 text-sm">
                          {page.crawled_at
                            ? new Date(page.crawled_at).toLocaleString()
                            : '—'}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Start Crawl Modal */}
      <Modal isOpen={isOpen} onOpenChange={onOpenChange} placement="center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1">
                🚀 Start New Crawl
              </ModalHeader>
              <ModalBody>
                <Input
                  label="Seed URL"
                  placeholder="https://example.com"
                  value={seedUrl}
                  onChange={(e) => setSeedUrl(e.target.value)}
                  variant="bordered"
                  description="The starting URL for the crawl"
                />
                <Input
                  label="Max Depth"
                  type="number"
                  value={maxDepth}
                  onChange={(e) => setMaxDepth(e.target.value)}
                  variant="bordered"
                  min="1"
                  max="5"
                  description="Maximum crawl depth (1-5)"
                />
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button color="primary" onPress={handleStartCrawl}>
                  Start Crawling
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  )
}
