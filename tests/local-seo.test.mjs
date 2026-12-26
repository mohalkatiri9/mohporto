import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8')
function calculator(page) {
  const html = read('id/'+page+'/index.html').split('<div id="roi-calculator"')[1].split('<script')[0]
  const inputs = [...html.matchAll(/<label>([^<]+)<input ([^>]+)>/g)].map(([,label,attrs])=>{
    const attr = name => attrs.match(new RegExp(name+'="([^"]+)"'))[1]
    return {name:attr('name'),min:attr('min'),max:attr('max'),value:attr('value'),defaultValue:attr('value'),
      labels:[{textContent:label}],get valueAsNumber(){return Number(this.value)},
      get validity(){const n=this.valueAsNumber;return {valid:this.value!=='' && Number.isInteger(n) && n>=+this.min && n<=+this.max}},
      setAttribute(key,val){this[key]=val},removeAttribute(key){delete this[key]}}
  })
  const panel = new EventTarget(), reset = new EventTarget(), output = {id:'roi-result'}
  panel.dataset = {mode:html.match(/data-mode="(.*?)"/)?.[1]}
  panel.querySelectorAll = () => inputs
  panel.querySelector = selector => selector==='output'?output:reset
  runInNewContext(read('seo-roi.js'),{document:{querySelector:()=>panel}})
  return {
    value:()=>output.textContent,
    change(values){
      for (const [name,value] of Object.entries(values)) inputs.find(i=>i.name===name).value=value
      panel.dispatchEvent(new Event('input'))
      return output.textContent
    },
    reset(){reset.dispatchEvent(new Event('click'));return output.textContent}
  }
}

test('Bogor rounds orders and inquiries separately and resets invalid input',()=>{
  const sim=calculator('jasa-seo/bogor')
  const start=sim.value()
  assert.match(start,/Rp400.000.*13 pesanan tambahan.*52 pertanyaan tambahan/)
  assert.match(sim.change({cost:4800000,conversion:35}),/12 pesanan tambahan.*35 pertanyaan tambahan/)
  for(const invalid of [{cost:0},{value:''},{contribution:101},{conversion:0},{conversion:1.5}]){
    assert.match(sim.change(invalid),/harus diisi/)
    assert.equal(sim.reset(),start)
  }
})

test('Order-based ROI guide retains original calculations',()=>{
  const roi=calculator('insights/cara-menghitung-roi-seo')
  assert.match(roi.value(),/25%.*24 pesanan tambahan/)
  assert.match(roi.change({actual:104}),/tepat tertutup/)
  assert.match(roi.change({actual:80}),/Kekurangan/)
})

test('City shortcuts have matching targets and case illustrations remain labelled',()=>{
  for(const [city,id] of [['jakarta','pendampingan'],['bogor','titik-impas']]){
    const html=read('id/jasa-seo/'+city+'/index.html')
    assert.ok(html.includes('href="#'+id+'"'))
    assert.equal(html.split('id="'+id+'"').length,2)
    assert.match(html,/simulasi/i)
    assert.match(html,/Rp5 juta per bulan/)
  }
})

test('All three SEO offers disclose audit, optimization and reporting in markup and copy',()=>{
  for(const path of ['', 'jakarta/', 'bogor/']){
    const html=read('id/jasa-seo/'+path+'index.html')
    const graph=JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
    const service=graph.find(n=>n['@type']==='Service')
    const monthly=path?service.offers:service.hasOfferCatalog.itemListElement[2]
    assert.equal(monthly.priceSpecification.minPrice,5000000)
    assert.match((monthly.itemOffered||monthly).description,/audit SEO, optimasi, dan laporan bulanan/)
    const body=html.split('</head>')[1]
    assert.match(body,/Sudah termasuk audit, optimasi, dan laporan bulanan/)
    const price=graph.find(n=>n['@type']==='FAQPage').mainEntity.find(q=>q.name.startsWith('Berapa biaya jasa SEO'))
    assert.ok(body.replace(/<[^>]+>/g,'').includes(price.acceptedAnswer.text))
  }
})
