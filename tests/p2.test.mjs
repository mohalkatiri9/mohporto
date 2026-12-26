import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {serve} from '../publishing/index.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const origin = 'https://mohalkatiri.my.id'
function fixture(path = '/id/', host = origin) {
  const location = new URL(path + '?email=secret#private', host)
  const window = {dataLayer: []}
  const form = new EventTarget()
  form.elements = {}
  form.dataset = {service:'SEO'}
  const document = {
    documentElement: {lang:'id'},
    querySelector: selector => selector === '#audit-request' ? form : null,
    addEventListener(name, handler) { if (name === 'click') this.click = handler }
  }
  const context = {window, document, location}
  runInNewContext(read('events.js'), context)
  function click(selector, href) {
    const target = Object.assign(new URL(href, host), {
      dataset:{}, matches:s => s === selector,
      closest:s => s === 'a,button' ? target : null
    })
    document.click({target})
  }
  return {form, click, track:context.track, get queue() { return window.dataLayer }}
}

test('one dataLayer event per action, no draft, query or contact data', () => {
  const {form, click, track, queue} = fixture()
  click('a[href^="https://wa.me/"]','https://wa.me/123?text=private')
  click('a[href^="mailto:"]','mailto:secret@example.com')
  click('a[href$="#audit"],a[href*="#audit-"]','#audit')
  form.dispatchEvent(new Event('input'))
  form.dispatchEvent(new Event('input'))
  track('audit_handoff','whatsapp')
  track('audit_handoff','email')
  assert.deepEqual(queue.map(q=>q[1]), ['whatsapp_click','email_click','audit_click','audit_form_start','audit_handoff','audit_handoff'])
  assert.deepEqual(queue.map(q=>q[2].contact_method), ['whatsapp','email',null,null,'whatsapp','email'])
  for (const [command,event,params] of queue) {
    assert.equal(command,'event')
    assert.equal(params.send_to,'G-WX4Z2JRS4P')
    assert.equal(params.page_location,origin+'/id/')
    assert.equal(params.page_path,'/id/')
    assert.equal(params.page_language,'id')
    assert.doesNotMatch(JSON.stringify(params),/private|secret|wa\.me|mailto:/)
  }
})

test('guide links distinguish services from other articles and external URLs', () => {
  const {click,queue} = fixture()
  for (const href of ['/id/jasa-seo/','/id/jasa-seo/bogor/','/id/jasa-seo/jakarta/','/id/insights/','https://example.com/id/jasa-seo/']) click('.read-next a',href)
  assert.deepEqual(queue.map(q=>q[2].label),['seo_utama','seo_bogor','seo_jakarta'])
  assert.ok(queue.every(q=>q[1]==='guide_service_click'))
  assert.equal(fixture('/id/studi-kasus-seo/').queue[0][1],'case_study_view')
  assert.equal(fixture('/meta-results','http://localhost').queue[0][1],'case_study_view')
})

test('both mobile preloads match the actual hero candidates', () => {
  for (const file of ['index.html','id/index.html']) {
    const html=read(file)
    const preload=html.match(/<link rel="preload" as="image"[^>]+>/)[0]
    const hero=html.match(/<img [^>]*fetchpriority="high"[^>]+>/)[0]
    for (const attr of ['srcset','sizes']) {
      assert.equal(preload.match(new RegExp('image'+attr+'="([^"]+)"'))[1],hero.match(new RegExp(' '+attr+'="([^"]+)"'))[1])
    }
    assert.equal(html.match(/name="viewport"/g).length,1)
  }
})

test('all static and scheduled pages include one current tracking script and self canonical', async () => {
  const env={ASSETS:{fetch:input=>{
    const path=new URL(input.url || input).pathname
    const suffix=path.endsWith('/')?'index.html':path.endsWith('.xml')?'':'.html'
    return new Response(read(path.slice(1)+suffix))
  }}}
  const load=async url=>(await serve(new Request(url),env,Date.UTC(2027,0,2))).text()
  const urls=[...(await load(origin+'/sitemap.xml')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1])
  assert.equal(new Set(urls).size,urls.length)
  assert.ok(urls.includes(origin+'/id/insights/seo-produk-stok-habis/'))
  const alternates = new Map()
  const versions = new Set()
  for (const url of urls) {
    const html=await load(url)
    assert.equal(html.match(/events\.js\?v=\d{8}\.\d+"/g)?.length,1,url)
    assert.deepEqual([...html.matchAll(/googletagmanager\.com\/(?:gtm\.js|ns\.html)\?id=([^"]+)/g)].map(m=>m[1]),['GTM-NHNJP64V','GTM-NHNJP64V'])
    versions.add(html.match(/events\.js\?v=([\d.]+)/)[1])
    assert.deepEqual([...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m=>m[1]),[url])
    assert.doesNotMatch(html,/<meta[^>]*noindex/i)
    const links = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m=>[m[1],m[2]]))
    if (Object.keys(links).length) {
      assert.equal(links[html.match(/<html lang="([^"]+)"/)[1]],url)
      alternates.set(url,links)
    }
  }
  assert.equal(versions.size,1)
  assert.ok(alternates.size>0)
  for (const links of alternates.values()) {
    for (const target of Object.values(links)) assert.deepEqual(alternates.get(target),links,target)
  }
  const redirects = read('_redirects').trim().split(/\n/).filter(line=>line.startsWith('/'))
  const sources = new Set()
  for (const line of redirects) {
    const [source,target,status]=line.trim().split(/\s+/)
    assert.ok(!sources.has(source),source)
    sources.add(source)
    assert.equal(status,'301')
    assert.ok(!urls.includes(origin+source),source)
    assert.ok(urls.includes(origin+target),target)
  }
})
