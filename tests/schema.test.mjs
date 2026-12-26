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

test('Local SEO sitemap and monthly starting prices match the landing pages',async ()=>{
  const local = read('sitemap-lokal.xml')
  const main = await page(origin+'/sitemap.xml')
  const paths = ['/id/jasa-seo/','/id/jasa-seo/jakarta/','/id/jasa-seo/bogor/']
  assert.deepEqual([...local.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),paths.map(p=>origin+p))
  assert.ok(read('robots.txt').includes('Sitemap: '+origin+'/sitemap-lokal.xml'))
  for (const path of paths) assert.ok(main.includes('<loc>'+origin+path+'</loc>'))
  for (const path of paths.slice(1)) {
    const html = await page(origin+path)
    const graph = JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
    const offer = graph.find(n=>n['@type']==='Service').offers
    assert.equal(offer.url,origin+path+'#pendampingan')
    assert.equal(offer.priceSpecification.minPrice,5000000)
    assert.equal(offer.priceSpecification.priceCurrency,'IDR')
    assert.equal(offer.priceSpecification.unitCode,'MON')
    assert.ok(html.includes('id="pendampingan"'))
    assert.ok(html.includes('<strong>Pendampingan SEO mulai Rp5 juta per bulan.</strong>'))
    const faq = graph.find(n=>n['@type']==='FAQPage').mainEntity
    const price = faq.find(q=>q.name.startsWith('Berapa biaya jasa SEO'))
    assert.ok(html.split('</head>')[1].replace(/<[^>]+>/g,'').includes(price.acceptedAnswer.text))
  }
})

test('SEO catalog matches the visible comparison and city pricing',async ()=>{
  const html = await page(origin+'/id/jasa-seo/')
  const graph = JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
  const catalog = graph.find(n=>n['@type']==='Service').hasOfferCatalog
  assert.equal(catalog['@type'],'OfferCatalog')
  const [audit,consult,monthly] = catalog.itemListElement
  for (const offer of catalog.itemListElement) {
    assert.equal(offer['@type'],'Offer')
    assert.ok(html.includes('id="'+new URL(offer.url).hash.slice(1)+'"'))
    assert.equal(offer.itemOffered.provider['@id'],origin+'/#person')
  }
  assert.equal(audit.price,0)
  assert.equal(audit.priceCurrency,'IDR')
  assert.equal(consult.price,undefined)
  assert.equal(consult.priceSpecification,undefined)
  assert.equal(monthly.priceSpecification.minPrice,5000000)
  assert.equal(monthly.priceSpecification.unitCode,'MON')
  assert.equal(monthly.priceSpecification.priceCurrency,'IDR')
  const body = html.split('</head>')[1]
  assert.match(body,/Mulai Rp5 juta per bulan/)
  const price = graph.find(n=>n['@type']==='FAQPage').mainEntity.find(q=>q.name==='Berapa biaya jasa SEO?')
  assert.ok(body.replace(/<[^>]+>/g,'').includes(price.acceptedAnswer.text))
})

test('The case study keeps a dated baseline and links to the revised guide',async ()=>{
  const html = await page(origin+'/id/studi-kasus-seo/')
  const graph = JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
  const data = graph.find(n=>n['@type']==='Article').hasPart
  const path = new URL(data.distribution.contentUrl).pathname
  assert.ok(html.includes('href="'+path+'" download'))
  const [header,...rows] = read(path.slice(1)).trim().split('\n')
  assert.equal(rows.length,44)
  assert.equal(new Set(rows.map(row=>row.split(',')[1])).size,44)
  assert.deepEqual(header.split(',').slice(2),data.variableMeasured)
  for (const row of rows) {
    const [date,url,status,canonical] = row.split(',')
    assert.equal(date,data.temporalCoverage)
    assert.ok(url.startsWith(origin+'/'))
    assert.equal(status,'200')
    assert.equal(canonical,'1')
  }
  const stock = '/id/insights/seo-produk-stok-habis/'
  assert.ok(rows.some(row=>row.endsWith(','+origin+stock+',200,1,1')))
  const guide = await page(origin+'/id/insights/seo-ecommerce/')
  assert.ok(guide.includes('id="stok-kosong"') && guide.includes('href="'+stock+'"'))
  assert.ok((await page(origin+stock)).includes('<h1>Produk habis'))
})

test('Profile examples resolve and the audit links to its dated public evidence',async ()=>{
  const profile = await page(origin+'/id/mohammad-alkatiri/')
  const examples = profile.split('id="pekerjaan-seo"')[1].split('</section>')[0].split('<h2>')[0]
  const refs = [...examples.matchAll(/href="(\/[^"]+)#([^"]+)"/g)]
  assert.equal(refs.length,3)
  for (const [,path,anchor] of refs) {
    assert.ok((await page(origin+path)).includes('id="'+anchor+'"'))
  }
  const html = await page(origin+'/id/studi-kasus-seo/')
  const graph = JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
  const data = graph.find(n=>n['@type']==='Article').hasPart
  assert.ok(html.includes('href="'+data.sameAs+'"'))
  assert.ok(data.sameAs.endsWith(new URL(data.distribution.contentUrl).pathname))
  assert.ok(html.includes('href="'+new URL('tests/seo_snapshot.py', data.sameAs).href+'"'))
  const rows = read(new URL(data.distribution.contentUrl).pathname.slice(1)).trim().split('\n')
  for (const [city,count] of [['jakarta',9],['bogor',10]]) {
    assert.ok(rows.some(r=>r.endsWith('/id/jasa-seo/'+city+'/,200,1,'+count)))
  }
})

test('Professional identities are visible on the author profile',async ()=>{
  const html = await page(origin+'/id/mohammad-alkatiri/')
  const graph = JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
  const id = graph.find(n=>n['@type']==='ProfilePage').mainEntity['@id']
  const person = graph.find(n=>n['@id']===id)
  assert.equal(person['@type'],'Person')
  for (const url of person.sameAs) {
    assert.ok(html.split('</head>')[1].includes('href="'+url+'"'))
  }
})

test('Buyer guides remain discoverable as scheduled articles are released',async ()=>{
  const hub = origin+'/id/insights/'
  const buyers = ['jasa-seo-5-juta-per-bulan','freelancer-atau-agency-seo-jakarta'].map(slug=>hub+slug+'/')
  for (const [time,total,lastmod] of [
    ['2026-12-26T01:59Z',20,'2026-12-26'],
    ['2026-12-26T02:00Z',21,'2026-12-26'],
    ['2027-01-02T02:00Z',27,'2027-01-01']
  ]) {
    const render = async url=>(await serve(new Request(url),{ASSETS:{fetch:asset}},Date.parse(time))).text()
    const html=await render(hub)
    const sitemap=await render(origin+'/sitemap.xml')
    const graph=JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
    const list=graph.find(n=>n['@type']==='CollectionPage').mainEntity
    const cards=[...html.matchAll(/<div class="guide-grid">([\s\S]*?)<\/div>/g)]
      .flatMap(m=>[...m[1].matchAll(/<a href="([^"]+)"/g)].map(link=>origin+link[1]))
    assert.ok(html.includes('<title>'+total+' Panduan SEO'))
    assert.equal(list.numberOfItems,total)
    assert.equal(new Set(cards).size,total)
    assert.deepEqual(list.itemListElement.map(item=>item.url),cards)
    assert.ok(sitemap.includes('<loc>'+hub+'</loc><lastmod>'+lastmod))
    for(const url of buyers){
      assert.ok(cards.includes(url))
      assert.ok(sitemap.includes('<loc>'+url+'</loc>'))
    }
  }
  for(const [i,url] of buyers.entries()){
    const html=await page(url)
    const service=origin+'/id/jasa-seo/'+(i?'jakarta/':'')
    assert.ok((await page(service)).includes('href="'+new URL(url).pathname+'"'))
    assert.ok(html.includes('href="'+new URL(buyers[1-i]).pathname+'"'))
    const article=html.split('<article')[1].split('</article>')[0]
    for(const [,href] of article.matchAll(/href="([/#][^"]*)"/g)){
      const target=new URL(href,url)
      const doc=await page(origin+target.pathname)
      if(target.hash) assert.ok(doc.includes('id="'+target.hash.slice(1)+'"'),href)
    }
  }
})
