import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {serve} from '../publishing/index.mjs'
import posts from '../publishing/posts.json' with {type:'json'}

const read = file => readFileSync(file,'utf8')
const origin = 'https://mohalkatiri.my.id'
function asset(request) {
  const path = new URL(request.url || request).pathname.slice(1)
  return new Response(read(!path || path.endsWith('/') ? path+'index.html' : path.includes('.') ? path : path+'.html'))
}
const page = async url => (await serve(new Request(url),{ASSETS:{fetch:asset}},Date.UTC(2027,0,2))).text()

test('Published and scheduled schema matches article content and evidence',async ()=>{
  const sitemap = await page(origin+'/sitemap.xml')
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
  assert.ok(urls.length >= 43 + posts.length)
  let datasets = 0
  for (const url of urls) {
    const html = await page(url)
    const graph = JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
    const article = graph.find(node=>node['@type']==='Article')
    if (!article) continue
    const body = html.split('</head>')[1]
    const title = body.match(/<h1[^>]*>(.*?)<\/h1>/s)[1].replace(/<[^>]+>/g,'').replaceAll('&amp;','&').replace(/\s+/g,' ').trim()
    assert.equal(article.headline,title,url)
    assert.ok(article.about,url)
    const post = posts.find(p=>url.endsWith('/'+p.slug+'/'))
    if (post) {
      assert.equal(article.about.name,post.topic)
      assert.equal(article.citation,undefined)
      assert.equal(article.mentions,undefined)
    }
    for (const source of article.citation || []) {
      const ref = source.contentUrl || source.url || source
      assert.ok(body.includes(ref.replace(origin,'')),ref+' '+url)
    }
    if (!body.includes('google-ads-2026.csv')) continue
    datasets++
    const data = graph.find(node=>node['@type']==='Dataset')
    assert.equal(data['@id'],article.hasPart['@id'])
    assert.equal(data.distribution.contentUrl,origin+'/google-ads-2026.csv')
    const [header,...rows] = read('google-ads-2026.csv').trim().split('\n')
    for (const field of data.variableMeasured) assert.ok(header.split(',').includes(field))
    assert.deepEqual(data.isBasedOn.map(s=>s.contentUrl),rows.map(row=>row.split(',')[9]))
  }
  assert.equal(datasets,2)
})
