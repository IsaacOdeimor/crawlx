import { describe, it, expect } from 'vitest'
import { parseHtml } from '../src/parser/html'

const sampleHtml = `
<!DOCTYPE html>
<html>
<head>
  <title>Test Page</title>
  <meta name="description" content="A test page description">
</head>
<body>
  <h1>Main Heading</h1>
  <h2>Section One</h2>
  <h2>Section Two</h2>
  <p>This is the body text with some <strong>important</strong> content.</p>
  <a href="/relative-link">Relative Link</a>
  <a href="https://example.com/external">External Link</a>
  <a href="https://other.com/page">Other Domain</a>
  <script>console.log("should be removed")</script>
</body>
</html>
`

describe('HTML Parser', () => {
  it('extracts title', () => {
    const result = parseHtml(sampleHtml, 'https://example.com', 0)
    expect(result.title).toBe('Test Page')
  })

  it('extracts description from meta tag', () => {
    const result = parseHtml(sampleHtml, 'https://example.com', 0)
    expect(result.description).toBe('A test page description')
  })

  it('extracts h1', () => {
    const result = parseHtml(sampleHtml, 'https://example.com', 0)
    expect(result.h1).toBe('Main Heading')
  })

  it('extracts h2s', () => {
    const result = parseHtml(sampleHtml, 'https://example.com', 0)
    expect(result.h2s).toContain('Section One')
    expect(result.h2s).toContain('Section Two')
  })

  it('extracts body text without scripts', () => {
    const result = parseHtml(sampleHtml, 'https://example.com', 0)
    expect(result.bodyText).toContain('important')
    expect(result.bodyText).not.toContain('console.log')
  })

  it('resolves relative links to absolute', () => {
    const result = parseHtml(sampleHtml, 'https://example.com', 0)
    expect(result.links).toContain('https://example.com/relative-link')
  })

  it('includes same-origin external links', () => {
    const result = parseHtml(sampleHtml, 'https://example.com', 0)
    expect(result.links).toContain('https://example.com/external')
  })

  it('excludes cross-origin links', () => {
    const result = parseHtml(sampleHtml, 'https://example.com', 0)
    expect(result.links).not.toContain('https://other.com/page')
  })

  it('sets the url correctly', () => {
    const result = parseHtml(sampleHtml, 'https://example.com/test', 1)
    expect(result.url).toBe('https://example.com/test')
    expect(result.depth).toBe(1)
  })

  it('handles missing title gracefully', () => {
    const htmlNoTitle = '<html><body><h1>Fallback Title</h1><p>Content</p></body></html>'
    const result = parseHtml(htmlNoTitle, 'https://example.com', 0)
    expect(result.title).toBe('Fallback Title')
  })
})
