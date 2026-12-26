import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const read = file => readFileSync(file, 'utf8')
const graph = html => JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)/)[1])['@graph']

test('Online SEO channels preserve geographic scope and link to the report', () => {
  for (const [path, area] of [['','Indonesia'],['jakarta/','DKI Jakarta'],['bogor/','Kota Bogor']]) {
    const html = read('id/jasa-seo/'+path+'index.html')
    const nodes = graph(html)
    const service = nodes.find(n => n['@type'] === 'Service')
    assert.equal(nodes.find(n => n['@type'] === 'Person').workLocation.name,'Cibubur, Indonesia')
    assert.ok([service.areaServed].flat().some(a => a.name === area))
    assert.equal(service.availableChannel.serviceUrl, service.url+'#audit')
    assert.ok(html.includes('id="audit"') && html.includes('jasa-seo-bulanan/#template-laporan'))
  }
})

test('Redirect data contains 46 unique paths with matching HTTPS targets', () => {
  const rows = read('audit-redirect-2026-12-26.csv').trim().split('\n').slice(1).map(r => r.split(','))
  assert.equal(rows.length,46)
  assert.equal(new Set(rows.map(r => r[1])).size,46)
  for (const [date,url,...result] of rows) {
    assert.equal(date,'2026-12-26')
    assert.match(url,/^http:\/\/mohalkatiri\.my\.id\//)
    assert.deepEqual(result,['301',url.replace('http:', 'https:'),'200','1'])
  }
  const article = graph(read('id/studi-kasus-seo/index.html')).find(n => n['@type']==='Article')
  assert.equal(article.mentions.distribution.contentUrl,'https://mohalkatiri.my.id/audit-redirect-2026-12-26.csv')
})

test('Report simulation handles missing denominators, invalid totals and reset', () => {
  const html = read('id/insights/jasa-seo-bulanan/index.html').split('id="simulasi-laporan"')[1].split('</button>')[0]
  const inputs = [...html.matchAll(/value="(\d+)"/g)].map(([,value]) => ({
    value, defaultValue:value, get valueAsNumber(){return Number(this.value)}, validity:{valid:true}
  }))
  const actions = {}
  const panel = {querySelectorAll:()=>inputs,querySelector:()=>panel,addEventListener:(event,fn)=>{actions[event]=fn}}
  runInNewContext(read('laporan-seo.js'),{document:{getElementById:()=>panel}})
  assert.match(panel.textContent,/3%.*3%.*\+3/)
  inputs[0].value = '0'
  actions.input()
  assert.match(panel.textContent,/tidak boleh/)
  inputs[1].value = '0'
  actions.input()
  assert.match(panel.textContent,/belum tersedia/)
  actions.click()
  assert.match(panel.textContent,/3%.*3%.*\+3/)
})
