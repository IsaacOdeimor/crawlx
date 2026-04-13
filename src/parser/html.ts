import * as cheerio from 'cheerio'

export interface ParsedPage {
  url: string
  title: string
  description: string
  h1: string
  h2s: string[]
  bodyText: string
  links: string[]
  crawledAt: string
  depth: number
}

export function parseHtml(html: string, baseUrl: string, depth: number): ParsedPage {
  const $ = cheerio.load(html)

  // Remove unwanted elements
  $('script, style, noscript, iframe, nav, footer, header, aside, [role="navigation"]').remove()

  const title = $('title').text().trim() || $('h1').first().text().trim() || 'Untitled'

  const description =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    $('p').first().text().trim().slice(0, 200) ||
    ''

  const h1 = $('h1').first().text().trim()

  const h2s: string[] = []
  $('h2').each((_, el) => {
    const text = $(el).text().trim()
    if (text) h2s.push(text)
  })

  // Extract body text
  const bodyText = $('body')
    .text()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50000) // limit to 50k chars

  // Extract and resolve links
  const links: string[] = []
  const base = new URL(baseUrl)

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href')
    if (!href) return

    try {
      const resolved = new URL(href, baseUrl)
      // Only follow same-origin and http/https links
      if (
        (resolved.protocol === 'http:' || resolved.protocol === 'https:') &&
        resolved.hostname === base.hostname
      ) {
        // Normalize: remove fragments and trailing slashes
        resolved.hash = ''
        const normalized = resolved.toString().replace(/\/$/, '')
        if (normalized !== baseUrl && !links.includes(normalized)) {
          links.push(normalized)
        }
      }
    } catch {
      // invalid URL, skip
    }
  })

  return {
    url: baseUrl,
    title,
    description,
    h1,
    h2s,
    bodyText,
    links: links.slice(0, 200),
    crawledAt: new Date().toISOString(),
    depth,
  }
}

export function extractText(html: string): string {
  const $ = cheerio.load(html)
  $('script, style').remove()
  return $('body').text().replace(/\s+/g, ' ').trim()
}
