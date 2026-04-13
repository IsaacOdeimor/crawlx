import { describe, it, expect } from 'vitest'
import { parseQuery, extractTerms, extractSnippet } from '../src/search/engine'
import { tokenize, buildTermFrequency } from '../src/search/indexer'

describe('Query Parser', () => {
  it('parses a simple term query', () => {
    const node = parseQuery('typescript')
    expect(node.type).toBe('term')
    if (node.type === 'term') {
      expect(node.value).toBe('typescript')
    }
  })

  it('parses AND query', () => {
    const node = parseQuery('typescript AND nodejs')
    expect(node.type).toBe('and')
  })

  it('parses OR query', () => {
    const node = parseQuery('typescript OR javascript')
    expect(node.type).toBe('or')
  })

  it('parses NOT query', () => {
    const node = parseQuery('NOT python')
    expect(node.type).toBe('not')
  })

  it('parses phrase query', () => {
    const node = parseQuery('"machine learning"')
    expect(node.type).toBe('phrase')
    if (node.type === 'phrase') {
      expect(node.terms).toContain('machine')
      expect(node.terms).toContain('learning')
    }
  })

  it('extracts terms from complex query', () => {
    const node = parseQuery('typescript AND "web development" OR python')
    const terms = extractTerms(node)
    expect(terms).toContain('typescript')
    expect(terms).toContain('python')
  })
})

describe('Snippet Extractor', () => {
  it('returns empty string for empty text', () => {
    expect(extractSnippet('', ['test'])).toBe('')
  })

  it('extracts a snippet containing the search term', () => {
    const text = 'This is some filler text. TypeScript is a strongly typed programming language. More filler here.'
    const snippet = extractSnippet(text, ['typescript'])
    expect(snippet.toLowerCase()).toContain('typescript')
  })

  it('truncates long text', () => {
    const text = 'a '.repeat(500)
    const snippet = extractSnippet(text, ['a'])
    expect(snippet.length).toBeLessThanOrEqual(215) // 200 + ellipsis
  })
})

describe('Tokenizer', () => {
  it('tokenizes text into lowercase terms', () => {
    const tokens = tokenize('Hello World TypeScript')
    expect(tokens).toContain('hello')
    expect(tokens).toContain('world')
    expect(tokens).toContain('typescript')
  })

  it('removes stopwords', () => {
    const tokens = tokenize('this is a test')
    expect(tokens).not.toContain('this')
    expect(tokens).not.toContain('is')
    expect(tokens).not.toContain('a')
  })

  it('removes punctuation', () => {
    const tokens = tokenize('Hello, World!')
    expect(tokens).toContain('hello')
    expect(tokens).toContain('world')
  })

  it('filters short tokens', () => {
    const tokens = tokenize('I am ok')
    expect(tokens).not.toContain('i')
    expect(tokens).not.toContain('am')
    expect(tokens).not.toContain('ok')
  })
})

describe('Term Frequency Builder', () => {
  it('correctly computes TF', () => {
    const tokens = ['cat', 'dog', 'cat', 'bird', 'cat']
    const tf = buildTermFrequency(tokens)

    expect(tf.has('cat')).toBe(true)
    expect(tf.get('cat')!.tf).toBeCloseTo(3 / 5)
    expect(tf.get('dog')!.tf).toBeCloseTo(1 / 5)
  })

  it('tracks positions', () => {
    const tokens = ['hello', 'world', 'hello']
    const tf = buildTermFrequency(tokens)

    expect(tf.get('hello')!.positions).toEqual([0, 2])
    expect(tf.get('world')!.positions).toEqual([1])
  })
})
