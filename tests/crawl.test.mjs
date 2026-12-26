import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

test('Audit form provides real privacy URLs in both languages', () => {
  const script = readFileSync('seo-audit.js', 'utf8')
  assert.ok(!script.includes('href="${'))
  for (const [lang, path] of [['id','/id/privasi/'], ['en','/privacy']]) {
    const link = {}
    const form = {
      dataset: {}, hasAttribute: () => false, addEventListener() {},
      elements: {area: {}, email: {parentElement: {}}, via: {}},
      querySelector: selector => selector === '[data-privacy]' ? link : form
    }
    const document = {documentElement: {lang}, querySelector: () => form}
    runInNewContext(script, {document, window: {addEventListener() {}}})
    assert.match(form.innerHTML, /<a data-privacy /)
    assert.equal(link.href, path)
  }
})

test('Provide favicon and redirect the malformed privacy URL reported by crawlers', () => {
  const ico = readFileSync('favicon.ico')
  assert.equal(ico.readUInt16LE(2), 1)
  assert.equal(ico.readUInt16LE(4), 4)
  for (const [index, size] of [64,48,32,16].entries()) {
    const offset = 6 + 16 * index
    assert.equal(ico[offset], size)
    assert.equal(ico[offset + 1], size)
    assert.ok(ico.readUInt32LE(offset + 12) + ico.readUInt32LE(offset + 8) <= ico.length)
  }
  const redirects = readFileSync('_redirects', 'utf8').split('\n')
  assert.ok(redirects.includes("/%24%7Btext('/id/privasi/'%2C%20'/privacy')%7D /id/privasi/ 301"))
})
