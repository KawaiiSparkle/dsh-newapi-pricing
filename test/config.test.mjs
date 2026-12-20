import test from 'node:test'
import assert from 'node:assert/strict'
import { sitesMatch } from '../lib/config.js'

test('sitesMatch: identical site', () => {
  assert.equal(sitesMatch('https://s3.ink', 'https://s3.ink/'), true)
  assert.equal(sitesMatch('https://s3.ink', 's3.ink'), true)
})

test('sitesMatch: subdomain of the same host', () => {
  assert.equal(sitesMatch('https://api.example.com', 'https://example.com'), true)
  assert.equal(sitesMatch('https://www.example.com', 'https://example.com'), true)
})

test('sitesMatch: different registrable domains do not match', () => {
  assert.equal(sitesMatch('https://a.github.io', 'https://b.github.io'), false)
  assert.equal(sitesMatch('https://foo.com.cn', 'https://bar.com.cn'), false)
  assert.equal(sitesMatch('https://example.com', 'https://example.org'), false)
})

test('sitesMatch: empty or invalid input', () => {
  assert.equal(sitesMatch('', 'https://s3.ink'), false)
  assert.equal(sitesMatch('not a url', 'https://s3.ink'), false)
})